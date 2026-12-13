import assert from "node:assert/strict";
import { test } from "node:test";
import { activate } from "../extensions/anime-reviews/index.js";

const review = {
  id: 42,
  summary: " A strong\n opening ",
  private: false,
  createdAt: 1700000000,
  score: 0,
  user: { name: "Reader" },
  media: {
    type: "ANIME",
    isAdult: false,
    title: { english: null, romaji: "Example" },
  },
};

function response(reviews) {
  return { status: 200, body: JSON.stringify({ data: { Page: { reviews } } }) };
}

test("review feeds keep AniList order and skip private, adult, duplicate and non-anime rows", async () => {
  const orders = [];
  const plugin = activate({
    host: {
      async fetch(request) {
        assert.equal(request.url, "https://graphql.anilist.co/");
        assert.equal(request.method, "POST");
        const { query, variables } = JSON.parse(request.body);
        assert.match(query, /reviews\(mediaType: ANIME/);
        assert.doesNotMatch(query, /\bbody\b|Viewer|\bmutation\b/);
        assert.equal(variables.limit, 20);
        orders.push(variables.sort[0]);
        return response([
          review,
          { ...review, summary: "Duplicate" },
          { ...review, id: 43, private: true },
          { ...review, id: 44, media: { ...review.media, isAdult: true } },
          { ...review, id: 45, media: { ...review.media, type: "MANGA" } },
          {
            ...review,
            id: 46,
            score: null,
            createdAt: null,
            summary: null,
            user: null,
          },
        ]);
      },
    },
  });
  const recent = await plugin.getPanel("recent");
  const top = await plugin.getPanel("top");
  assert.deepEqual(orders, ["CREATED_AT_DESC", "RATING_DESC"]);
  assert.notEqual(recent.title, top.title);
  assert.deepEqual(top.items, [
    {
      id: "review-42",
      title: "Example",
      description: "A strong opening\nReviewed by Reader",
      url: "https://anilist.co/review/42",
      badge: "0/100",
      publishedAt: "2023-11-14T22:13:20.000Z",
    },
    {
      id: "review-46",
      title: "Example",
      description: "",
      url: "https://anilist.co/review/46",
    },
  ]);
});

test("an empty feed is distinct from rate limiting and malformed API responses", async () => {
  let reply = response([]);
  const plugin = activate({ host: { fetch: async () => reply } });
  assert.deepEqual((await plugin.getPanel("recent")).items, []);
  reply = { status: 429, body: "" };
  await assert.rejects(() => plugin.getPanel("recent"), /rate limiting/);
  reply = { status: 200, body: "invalid-json" };
  await assert.rejects(() => plugin.getPanel("top"), /invalid review response/);
  reply = {
    status: 200,
    body: '{"errors":[{"message":"fixture"}],"data":{"Page":{"reviews":[]}}}',
  };
  await assert.rejects(() => plugin.getPanel("top"), /could not load/);
  await assert.rejects(() => plugin.getPanel("constructor"), /Unknown/);
});

test("title reviews use the exact anime ID and ignore mismatched responses", async () => {
  let calls = 0;
  const plugin = activate({
    host: {
      async fetch(request) {
        calls++;
        assert.equal(JSON.parse(request.body).variables.mediaId, 42);
        return response([
          { ...review, mediaId: 42 },
          { ...review, mediaId: 2, id: 10 },
        ]);
      },
    },
  });
  assert.deepEqual((await plugin.getPanel("title")).items, []);
  await assert.rejects(
    () => plugin.getPanel("title", { animeId: "42" }),
    /Invalid/,
  );
  assert.equal(calls, 0);
  const result = await plugin.getPanel("title", { animeId: 42 });
  assert.equal(result.title, "Reviews · Example");
  assert.deepEqual(
    result.items.map(({ id }) => id),
    ["review-42"],
  );
});
