import assert from "node:assert/strict";
import { test } from "node:test";
import { activate } from "../extensions/voice-cast/index.js";

test("Voice Cast separates language credits and retains characters with missing credits", async () => {
  let calls = 0;
  const lead = { role: "MAIN", node: { id: 1, name: { full: "Lead" } },
    japanese: [{ name: { full: "Actor A" } }, { name: { full: "Actor A" } }],
    english: [{ name: { full: "Actor B" } }] };
  const plugin = activate({ host: { fetch: async request => {
    calls++;
    assert.deepEqual(JSON.parse(request.body).variables, { id: 42 });
    return { status: 200, body: JSON.stringify({ data: { Media: { id: 42, characters: {
      edges: [lead, lead, { role: "SUPPORTING", node: { id: 2, name: { full: "Supporting" } } }],
    } } } }) };
  } } });
  assert.equal((await plugin.getPanel("cast")).items.length, 0);
  assert.equal(calls, 0);
  const { items } = await plugin.getPanel("cast", { animeId: 42 });
  assert.equal(items.length, 2);
  assert.equal(items[0].description, "Japanese: Actor A\nEnglish: Actor B");
  assert.equal(items[0].url, "https://anilist.co/character/1");
  assert.match(items[1].description, /No Japanese or English/);
});
