import { test } from "node:test";
import assert from "node:assert/strict";
import { activate } from "../extensions/manga-tags/src/source.js";

test("manga tags keep spoiler and unclassified tags out of the default panel", async () => {
  let requests = 0;
  const id = 30013;
  const tag = { isGeneralSpoiler: false, isMediaSpoiler: false };
  const { getPanel } = activate({
    host: {
      async fetch({ body }) {
        requests++;
        assert.deepEqual(JSON.parse(body).variables, { id });
        return { status: 200, body: JSON.stringify({ data: { Media: {
          id, genres: ["Adventure", "Adventure", "Comedy"],
          tags: [
            { ...tag, id: 1, name: "Action", rank: 75 },
            { ...tag, id: 2, name: "Media spoiler", isMediaSpoiler: true, rank: 99 },
            { ...tag, id: 3, name: "General spoiler", isGeneralSpoiler: true, rank: 90 },
            { id: 4, name: "Unknown flags" },
            { ...tag, id: 5, name: "Pirates", rank: 99 },
            { ...tag, id: 6, name: "Duplicate spoiler" },
            { ...tag, id: 6, name: "Duplicate spoiler", isMediaSpoiler: true },
          ],
        } } }) };
      },
    },
  });
  assert.deepEqual((await getPanel("tags", { animeId: id })).items, []);
  assert.equal(requests, 0);
  const regular = await getPanel("tags", { mangaId: id });
  assert.deepEqual(regular.items.map(({ title }) => title), ["Genres", "Pirates", "Action"]);
  assert.equal(regular.items[0].description, "Adventure · Comedy");
  const spoilers = await getPanel("spoilers", { mangaId: id });
  assert.deepEqual(spoilers.items.map(({ title }) => title), [
    "Media spoiler", "General spoiler", "Unknown flags", "Duplicate spoiler",
  ]);
});
