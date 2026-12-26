import assert from "node:assert/strict";
import test from "node:test";
import { duration, formatDate, invalidRange } from "../src/options/history/dates.ts";

test("timeline labels preserve imported dates with year-only precision", () => {
  assert.equal(formatDate("2024"), "2024");
  assert.equal(formatDate("2024-02"), "Feb 2024");
  assert.equal(formatDate(""), "");
  assert.equal(formatDate("Spring 2023"), "Spring 2023");
  assert.equal(duration("2023", "2024-03"), "");
});

test("date bounds compare only the known precision", () => {
  assert.equal(invalidRange("2024-11", "2024"), false);
  assert.equal(invalidRange("2024", "2024-01"), false);
  assert.equal(invalidRange("2024-11", "2024-10"), true);
  assert.equal(invalidRange("2025", "2024-11"), true);
  assert.equal(invalidRange("2024-11", ""), false);
});

test("durations count both endpoint months and use today for ongoing entries", () => {
  assert.equal(duration("2024-11", "2024-11"), "1 mo");
  assert.equal(duration("2024-11", "2025-12"), "1 yr 2 mos");
  assert.equal(duration("2024-11", "2027-05", true, new Date(2025, 9, 1)), "1 yr");
  assert.equal(duration("2024-11", "2024-10"), "");
});
