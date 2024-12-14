import { diffSnapshots } from "../src/core/differ.js";

function ms(schema={},o={}) { return { type:"mysql", database:"testdb", capturedAt:"2024-01-01T10:00:00.000Z", tableCount:0, schema, ...o }; }
function col(name,type="varchar(255)",nullable=true) { return {name,type,nullable,defaultValue:null,extra:null,key:null,position:1}; }

describe("diffSnapshots", () => {
  test("throws for mismatched types", () => {
    expect(() => diffSnapshots(ms(), {type:"mongodb",database:"x",capturedAt:"",schema:{}})).toThrow();
  });
  test("no changes for identical schemas", () => {
    const schema = { users: { columns: [col("id","int")], indexes: [], rowCount: 0 } };
    expect(diffSnapshots(ms(schema), ms(schema)).totalChanges).toBe(0);
  });
  test("detects added table", () => {
    const report = diffSnapshots(ms({}), ms({ users: { columns: [], indexes: [], rowCount: 0 } }));
    expect(report.changes[0].category).toBe("table_added");
  });
  test("detects removed table as warning", () => {
    const report = diffSnapshots(ms({ users: { columns: [], indexes: [], rowCount: 0 } }), ms({}));
    expect(report.changes[0].severity).toBe("warning");
  });
  test("detects column type change as error", () => {
    const prev = ms({ u: { columns: [col("age","varchar(3)")], indexes: [], rowCount: 0 } });
    const curr = ms({ u: { columns: [col("age","int")],        indexes: [], rowCount: 0 } });
    expect(diffSnapshots(prev, curr).changes[0].severity).toBe("error");
  });
});

describe("MongoDB diffs", () => {
  function mo(schema={},o={}) { return { type:"mongodb", database:"testdb", capturedAt:"2024-01-01T10:00:00.000Z", schema, ...o }; }
  function f(freq=100, types={string:100}, count=100, total=100) { return {count,total,frequency:freq,types}; }

  test("detects added collection", () => {
    const report = diffSnapshots(mo({}), mo({ orders: { sampleSize:10, documentCount:10, fields:{} } }));
    expect(report.changes[0].category).toBe("collection_added");
  });
  test("detects field type change as error", () => {
    const prev = mo({ o: { sampleSize:100, documentCount:100, fields: { total: f(100,{integer:100},100,100) } } });
    const curr = mo({ o: { sampleSize:100, documentCount:100, fields: { total: f(100,{integer:75,string:25},100,100) } } });
    const change = diffSnapshots(prev, curr).changes.find(c => c.category === "field_type_changed");
    expect(change).toBeDefined();
  });
  test("detects possible rename", () => {
    const prev = mo({ o: { sampleSize:100, documentCount:100, fields: { userId: f() } } });
    const curr = mo({ o: { sampleSize:100, documentCount:100, fields: { user_id: f() } } });
    const change = diffSnapshots(prev, curr).changes.find(c => c.category === "field_possible_rename");
    expect(change).toBeDefined();
  });
});

describe("severity computation", () => {
  test("severity is none when no changes", () => {
    const schema = { u: { columns: [], indexes: [], rowCount: 0 } };
    expect(diffSnapshots(ms(schema), ms(schema)).severity).toBe("none");
  });
  test("severity is error when any change is error-level", () => {
    const prev = ms({ u: { columns: [{name:"age",type:"varchar(3)",nullable:true}], indexes:[], rowCount:0 } });
    const curr = ms({ u: { columns: [{name:"age",type:"int",nullable:true}],        indexes:[], rowCount:0 } });
    expect(diffSnapshots(prev, curr).severity).toBe("error");
  });
});
