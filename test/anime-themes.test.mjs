import { test } from "node:test";
import assert from "node:assert/strict";
import { activate } from "../extensions/anime-themes/index.js";

test("AnimeThemes uses exact AniList IDs and omits spoiler, adult and foreign clips", async () => {
  const requests = [];
  const video = (link, flags = {}) => ({ nsfw: false, spoiler: false, ...flags, videos: { nodes: [{ link }] } });
  const theme = (id, entry) => ({ id, type: "OP", sequence: id, song: { title: { romaji: "Song" } }, animethemeentries: [entry] });
  const href = "https://v.animethemes.moe/Anime-OP1.webm";
  const plugin = activate({ host: { fetch: async request => {
    requests.push(request);
    return { status: 200, body: JSON.stringify({data: {findAnimeByExternalSite: [{title: {english: "Anime"}, animethemes: [
      theme(1, video(href)), theme(2, video(href, {spoiler: true})),
      theme(3, video(href, {nsfw: true})), theme(4, video("https://v.animethemes.moe.example/clip.webm")),
    ]}]}}) };
  } } });
  assert.equal((await plugin.getPanel("themes")).items.length, 0);
  assert.equal(requests.length, 0);
  const panel = await plugin.getPanel("themes", {animeId: 16498});
  assert.deepEqual(panel.items, [{ id: "theme-1", title: "Song", badge: "Opening 1", url: href, description: "Anime" }]);
  assert.deepEqual(JSON.parse(requests[0].body).variables, { ids: [16498] });
  assert.equal(requests[0].url, "https://graphql.animethemes.moe/");
});
