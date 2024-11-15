import { generateSuggestions } from "../src/core/suggestions.js";

describe("generateSuggestions", () => {
  test("generates ALTER TABLE for column_added", () => {
    const report = { type:"mysql", changes:[{ category:"column_added", table:"users", column:"phone", current:{ type:"varchar(15)" } }] };
    const s = generateSuggestions(report);
    expect(s.length).toBeGreaterThan(0);
    expect(s[0].code).toContain("ALTER TABLE");
  });
  test("generates $rename for field_possible_rename", () => {
    const report = { type:"mongodb", changes:[{ category:"field_possible_rename", collection:"orders", previous:"userId", current:"user_id" }] };
    expect(generateSuggestions(report)[0].code).toContain("$rename");
  });
  test("returns empty array for no actionable changes", () => {
    const report = { type:"mysql", changes:[{ category:"table_added", table:"users" }] };
    expect(generateSuggestions(report)).toHaveLength(0);
  });
});
