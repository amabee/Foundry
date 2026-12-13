import assert from "node:assert/strict";
import { test } from "node:test";
import { activate as english } from "../extensions/nyaa/index.js";
import { activate as basic } from "../extensions/nyaa-basic-torrents/index.js";
import { activate as nonEnglish } from "../extensions/nyaa-non-english/index.js";
import { activate as sukebei } from "../extensions/nyaa-sukebei/index.js";
import { activate as tosho } from "../extensions/animetosho-torrents/index.js";
import { activate as seadex } from "../extensions/seadex-torrents/index.js";

const hash = "ab".repeat(20);
const expected = {
  name: "A & B",
  seeds: 12,
  link: "magnet:?xt=urn:btih:" + hash.toUpperCase(),
};
for (const [name, activate, origin, category] of [
  ["Nyaa", english, "https://nyaa.si", "1_2"],
  ["Basic Nyaa", basic, "https://nyaa.si", "0_0"],
  ["Nyaa non-English", nonEnglish, "https://nyaa.si", "1_3"],
  ["Sukebei", sukebei, "https://sukebei.nyaa.si", "0_0"],
]) {
  test(
    name + " uses its own RSS category and outputs one canonical magnet",
    async () => {
      const item =
        "<item><title>A &amp; B</title><nyaa:infoHash>" +
        hash +
        "</nyaa:infoHash><nyaa:seeders>12</nyaa:seeders></item>";
      const source = await activate({
        host: {
          async fetch({ url }) {
            const request = new URL(url);
            assert.equal(request.origin, origin);
            assert.equal(request.searchParams.get("c"), category);
            assert.equal(request.searchParams.get("q"), "A & B");
            return {
              status: 200,
              body:
                "<rss><channel>" +
                item +
                item +
                "<item><title>bad</title></item></channel></rss>",
            };
          },
        },
      });
      assert.deepEqual(await source.searchTorrents("A & B"), [expected]);
    },
  );
}

test("Anime Tosho maps only verified hash fields from its replacement feed", async () => {
  const source = await tosho({
    host: {
      async fetch({ url }) {
        assert.equal(new URL(url).origin, "https://feed.animetosho.net");
        return {
          status: 200,
          body: JSON.stringify([
            { title: expected.name, info_hash: hash, seeders: 12 },
            { title: "bad", magnet_uri: "https://example.test/torrent" },
          ]),
        };
      },
    },
  });
  assert.deepEqual(await source.searchTorrents("A & B"), [expected]);
});

test("SeaDex queries the exact AniList ID and skips private trackers", async () => {
  const source = await seadex({
    host: {
      async fetch({ url }) {
        assert.equal(new URL(url).searchParams.get("filter"), "alID=1");
        return {
          status: 200,
          body: JSON.stringify({
            items: [
              {
                alID: 1,
                title: "Fixture",
                expand: {
                  trs: [
                    { tracker: "Private", infoHash: "c".repeat(40) },
                    {
                      tracker: "Nyaa",
                      infoHash: hash,
                      releaseGroup: "Group",
                      isBest: true,
                    },
                  ],
                },
              },
            ],
          }),
        };
      },
    },
  });
  assert.deepEqual(
    await source.searchTorrents("https://anilist.co/anime/1/Fixture/"),
    [
      {
        name: "[Group] Fixture (best release)",
        seeds: null,
        link: expected.link,
      },
    ],
  );
  await assert.rejects(() => source.searchTorrents("Fixture"), /AniList/);
});
