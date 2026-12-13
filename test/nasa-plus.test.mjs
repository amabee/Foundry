import assert from "node:assert/strict";
import test from "node:test";
import { activate } from "../extensions/nasa-plus/index.js";

const open = () =>
  activate({
    host: {
      async fetch() {
        assert.fail("The curated catalogue should not access the network");
      },
    },
  });

test("NASA+ exposes documentaries by film title and series by episode title", async () => {
  const source = await open();
  const [film] = await source.search("Artemis I: The Documentary", {
    kind: "movie",
  });
  assert.equal(film.kind, "movie");
  assert.deepEqual(await source.search(film.title, { kind: "tv" }), []);
  const [series] = await source.search("Our Alien Earth: Iceland", {
    kind: "tv",
  });
  assert.equal(series.id, "our-alien-earth");
  assert.equal(series.kind, "tv");
});

test("NASA+ preserves episode numbers and exact streams", async () => {
  const source = await open();
  const episodes = await source.getEpisodes("elements-of-webb");
  assert.deepEqual(
    episodes.map((row) => row.number),
    Array.from({ length: 13 }, (_, i) => i),
  );
  assert(episodes.every((row) => row.season === 1));
  const intro = episodes[0];
  const [stream] = await source.getStreams(intro.id);
  assert.deepEqual(stream.videoSources, [
    {
      url: "https://nasaplus.akamaized.net/output/15998.m3u8",
      type: "hls",
      quality: "Auto",
    },
  ]);
  assert.deepEqual(
    await source.getStreams(intro.id, { excludeServers: ["NASA+"] }),
    [],
  );
  assert.deepEqual(await source.getStreams("https://example.com/video"), []);
});
