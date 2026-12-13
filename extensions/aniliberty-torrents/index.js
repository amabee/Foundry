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

// extensions/aniliberty-torrents/src/source.js
var activate = torrentSource(async (host, query) => {
  const root = "https://aniliberty.top/api/v1/";
  const matches = list(await readJson(host, root + "app/search/releases?include=id&query=" + encodeURIComponent(query)));
  const ids = matches.map((row) => row?.id).filter((id) => Number.isSafeInteger(id) && id > 0);
  const releases = await Promise.all([...new Set(ids)].slice(0, 3).map(async (id) => {
    return list(await readJson(host, root + "anime/torrents/release/" + id + "?include=hash,label,seeders"));
  }));
  return torrentRows(releases.flat().map((item) => ({ name: item?.label, hash: item?.hash, seeds: item?.seeders })));
});
export {
  activate
};
