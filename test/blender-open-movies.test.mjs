import assert from "node:assert/strict";
import test from "node:test";
import { activate } from "../extensions/blender-open-movies/index.js";

const open = () =>
  activate({
    host: {
      async fetch() {
        assert.fail("The extension catalogue is offline");
      },
    },
  });

test("search keeps films and series separate and finds a series by episode name", async () => {
  const provider = await open();
  const [film] = await provider.search("  SINTEL ", { kind: "movie" });
  assert.equal(film?.id, "sintel");
  assert.equal(film.kind, "movie");
  assert.deepEqual(await provider.search("sintel", { kind: "tv" }), []);

  const [series] = await provider.search("Llamigos", { kind: "tv" });
  assert.equal(series?.id, "caminandes");
  assert.equal(series.kind, "tv");
  assert.deepEqual(await provider.search("llamigos", { kind: "movie" }), []);
});

test("episode IDs resolve to their own direct stream", async () => {
  const provider = await open();
  const episodes = await provider.getEpisodes("caminandes");
  assert.deepEqual(
    episodes.map(({ number, season, title }) => [number, season, title]),
    [
      [1, 1, "Llama Drama"],
      [2, 1, "Gran Dillama"],
      [3, 1, "Llamigos"],
    ],
  );
  const urls = [];
  for (const episode of episodes) {
    const [stream] = await provider.getStreams(episode.id);
    const [video] = stream.videoSources;
    assert.equal(video.type, "mp4");
    assert.match(
      video.url,
      /^https:\/\/(?:video\.blender\.org|archive\.org)\/.+\.mp4$/,
    );
    assert.deepEqual(
      await provider.getStreams(episode.id, {
        excludeServers: [stream.server],
      }),
      [],
    );
    urls.push(video.url);
  }
  assert.equal(new Set(urls).size, 3);
  assert.deepEqual(await provider.getStreams("caminandes|4"), []);
  assert.deepEqual(await provider.getEpisodes("constructor"), []);

  const [film] = await provider.getEpisodes("sintel");
  assert.equal(film.id, "sintel|1");
  assert.equal(film.season, undefined);
  assert.equal((await provider.getStreams(film.id))[0].server, "Blender");
});
