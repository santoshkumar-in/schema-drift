import { jest } from "@jest/globals";

const mockToArray  = jest.fn();
const mockAggregate = jest.fn(() => ({ toArray: mockToArray }));
const mockEstimated = jest.fn().mockResolvedValue(1000);
const mockCollection = jest.fn(() => ({ aggregate: mockAggregate, estimatedDocumentCount: mockEstimated }));
const mockListCollections = jest.fn(() => ({ toArray: jest.fn() }));
const mockDb = jest.fn(() => ({ collection: mockCollection, listCollections: mockListCollections }));

jest.unstable_mockModule("mongodb", () => ({
  MongoClient: jest.fn().mockImplementation(() => ({
    connect: jest.fn(), close: jest.fn(), db: mockDb,
  })),
}));

const { inferCollectionSchema, getMongoCollections } = await import("../src/core/mongo.js");

beforeEach(() => jest.clearAllMocks());

describe("inferCollectionSchema", () => {
  test("detects string fields", async () => {
    mockToArray.mockResolvedValue([{ name: "Alice" }, { name: "Bob" }]);
    const result = await inferCollectionSchema({}, "db", "users", 100);
    expect(result.fields.name.types.string).toBe(2);
  });
  test("detects mixed types", async () => {
    mockToArray.mockResolvedValue([{ total: 100 }, { total: "200" }]);
    const result = await inferCollectionSchema({}, "db", "orders", 100);
    expect(result.fields.total.types.integer).toBe(1);
    expect(result.fields.total.types.string).toBe(1);
  });
  test("computes frequency correctly", async () => {
    mockToArray.mockResolvedValue([{ a:1, b:2 }, { a:3 }, { a:5 }]);
    const result = await inferCollectionSchema({}, "db", "c", 100);
    expect(result.fields.a.frequency).toBe(100);
    expect(result.fields.b.frequency).toBeCloseTo(33.33, 1);
  });
  test("skips _id field", async () => {
    mockToArray.mockResolvedValue([{ _id: "x", name: "A" }]);
    const result = await inferCollectionSchema({}, "db", "c", 100);
    expect(result.fields._id).toBeUndefined();
  });
  test("handles nested objects", async () => {
    mockToArray.mockResolvedValue([{ address: { city: "Mumbai" } }]);
    const result = await inferCollectionSchema({}, "db", "c", 100);
    expect(result.fields["address.city"]).toBeDefined();
  });
});
