// extensions/nyaa/src/torrent-feed.js
function queryText(value) {
  if (typeof value !== "string" || value.length > 200)
    throw Error("Invalid torrent query.");
  return value.trim();
}
async function readFeed(host, url, accept) {
  const response = await host.fetch({ url, headers: { Accept: accept } });
  if (response.status !== 200)
    throw Error("The torrent source returned HTTP " + response.status + ".");
  if (typeof response.body !== "string" || response.body.length > 512 * 1024)
    throw Error("Invalid torrent feed.");
  return response.body;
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

// extensions/nyaa/src/rss.js
function field(item, tag) {
  return new RegExp("<" + tag + ">([^<]*)</" + tag + ">", "i").exec(item)?.[1] ?? "";
}
function decode(value) {
  return value.replace(
    /&(amp|lt|gt|quot|apos|#\d{1,7}|#x[\da-f]{1,6});/gi,
    (match, entity) => {
      const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
      if (entity[0] !== "#") return named[entity.toLowerCase()] ?? match;
      const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return code > 0 && code <= 1114111 && !(code >= 55296 && code <= 57343) ? String.fromCodePoint(code) : "\uFFFD";
    }
  );
}
function activateRss(host, origin, category) {
  return {
    async searchTorrents(value) {
      const query = queryText(value);
      if (query.length < 2) return [];
      const xml = await readFeed(
        host,
        origin + "/?page=rss&c=" + category + "&q=" + encodeURIComponent(query),
        "application/rss+xml, text/xml"
      );
      if (!/<rss\b/i.test(xml) || /<!DOCTYPE|<!ENTITY/i.test(xml))
        throw Error("Invalid RSS torrent feed.");
      const rows = [];
      for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
        const seeds = field(item, "nyaa:seeders").trim();
        rows.push({
          name: decode(field(item, "title")),
          hash: field(item, "nyaa:infoHash").trim(),
          seeds: /^\d+$/.test(seeds) ? Number(seeds) : null
        });
        if (rows.length === 100) break;
      }
      return torrentRows(rows);
    }
  };
}

// extensions/nyaa-sukebei/src/source.js
function activate({ host }) {
  return activateRss(host, "https://sukebei.nyaa.si", "0_0");
}
export {
  activate
};
