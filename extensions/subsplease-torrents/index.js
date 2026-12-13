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
async function readJson(host, url) {
  return JSON.parse(await readFeed(host, url, "application/json"));
}
async function readFeed(host, url, accept, maxLength = 512 * 1024) {
  const response = await host.fetch({ url, headers: { Accept: accept } });
  if (response.status !== 200)
    throw Error("The torrent source returned HTTP " + response.status + ".");
  if (typeof response.body !== "string" || response.body.length > maxLength)
    throw Error("Invalid torrent search response.");
  return response.body;
}
function list(value) {
  if (!Array.isArray(value)) throw Error("Unexpected torrent search response.");
  return value;
}
function magnetHash(value) {
  if (typeof value !== "string" || !/^magnet:\?/i.test(value)) return;
  return /(?:[?&])xt=urn:btih:([a-f0-9]{40}|[a-z2-7]{32})(?=[&"'<>]|\s|$)/i.exec(value)?.[1];
}

// extensions/subsplease-torrents/src/source.js
var activate = torrentSource(async (host, query) => {
  const found = await readJson(host, "https://subsplease.org/api/?f=search&tz=UTC&s=" + encodeURIComponent(query));
  if (found === null || typeof found !== "object") throw Error("Unexpected SubsPlease search response.");
  return torrentRows(Object.values(found).flatMap((release) => {
    if (!release?.show || !release.episode) return [];
    return list(release.downloads).map((item) => ({
      name: "[SubsPlease] " + release.show + " - " + release.episode + " (" + item?.res + "p)",
      hash: magnetHash(item?.magnet)
    }));
  }));
});
export {
  activate
};
