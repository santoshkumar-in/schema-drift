import { validateConnectionConfig, resolveConnectionConfig } from "../src/utils/config.js";

describe("validateConnectionConfig", () => {
  test("errors when config is null", () => {
    expect(validateConnectionConfig("mysql", null).length).toBeGreaterThan(0);
  });
  test("requires database", () => {
    expect(validateConnectionConfig("mysql", { user: "root" }).some(e => e.includes("database"))).toBe(true);
  });
  test("valid mysql config has no errors", () => {
    expect(validateConnectionConfig("mysql", { database:"db", user:"root", host:"localhost" })).toHaveLength(0);
  });
  test("valid mongodb uri config has no errors", () => {
    expect(validateConnectionConfig("mongodb", { database:"db", uri:"mongodb://localhost" })).toHaveLength(0);
  });
});
