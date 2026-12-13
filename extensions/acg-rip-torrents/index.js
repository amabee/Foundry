// extensions/nyaa/src/torrent-feed.js
function queryText(value) {
  if (typeof value !== "string" || value.length > 200)
    throw Error("Invalid torrent query.");
  return value.trim();
}

// extensions/nyaa/src/community-torrents.js
function torrentSource(search) {
  return ({ host }) => ({
    async searchTorrents(input) {
      const query = queryText(input);
      return query.length < 2 ? [] : await search(host, query);
    }
  });
}
async function readFeed(host, url, accept, maxLength = 512 * 1024) {
  const response = await host.fetch({ url, headers: { Accept: accept } });
  if (response.status !== 200)
    throw Error("The torrent source returned HTTP " + response.status + ".");
  if (typeof response.body !== "string" || response.body.length > maxLength)
    throw Error("Invalid torrent search response.");
  return response.body;
}
function text(value) {
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return (value ?? "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(
    /&(#x[\da-f]+|#\d+|[a-z]+);/gi,
    (match, key) => {
      if (!key.startsWith("#")) return Object.hasOwn(entities, key) ? entities[key] : match;
      const point = /^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return point > 0 && point <= 1114111 && !(point >= 55296 && point <= 57343) ? String.fromCodePoint(point) : match;
    }
  ).trim();
}
function rssField(item, name) {
  return new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + name + ">", "i").exec(item)?.[1];
}
function rssItems(feed) {
  if (!feed.trim()) return [];
  if (!/<rss\b/i.test(feed)) throw Error("Unexpected torrent RSS response.");
  return [...feed.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map((match) => match[1]);
}

// extensions/acg-rip-torrents/src/source.js
var activate = torrentSource(async (host, query) => {
  const feed = await readFeed(host, "https://acg.rip/1.xml?term=" + encodeURIComponent(query), "application/rss+xml");
  const results = /* @__PURE__ */ new Map();
  for (const entry of rssItems(feed)) {
    const name = text(rssField(entry, "title")).slice(0, 300);
    const link = /<enclosure\b[^>]*\burl="(https:\/\/acg\.rip\/t\/[1-9]\d{0,9}\.torrent)"/i.exec(entry)?.[1];
    if (name && link) results.set(link, { name, link, seeds: null });
    if (results.size === 50) break;
  }
  return [...results.values()];
});
export {
  activate
};
