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

// extensions/anirena-torrents/src/source.js
var activate = torrentSource(async (host, query) => {
  const root = "https://www.anirena.com";
  const feed = await readFeed(host, root + "/?q=" + encodeURIComponent(query), "text/html", 1024 * 1024);
  const matches = /* @__PURE__ */ new Map();
  for (const match of feed.matchAll(/<a\b[^>]*href="\/torrent\/([a-f0-9-]{36})"[^>]*>([^<]+)<\/a>/gi)) {
    const name = text(match[2]);
    if (!name || matches.has(match[1])) continue;
    matches.set(match[1], name);
    if (matches.size === 5) break;
  }
  const details = await Promise.all([...matches].map(async ([id, name]) => {
    const page = await readFeed(host, root + "/torrent/" + id, "text/html");
    if (!/>\s*Private\s*<\/div>\s*<div class="td-ov-meta-val">\s*<span[^>]*>\s*No\s*<\/span>/i.test(page)) return {};
    const hash = /<code class="td-ov-stat-hash"[^>]*>\s*([a-f0-9]{40})\s*<\/code>/i.exec(page)?.[1];
    return { name, hash };
  }));
  return torrentRows(details);
});
export {
  activate
};
