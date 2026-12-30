import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("every story has its text in both languages", () => {
  const file = new URL("../src/content/stories.json", import.meta.url);
  const { stories } = JSON.parse(readFileSync(file, "utf8"));
  assert.ok(stories.length > 0);
  for (const story of stories) {
    assert.deepEqual(Object.keys(story).sort(), ["en", "it"]);
    assert.match(story.it, /\S/);
    assert.match(story.en, /\S/);
  }
});
