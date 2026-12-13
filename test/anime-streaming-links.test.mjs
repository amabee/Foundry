import assert from "node:assert/strict";
import { test } from "node:test";
import { activate } from "../extensions/anime-streaming-links/index.js";

test("Streaming Links keeps only the selected title's supported provider URLs", async () => {
  const entry = { site: "Crunchyroll", type: "STREAMING" };
  const links = [
    { ...entry, url: "http://www.crunchyroll.com/series/example" },
    { ...entry, url: "https://www.crunchyroll.com/series/example" },
    { ...entry, url: "https://www.crunchyroll.com.evil.example/series/example" },
    { ...entry, url: "https://www.crunchyroll.com@evil.example/series/example" },
    { ...entry, url: "https://www.crunchyroll.com/series/other", type: "INFO" },
    { site: "Netflix", type: "STREAMING", language: "Japanese", url: "https://www.netflix.com/title/12" },
  ];
  let calls = 0;
  const source = activate({ host: { async fetch(request) {
    calls++;
    assert.equal(request.url, "https://graphql.anilist.co/");
    assert.deepEqual(JSON.parse(request.body).variables, { id: 42 });
    return { status: 200, body: JSON.stringify({ data: { Media: { id: 42, externalLinks: links } } }) };
  } } });
  assert.deepEqual((await source.getPanel("streaming")).items, []);
  assert.equal(calls, 0);
  const panel = await source.getPanel("streaming", { animeId: 42 });
  assert.deepEqual(panel.items.map(({ title, url }) => [title, url]), [
    ["Crunchyroll", "https://www.crunchyroll.com/series/example"],
    ["Netflix", "https://www.netflix.com/title/12"],
  ]);
  assert.equal(panel.items[1].badge, "Japanese");
});
