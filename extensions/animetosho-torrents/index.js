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

// extensions/nyaa/src/community-torrents.js
function magnetHash(value) {
  if (typeof value !== "string" || !/^magnet:\?/i.test(value)) return;
  return /(?:[?&])xt=urn:btih:([a-f0-9]{40}|[a-z2-7]{32})(?=[&"'<>]|\s|$)/i.exec(value)?.[1];
}

// extensions/animetosho-torrents/src/source.js
function activate({ host }) {
  return {
    async searchTorrents(value) {
      const query = queryText(value);
      if (query.length < 2) return [];
      const json = await readFeed(
        host,
        "https://feed.animetosho.net/feed/json?only_tor=1&q=" + encodeURIComponent(query),
        "application/json"
      );
      const rows = JSON.parse(json);
      if (!Array.isArray(rows)) throw Error("Invalid Anime Tosho feed.");
      return torrentRows(
        rows.slice(0, 100).map((row) => ({
          name: row?.title || row?.torrent_name,
          hash: /^[a-f0-9]{40}$/i.test(row?.info_hash) ? row.info_hash : magnetHash(row?.magnet_uri),
          seeds: /^\d+$/.test(row?.seeders) ? Number(row.seeders) : null
        }))
      );
    }
  };
}
export {
  activate
};
