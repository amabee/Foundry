import assert from "node:assert/strict";
import { test } from "node:test";
import { activate } from "../extensions/anime-staff-credits/index.js";

test("Staff Credits uses the selected anime and groups each person's roles", async () => {
  let calls = 0;
  const person = { id: 12, name: { full: "Production Staff" } };
  const plugin = activate({ host: { async fetch(request) {
    calls++;
    assert.deepEqual(JSON.parse(request.body).variables, { id: 42 });
    return { status: 200, body: JSON.stringify({ data: { Media: { id: 42, staff: {
      edges: [
        { node: person, role: "Director" },
        { node: person, role: "Director" },
        { node: person, role: "Storyboard" },
        { node: { ...person, id: -2 }, role: "Invalid" },
      ],
      pageInfo: { hasNextPage: true },
    } } } }) };
  } } });
  assert.deepEqual((await plugin.getPanel("staff")).items, []);
  assert.equal(calls, 0);
  const panel = await plugin.getPanel("staff", { animeId: 42 });
  assert.equal(panel.items.length, 1);
  assert.equal(panel.items[0].description, "Director · Storyboard");
  assert.equal(panel.items[0].url, "https://anilist.co/staff/12");
  assert.match(panel.description, /full staff list/);
});
