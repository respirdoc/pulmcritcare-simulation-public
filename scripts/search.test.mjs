import assert from "node:assert/strict";
import test from "node:test";
import { matchesSearch, normalizeSearch } from "../src/lib/search.ts";

test("normalizeSearch ignores case, spaces, and punctuation", () => {
  assert.equal(normalizeSearch("  V-V ECMO  "), "vvecmo");
  assert.equal(normalizeSearch("PS/CPAP"), "pscpap");
  assert.equal(normalizeSearch("Case 01"), "case01");
});

test("matchesSearch is forgiving of punctuation and extra spaces", () => {
  const hay = "Case 01 — Freshly cannulated VV-ECMO";
  assert.equal(matchesSearch(hay, "vv"), true);
  assert.equal(matchesSearch(hay, "v-v"), true);
  assert.equal(matchesSearch(hay, "  case  01 "), true);
  assert.equal(matchesSearch(hay, "impella"), false);
  assert.equal(matchesSearch(hay, "   "), true);
});
