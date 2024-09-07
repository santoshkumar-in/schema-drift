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
