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

// extensions/dkb-torrents/src/source.js
var activate = torrentSource(async (host, query) => {
  const feed = await readFeed(host, "https://dkb.lowpolyfire.com/index/releases?query=" + encodeURIComponent(query), "text/html");
  return torrentRows(feed.split('<div class="release_container">').slice(1).map((card) => {
    const href = text(/href="(magnet:\?[^"]+)"/i.exec(card)?.[1]);
    const title = /<div class="title">\s*<a[^>]*>([^<]*)<\/a>/i.exec(card)?.[1];
    const episode = text(/<div class="episode">([^<]*)<\/div>/i.exec(card)?.[1]);
    const encodedName = /[?&]dn=([^&]+)/i.exec(href)?.[1];
    let name = [text(title), episode].filter(Boolean).join(" ");
    if (encodedName) {
      try {
        name = decodeURIComponent(encodedName.replace(/\+/g, " "));
      } catch {
      }
    }
    const seeds = /class="seeders">\s*<span[^>]*>S:<\/span>\s*<span class="value">\s*(\d+)/i.exec(card)?.[1];
    return { name, hash: magnetHash(href), seeds: seeds === void 0 ? null : Number(seeds) };
  }));
});
export {
  activate
};
