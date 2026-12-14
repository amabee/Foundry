import { test } from "node:test";
import assert from "node:assert/strict";
import { activate } from "../extensions/manga-database-links/src/source.js";

test("database links use the exact manga ID and accept only matching catalogue links", async () => {
  const id = 30001;
  let requests = 0;
  const publisher = { site: "Official Site", type: "INFO", isDisabled: false };
  const { getPanel } = activate({
    host: {
      async fetch({ body }) {
        requests++;
        assert.deepEqual(JSON.parse(body).variables, { id });
        return { status: 200, body: JSON.stringify({ data: { Media: {
          id, idMal: 1,
          externalLinks: [
            { ...publisher, url: "https://www.kana.fr/series/monster/" },
            { ...publisher, url: "https://kana.fr/series/monster" },
            { ...publisher, url: "https://kana.fr.example.org/series/monster/" },
            { ...publisher, url: "https://kana.fr/other/monster/" },
            { ...publisher, url: "https://one-piece.com/", isDisabled: true },
            { ...publisher, url: "https://one-piece.com/", type: "STREAMING" },
            { ...publisher, url: "https://one-piece.com/", site: "Yen Press" },
          ],
        } } }) };
      },
    },
  });
  assert.deepEqual((await getPanel("databases", { animeId: id })).items, []);
  assert.equal(requests, 0);
  const panel = await getPanel("databases", { mangaId: id });
  assert.deepEqual(panel.items.map(({ url }) => url), [
    "https://anilist.co/manga/30001",
    "https://myanimelist.net/manga/1",
    "https://www.kana.fr/series/monster/",
  ]);
});
