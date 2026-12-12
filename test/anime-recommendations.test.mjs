import { test } from "node:test";
import assert from "node:assert/strict";
import { activate } from "../extensions/anime-recommendations/index.js";

test("recommendations use the selected AniList ID and omit duplicate, adult and non-anime results", async () => {
  let requests = 0;
  const media = { id: 91, type: "ANIME", isAdult: false, title: { romaji: "Example" } };
  const plugin = activate({ host: { fetch: async request => {
    requests++;
    assert.deepEqual(JSON.parse(request.body).variables, { id: 42 });
    const nodes = [media, media, { ...media, id: 42 }, { ...media, id: 92, isAdult: true },
      { ...media, id: 93, type: "MANGA" }, { ...media, id: 94, isAdult: null }]
      .map(mediaRecommendation => ({ rating: 12, mediaRecommendation }));
    return { status: 200, body: JSON.stringify({ data: { Media: { id: 42, recommendations: { nodes } } } }) };
  } } });
  assert.equal((await plugin.getPanel("similar")).items.length, 0);
  assert.equal(requests, 0);
  const panel = await plugin.getPanel("similar", { animeId: 42 });
  assert.deepEqual(panel.items.map(item => item.url), ["https://anilist.co/anime/91"]);
});
