import assert from "node:assert/strict";
import { test } from "node:test";
import { activate } from "../extensions/manga-reading-links/index.js";

test("Manga Reading Links groups languages and filters unsupported destinations", async () => {
  const release = {
    site: "MANGA Plus",
    type: "STREAMING",
    url: "https://mangaplus.shueisha.co.jp/titles/100020",
  };
  const plugin = activate({ host: { async fetch(request) {
    const { query, variables } = JSON.parse(request.body);
    assert.match(query, /type: MANGA/);
    assert.deepEqual(variables, { id: 30013 });
    return { status: 200, body: JSON.stringify({ data: { Media: {
      id: 30013,
      externalLinks: [
        { ...release, language: "English" },
        { ...release, language: "Spanish" },
        { ...release, url: release.url + "1", isDisabled: true },
        { ...release, url: release.url + "2", type: "INFO" },
        { ...release, url: "https://mangaplus.shueisha.co.jp.evil.example/title" },
        { ...release, url: "https://mangaplus.shueisha.co.jp@evil.example/title" },
        { ...release, site: "VIZ" },
      ],
    } } }) };
  } } });
  assert.deepEqual((await plugin.getPanel("reading", { animeId: 30013 })).items, []);
  const result = await plugin.getPanel("reading", { mangaId: 30013 });
  assert.deepEqual(result.items.map(({ title, url, description }) => ({ title, url, description })), [
    { title: release.site, url: release.url, description: "English, Spanish" },
  ]);
});
