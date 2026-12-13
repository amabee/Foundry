// extensions/nyaa/src/torrent-feed.js
function queryText(value) {
  if (typeof value !== "string" || value.length > 200)
    throw Error("Invalid torrent query.");
  return value.trim();
}
function torrentRows(rows) {
  const result = /* @__PURE__ */ new Map();
  for (const { name, hash, seeds } of rows) {
    if (typeof name !== "string" || !name.trim() || typeof hash !== "string" || !/^(?:[a-f0-9]{40}|[a-z2-7]{32})$/i.test(hash))
      continue;
    const identity = hash.toUpperCase();
    if (result.has(identity)) continue;
    result.set(identity, {
      name: name.trim().slice(0, 300),
      link: "magnet:?xt=urn:btih:" + identity,
      seeds: Number.isSafeInteger(seeds) && seeds >= 0 ? seeds : null
    });
    if (result.size === 50) break;
  }
  return [...result.values()];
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
function magnetHash(value) {
  if (typeof value !== "string" || !/^magnet:\?/i.test(value)) return;
  return /(?:[?&])xt=urn:btih:([a-f0-9]{40}|[a-z2-7]{32})(?=[&"'<>]|\s|$)/i.exec(value)?.[1];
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
function rssMagnet(item) {
  const fields = /<enclosure\b[^>]*\burl="([^"]+)"/i.exec(item)?.[1] ?? /href="(magnet:\?[^"]+)"/i.exec(rssField(item, "description") ?? "")?.[1];
  return magnetHash(text(fields));
}
function tokyoFeed(filter, category) {
  return torrentSource(async (host, query) => {
    const url = "https://www.tokyotosho.info/rss.php?filter=" + filter;
    const feed = await readFeed(host, url, "application/rss+xml");
    const words = query.toLowerCase().split(/\s+/);
    return torrentRows(rssItems(feed).flatMap((item) => {
      if (text(rssField(item, "category")) !== category) return [];
      const name = text(rssField(item, "title"));
      return words.every((word) => name.toLowerCase().includes(word)) ? [{ name, hash: rssMagnet(item) }] : [];
    }));
  });
}

// extensions/tokyo-toshokan-torrents/src/source.js
var activate = tokyoFeed(1, "Anime");
export {
  activate
};
