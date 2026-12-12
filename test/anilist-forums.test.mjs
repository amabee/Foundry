import { test } from "node:test";
import assert from "node:assert/strict";
import { activate } from "../extensions/anilist-forums/index.js";

const thread = (id = 1, extra = {}) => ({ id, title: "A &amp; B", replyCount: 12, viewCount: 100,
  createdAt: 1700000000, repliedAt: 1700000300, user: { name: "Example" },
  categories: [{ name: "Anime" }], ...extra });
const page = (currentPage = 1, hasNextPage = true, threads = [thread()]) => ({
  status: 200, body: JSON.stringify({ data: { Page: { pageInfo: { currentPage, hasNextPage }, threads } } }),
});
function setup(reply = () => page()) {
  const requests = [];
  const plugin = activate({ host: {
    fetch: async request => { requests.push(request); return reply(request, requests.length); },
    readLibrary() { throw Error("Unexpected library read"); },
    readProgress() { throw Error("Unexpected progress read"); },
  } });
  return { plugin, requests };
}

test("AniList Forums uses public POST queries and canonical thread links with bounded plain text", async () => {
  const { plugin, requests } = setup(() => page(1, true, [thread(1, {
    title: "<script>bad()</script><b>A &amp; B</b>",
    siteUrl: "javascript:alert(1)", user: { name: "<img src=x onerror=alert(1)>Example" },
    categories: [{ name: "Anime" }, null], isSticky: true,
  }), thread(1), thread(-1), thread(2, { title: "" }), null]));
  assert.equal(requests.length, 0);
  const panel = await plugin.getPanel("active");
  assert.equal(panel.items.length, 1);
  assert.equal(panel.items[0].title, "A & B");
  assert.equal(panel.items[0].url, "https://anilist.co/forum/thread/1");
  assert.equal(panel.items[0].badge, "Pinned");
  assert.equal(panel.items[0].publishedAt, new Date(1700000300000).toISOString());
  assert.equal(panel.items[0].description, "By Example · 12 replies · 100 views · Anime");
  assert.deepEqual(panel.actions.map(a => a.id), ["next"]);
  const request = requests[0], data = JSON.parse(request.body);
  assert.equal(request.url, "https://graphql.anilist.co/");
  assert.equal(request.method, "POST");
  // The broker normalizes header names in the real sandbox.
  assert.equal(request.headers["Content-Type"] ?? request.headers["content-type"], "application/json");
  assert.equal(Object.keys(request.headers).some(k => /authorization|cookie/i.test(k)), false);
  assert.deepEqual(data.variables, { page: 1, perPage: 20, sort: ["REPLIED_AT_DESC"] });
  assert.doesNotMatch(data.query, /categoryId/);
  assert.doesNotMatch(data.query, /mutation|isSubscribed|isLiked|body|token|Viewer/);
});

test("AniList Forums pages independently, refreshes the current page and guards unavailable actions", async () => {
  const { plugin, requests } = setup(request => {
    const n = JSON.parse(request.body).variables.page;
    return page(n, n < 3, [thread(n)]);
  });
  await assert.rejects(async () => plugin.runAction("active", "next"));
  await plugin.getPanel("active");
  await assert.rejects(async () => plugin.runAction("active", "previous"));
  let panel = await plugin.runAction("active", "next");
  assert.equal(panel.items[0].id, "thread-2");
  assert.deepEqual(panel.actions.map(a => a.id), ["previous", "first", "next"]);
  assert.equal((await plugin.getPanel("active")).items[0].id, "thread-2");
  assert.equal((await plugin.getPanel("recent")).items[0].id, "thread-1");
  assert.deepEqual(JSON.parse(requests.at(-1).body).variables.sort, ["ID_DESC"]);
  assert.equal((await plugin.getPanel("releases")).items[0].id, "thread-1");
  assert.match(JSON.parse(requests.at(-1).body).query, /categoryId: 5/);
  panel = await plugin.runAction("active", "next");
  assert.deepEqual(panel.actions.map(a => a.id), ["previous", "first"]);
  const count = requests.length;
  await assert.rejects(async () => plugin.runAction("active", "next"));
  await assert.rejects(async () => plugin.runAction("active", "delete"));
  await assert.rejects(async () => plugin.getPanel("constructor"));
  await assert.rejects(async () => plugin.runAction("unknown", "first"));
  assert.equal(requests.length, count);
  assert.equal((await plugin.runAction("active", "previous")).items[0].id, "thread-2");
  assert.equal((await plugin.runAction("active", "first")).items[0].id, "thread-1");
});

test("AniList Forums preserves successful page state after failed navigation", async () => {
  let failure = false;
  const { plugin, requests } = setup(request => {
    const n = JSON.parse(request.body).variables.page;
    return failure ? { status: 503, body: "offline" } : page(n);
  });
  await plugin.getPanel("active");
  failure = true;
  await assert.rejects(async () => plugin.runAction("active", "next"), /503/);
  failure = false;
  await plugin.getPanel("active");
  assert.equal(JSON.parse(requests.at(-1).body).variables.page, 1);
  await plugin.runAction("active", "next");
  assert.equal(JSON.parse(requests.at(-1).body).variables.page, 2);
});

test("AniList Forums handles empty results, bounded fields and absent optional metadata", async () => {
  let response = page(1, false, []);
  const { plugin } = setup(() => response);
  const empty = await plugin.getPanel("active");
  assert.equal(empty.items.length, 0);
  assert.equal(empty.actions.length, 0);
  assert.match(empty.emptyMessage, /No forum threads/);
  response = page(1, false, [thread(1, { title: "X".repeat(500), user: null, categories: {},
    createdAt: null, repliedAt: "bad", replyCount: -1, viewCount: 2.5, isLocked: true })]);
  const item = (await plugin.getPanel("recent")).items[0];
  assert.equal(item.title.length, 300);
  assert.equal(item.description, "0 replies · 0 views");
  assert.equal(item.badge, "Locked");
  assert.equal(item.publishedAt, undefined);
});

test("AniList Forums rejects rate limits, GraphQL errors, malformed and oversized responses", async () => {
  let response;
  const { plugin, requests } = setup(() => response);
  const invalid = [
    { status: 429, body: "slow down" }, { status: 403, body: "challenge" },
    { status: 200, body: "<html>challenge</html>" }, { status: 200, body: "x".repeat(1048577) },
    { status: 200, body: "null" }, { status: 200, body: JSON.stringify({ errors: [{ message: "Private" }] }) },
    { status: 200, body: JSON.stringify({ errors: {}, data: { Page: {} } }) },
    { status: 200, body: JSON.stringify({ data: { Page: { threads: [], pageInfo: {} } } }) },
    page(2), page(1, "true"), page(1, true, Array.from({ length: 21 }, (_, i) => thread(i + 1))),
    page(1, false, [thread(1, { title: null })]),
  ];
  for (const bad of invalid) {
    response = bad;
    await assert.rejects(async () => plugin.getPanel("active"));
  }
  // Failures do not trigger hidden retries or extra requests.
  assert.equal(requests.length, invalid.length);
});
