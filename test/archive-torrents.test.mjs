import assert from "node:assert/strict";
import { test } from "node:test";
import { activate as films } from "../extensions/archive-film-torrents/index.js";
import { activate as animation } from "../extensions/archive-animation-torrents/index.js";

for (const [collection, activate] of [
  ["feature_films", films],
  ["animationandcartoons", animation],
]) {
  test(
    collection +
      " torrent search stays inside its collection and ignores malformed identifiers",
    async () => {
      let calls = 0;
      const provider = activate({
        host: {
          fetch: async ({ url }) => {
            calls++;
            const target = new URL(url);
            assert.equal(target.origin, "https://archive.org");
            assert.equal(
              target.searchParams.get("q"),
              "collection:" +
                collection +
                ' AND format:"Archive BitTorrent" AND title:"A  film"',
            );
            return {
              status: 200,
              body: JSON.stringify({
                response: {
                  docs: [
                    { identifier: "valid", title: "A Film" },
                    { identifier: "valid", title: "A Film" },
                    { identifier: "bad/host", title: "A Film" },
                    { identifier: "two..dots", title: "A Film" },
                  ],
                },
              }),
            };
          },
        },
      });
      assert.deepEqual(await provider.searchTorrents(" "), []);
      assert.deepEqual(await provider.searchTorrents('A "film"'), [
        {
          name: "A Film",
          link: "https://archive.org/download/valid/valid_archive.torrent",
          seeds: null,
        },
      ]);
      assert.equal(calls, 1);
    },
  );
}
