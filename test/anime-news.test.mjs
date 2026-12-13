import { test } from "node:test";
import assert from "node:assert/strict";
import { activate } from "../extensions/anime-news/index.js";
const feed = (items) => "<rss><channel>" + items + "</channel></rss>";
const item = (
  title = "Fixture &amp; title",
  link = "https://www.animenewsnetwork.com/news/fixture",
) =>
  "<item><title>" +
  title +
  "</title><link>" +
  link +
  "</link><description><![CDATA[<b>Plain</b> excerpt &amp; text]]></description><pubDate>Wed, 04 Nov 2026 12:00:00 GMT</pubDate></item>";
test("Anime News presents bounded plain-text headlines with publisher links", async () => {
  const requests = [];
  const plugin = activate({
    host: {
      fetch: async (input) => {
        requests.push(input);
        return {
          status: 200,
          body: feed(
            item() + item() + item("Foreign", "https://other.example/news"),
          ),
        };
      },
    },
  });
  const panel = await plugin.getPanel("latest");
  assert.equal(panel.items.length, 1);
  assert.equal(panel.items[0].title, "Fixture & title");
  assert.equal(panel.items[0].description, "Plain excerpt & text");
  assert.equal(panel.items[0].publishedAt, "2026-11-04T12:00:00.000Z");
  assert.equal(
    requests[0].url,
    "https://www.animenewsnetwork.com/news/rss.xml?ann-edition=us",
  );
  assert.equal(panel.actions.length, 0);
});
test("Anime News handles empty feeds and rejects challenges, entities and failed requests", async () => {
  let response = { status: 200, body: feed("") };
  const plugin = activate({ host: { fetch: async () => response } });
  assert.equal((await plugin.getPanel("latest")).items.length, 0);
  for (const bad of [
    { status: 403, body: "Denied" },
    { status: 200, body: "<html>Challenge</html>" },
    { status: 200, body: '<!ENTITY x SYSTEM "file:///secret"><rss/>' },
    { status: 200, body: feed(item("No", "javascript:alert(1)")) },
  ]) {
    response = bad;
    await assert.rejects(() => plugin.getPanel("latest"));
  }
  await assert.rejects(() => plugin.getPanel("other"));
});
test("Anime News caps results and leaves account and library APIs unused", async () => {
  const plugin = activate({
    host: {
      fetch: async () => ({
        status: 200,
        body: feed(
          Array.from({ length: 80 }, (_, i) =>
            item("Story " + i, "https://www.animenewsnetwork.com/news/" + i),
          ).join(""),
        ),
      }),
      readLibrary: () => {
        throw Error("No library access");
      },
    },
  });
  assert.equal((await plugin.getPanel("latest")).items.length, 30);
});

test("Anime News loads publisher preview metadata lazily and caches it independently of the feed", async () => {
  const requests = [];
  const plugin = activate({
    host: {
      fetch: async (request) => {
        requests.push(request);
        return {
          status: 200,
          body: request.url.includes("rss.xml")
            ? feed(item("&lt;cite&gt;Title&lt;/cite&gt;"))
            : '<html><head><meta content="https://www.animenewsnetwork.com/thumbnails/crop600x315gL0/cms/news/example.jpg?x=1&amp;y=2" property="og:image"></head><body>Not displayed</body></html>',
        };
      },
    },
  });
  const panel = await plugin.getPanel("latest");
  assert.equal(panel.layout, "news");
  assert.equal(panel.items[0].title, "Title");
  assert.equal(requests.length, 1);
  const preview = await plugin.getPreview("latest", panel.items[0].id);
  assert.equal(
    preview.imageUrl,
    "https://www.animenewsnetwork.com/thumbnails/crop600x315gL0/cms/news/example.jpg?x=1&y=2",
  );
  assert.deepEqual(
    await plugin.getPreview("latest", panel.items[0].id),
    preview,
  );
  assert.equal(requests.length, 2);
  await assert.rejects(async () =>
    plugin.getPreview("latest", "arbitrary-url"),
  );
  await assert.rejects(async () =>
    plugin.getPreview("other", panel.items[0].id),
  );
  assert.equal(requests.length, 2);
});
test("Anime News keeps headlines usable when metadata fails or contains foreign and unsafe image URLs", async () => {
  for (const html of [
    '<meta property="og:image" content="https://evil.test/pixel.png">',
    '<meta property="og:image" content="https://www.animenewsnetwork.com@evil.test/pixel.png">',
    '<meta property="og:image" content="data:image/svg+xml,bad">',
    '<script><meta property="og:image" content="https://www.animenewsnetwork.com/images/fake.jpg"></script>',
    '<!-- <meta property="og:image" content="https://www.animenewsnetwork.com/images/fake.jpg"> -->',
    "<html>No image</html>",
  ]) {
    let requests = 0;
    const plugin = activate({
      host: {
        fetch: async (request) => {
          requests++;
          return {
            status: 200,
            body: request.url.includes("rss.xml") ? feed(item()) : html,
          };
        },
      },
    });
    const panel = await plugin.getPanel("latest");
    assert.deepEqual(await plugin.getPreview("latest", panel.items[0].id), {});
    assert.equal(panel.items.length, 1);
    await plugin.getPreview("latest", panel.items[0].id);
    assert.equal(requests, 2);
  }
});

test("Anime News strips RSS-encoded markup and retains article URL entities", async () => {
  const rss = feed(
    item(
      "2 &lt; 3",
      "https://www.animenewsnetwork.com/news/story?a=1&amp;b=2",
    ).replace(
      /<description>[\s\S]*?<\/description>/,
      "<description>&lt;cite&gt;Title&lt;/cite&gt; anime &amp;amp; manga</description>",
    ),
  );
  const plugin = activate({
    host: { fetch: async () => ({ status: 200, body: rss }) },
  });
  const [story] = (await plugin.getPanel("latest")).items;
  assert.equal(story.title, "2 < 3");
  assert.equal(story.description, "Title anime & manga");
  assert.equal(
    story.url,
    "https://www.animenewsnetwork.com/news/story?a=1&b=2",
  );
});

test("Anime News retries transient preview failures and accepts publisher Twitter thumbnails", async () => {
  let attempts = 0;
  const plugin = activate({
    host: {
      async fetch(request) {
        if (request.url.includes("rss.xml"))
          return { status: 200, body: feed(item()) };
        if (++attempts === 1) return { status: 503, body: "" };
        return {
          status: 200,
          body: '<head><meta name="twitter:image" content="/thumbnails/fixture.jpg"></head>',
        };
      },
    },
  });
  const [story] = (await plugin.getPanel("latest")).items;
  await assert.rejects(() => plugin.getPreview("latest", story.id), /503/);
  assert.deepEqual(await plugin.getPreview("latest", story.id), {
    imageUrl: "https://www.animenewsnetwork.com/thumbnails/fixture.jpg",
  });
});
