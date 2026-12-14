import { test } from "node:test";
import assert from "node:assert/strict";
import { activate } from "../extensions/manga-publication/src/source.js";

test("publication details preserve partial dates and omit unknown totals", async () => {
  const id = 123;
  let requests = 0;
  const { getPanel } = activate({
    host: {
      async fetch({ body }) {
        requests++;
        assert.deepEqual(JSON.parse(body).variables, { id });
        return { status: 200, body: JSON.stringify({ data: { Media: {
          id, format: "MANGA", status: "FINISHED", countryOfOrigin: "JP",
          startDate: { year: 2000, month: null, day: null },
          endDate: { year: 2004, month: 2, day: 29 },
          chapters: null, volumes: 12,
          title: { english: "Example", native: "例" },
          synonyms: ["example", "Alternative"],
        } } }) };
      },
    },
  });
  assert.deepEqual((await getPanel("publication", { animeId: id })).items, []);
  assert.equal(requests, 0);
  const { items } = await getPanel("publication", { mangaId: id });
  assert.equal(items[0].description, [
    "Format · Manga", "Status · Finished", "Country of origin · JP",
    "First published · 2000", "Last published · Feb 29, 2004", "Volumes · 12",
  ].join("\n"));
  assert.equal(items[1].description, "Example\n例\nAlternative");
});
