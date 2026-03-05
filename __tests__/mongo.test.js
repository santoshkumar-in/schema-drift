/**
 * Tests for src/core/mongo.js
 *
 * MongoDB client is mocked. Tests focus on the statistical
 * schema inference algorithm — walkDocument and type detection —
 * which is the core unique logic of schema-drift.
 */

import { jest } from "@jest/globals";

// ─── Mock mongodb ─────────────────────────────────────────────────────────────

const mockToArray       = jest.fn();
const mockAggregate     = jest.fn(() => ({ toArray: mockToArray }));
const mockEstimatedCount = jest.fn();
const mockCollection    = jest.fn(() => ({
  aggregate:                mockAggregate,
  estimatedDocumentCount:   mockEstimatedCount,
}));
const mockListCollections = jest.fn(() => ({ toArray: jest.fn() }));
const mockDb = jest.fn(() => ({
  collection:      mockCollection,
  listCollections: mockListCollections,
}));
const mockConnect = jest.fn();
const mockClose   = jest.fn();

jest.unstable_mockModule("mongodb", () => ({
  MongoClient: jest.fn().mockImplementation(() => ({
    connect:  mockConnect,
    close:    mockClose,
    db:       mockDb,
  })),
}));

const { inferCollectionSchema, getMongoCollections } =
  await import("../src/core/mongo.js");

beforeEach(() => {
  jest.clearAllMocks();
  mockEstimatedCount.mockResolvedValue(1000);
});

// ─── inferCollectionSchema ────────────────────────────────────────────────────

describe("inferCollectionSchema", () => {
  function mockDocs(docs) {
    mockToArray.mockResolvedValue(docs);
  }

  test("returns sampleSize and documentCount", async () => {
    mockDocs([{ price: 100 }]);
    mockEstimatedCount.mockResolvedValue(500);
    const result = await inferCollectionSchema({ db: mockDb } , "testdb", "orders", 100);
    expect(result.sampleSize).toBe(1);
    expect(result.documentCount).toBe(500);
  });

  test("detects string field", async () => {
    mockDocs([{ name: "Alice" }, { name: "Bob" }]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "users", 100);
    expect(result.fields.name).toBeDefined();
    expect(result.fields.name.types.string).toBe(2);
  });

  test("detects integer field", async () => {
    mockDocs([{ age: 25 }, { age: 30 }]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "users", 100);
    expect(result.fields.age.types.integer).toBe(2);
  });

  test("detects boolean field", async () => {
    mockDocs([{ active: true }, { active: false }]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "users", 100);
    expect(result.fields.active.types.boolean).toBe(2);
  });

  test("detects date field", async () => {
    mockDocs([{ createdAt: new Date() }]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "users", 100);
    expect(result.fields.createdAt.types.date).toBe(1);
  });

  test("detects array field", async () => {
    mockDocs([{ tags: ["a", "b"] }]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "posts", 100);
    expect(result.fields.tags.types.array).toBe(1);
  });

  test("detects mixed types on same field", async () => {
    mockDocs([
      { total: 100 },
      { total: "200" },
      { total: 300 },
    ]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "orders", 100);
    expect(result.fields.total.types.integer).toBe(2);
    expect(result.fields.total.types.string).toBe(1);
  });

  test("computes frequency as percentage of total docs", async () => {
    mockDocs([
      { name: "A", phone: "111" },
      { name: "B", phone: "222" },
      { name: "C" },             // no phone
      { name: "D" },             // no phone
    ]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "users", 100);
    expect(result.fields.name.frequency).toBe(100);
    expect(result.fields.phone.frequency).toBe(50);
  });

  test("skips _id field", async () => {
    const { ObjectId } = await import("mongodb").catch(() => ({ ObjectId: class {} }));
    mockDocs([{ _id: "abc123", name: "Alice" }]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "users", 100);
    expect(result.fields._id).toBeUndefined();
    expect(result.fields.name).toBeDefined();
  });

  test("handles nested objects with dot-notation paths", async () => {
    mockDocs([{ address: { city: "Mumbai", zip: "400001" } }]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "users", 100);
    expect(result.fields["address"]).toBeDefined();
    expect(result.fields["address.city"]).toBeDefined();
    expect(result.fields["address.zip"]).toBeDefined();
  });

  test("handles empty collection (no documents)", async () => {
    mockDocs([]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "empty", 100);
    expect(result.sampleSize).toBe(0);
    expect(Object.keys(result.fields)).toHaveLength(0);
  });

  test("handles null field values", async () => {
    mockDocs([{ phone: null }]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "users", 100);
    expect(result.fields.phone).toBeDefined();
    expect(result.fields.phone.count).toBe(1);
  });

  test("double (float) is detected separately from integer", async () => {
    mockDocs([{ price: 9.99 }]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "products", 100);
    expect(result.fields.price.types.double).toBe(1);
    expect(result.fields.price.types.integer).toBeUndefined();
  });

  test("fields in only some documents get correct count", async () => {
    mockDocs([
      { a: 1, b: 2 },
      { a: 3 },
      { a: 5 },
    ]);
    const result = await inferCollectionSchema({ db: mockDb }, "testdb", "col", 100);
    expect(result.fields.a.count).toBe(3);
    expect(result.fields.b.count).toBe(1);
  });
});

// ─── getMongoCollections ──────────────────────────────────────────────────────

describe("getMongoCollections", () => {
  test("returns only base collections, not system ones", async () => {
    mockListCollections.mockReturnValue({
      toArray: jest.fn().mockResolvedValue([
        { name: "orders",        type: "collection" },
        { name: "users",         type: "collection" },
        { name: "system.views",  type: "view" },
      ]),
    });
    const mockClient = { db: mockDb };
    const cols = await getMongoCollections(mockClient, "testdb");
    expect(cols).toEqual(["orders", "users"]);
    expect(cols).not.toContain("system.views");
  });

  test("returns collections sorted alphabetically", async () => {
    mockListCollections.mockReturnValue({
      toArray: jest.fn().mockResolvedValue([
        { name: "zebra",  type: "collection" },
        { name: "alpha",  type: "collection" },
        { name: "middle", type: "collection" },
      ]),
    });
    const mockClient = { db: mockDb };
    const cols = await getMongoCollections(mockClient, "testdb");
    expect(cols).toEqual(["alpha", "middle", "zebra"]);
  });

  test("returns empty array for empty database", async () => {
    mockListCollections.mockReturnValue({ toArray: jest.fn().mockResolvedValue([]) });
    const mockClient = { db: mockDb };
    const cols = await getMongoCollections(mockClient, "testdb");
    expect(cols).toEqual([]);
  });
});