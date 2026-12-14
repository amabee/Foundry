import assert from "node:assert/strict";
import { test } from "node:test";
import { activate } from "../extensions/manga-credits/index.js";

test("Manga Credits uses manga context and combines credited roles", async () => {
  let calls = 0;
  const node = { id: 17, name: { full: "Fixture Creator" } };
  const plugin = activate({ host: { async fetch(request) {
    calls++;
    const { query, variables } = JSON.parse(request.body);
    assert.match(query, /type: MANGA/);
    assert.deepEqual(variables, { id: 30013 });
    return { status: 200, body: JSON.stringify({ data: { Media: {
      id: 30013,
      staff: { edges: [{ node, role: "Story" }, { node, role: "Art" }] },
    } } }) };
  } } });
  assert.deepEqual((await plugin.getPanel("staff", { animeId: 30013 })).items, []);
  assert.equal(calls, 0);
  const result = await plugin.getPanel("staff", { mangaId: 30013 });
  assert.deepEqual(result.items.map(({ title, description, url }) => ({ title, description, url })), [
    { title: "Fixture Creator", description: "Story · Art", url: "https://anilist.co/staff/17" },
  ]);
});
