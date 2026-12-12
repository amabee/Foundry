import assert from "node:assert/strict";
import { test } from "node:test";
import { activate } from "../extensions/anime-trailers/index.js";

test("trailer lookup builds exact video links and filters unsafe or unavailable results", async () => {
  let calls = 0;
  let media = { id: 42, isAdult: false, trailer: { site: "youtube", id: "d6kBeJjTGnY" } };
  const plugin = activate({ host: { fetch: async request => {
    calls++;
    assert.deepEqual(JSON.parse(request.body).variables, { id: 42 });
    return { status: 200, body: JSON.stringify({ data: { Media: media } }) };
  } } });
  assert.equal((await plugin.getPanel("trailer")).items.length, 0);
  assert.equal(calls, 0);
  const load = () => plugin.getPanel("trailer", { animeId: 42 });
  assert.equal((await load()).items[0].url, "https://www.youtube.com/watch?v=d6kBeJjTGnY");
  media.trailer = { site: "dailymotion", id: "x42" };
  assert.equal((await load()).items[0].url, "https://www.dailymotion.com/video/x42");
  for (const trailer of [null, { site: "youtube", id: "x&unexpected=true" }, { site: "other", id: "d6kBeJjTGnY" }]) {
    media.trailer = trailer;
    assert.equal((await load()).items.length, 0);
  }
  media = { ...media, isAdult: true, trailer: { site: "youtube", id: "d6kBeJjTGnY" } };
  assert.equal((await load()).items.length, 0);
});
