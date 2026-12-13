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

// extensions/torrentio-torrents/src/source.js
var activate = torrentSource(async (host, query) => {
  const targets = await findTargets(host, query);
  const responses = await Promise.all(targets.map(async ({ kind, id }) => {
    const url = "https://torrentio.strem.fun/stream/" + kind + "/" + id + ".json";
    return list((await readJson(host, url))?.streams);
  }));
  return torrentRows(responses.flat().map((item) => ({
    name: typeof item?.title === "string" ? item.title.split("\n")[0] : "",
    hash: item?.infoHash
  })));
});
async function findTargets(host, query) {
  const id = query.toLowerCase();
  if (/^(?:tt\d{7,10}|kitsu:[1-9]\d{0,8})$/.test(id)) return [{ kind: "movie", id }];
  if (/^(?:tt\d{7,10}:\d{1,3}|kitsu:[1-9]\d{0,8}):[1-9]\d{0,3}$/.test(id))
    return [{ kind: "series", id }];
  const key = query.toLowerCase();
  const matches = await Promise.all(["series", "movie"].map(async (kind) => {
    const url = "https://v3-cinemeta.strem.io/catalog/" + kind + "/top/search=" + encodeURIComponent(query) + ".json";
    const choices = list((await readJson(host, url))?.metas).filter(
      (item) => /^tt\d{7,10}$/.test(item?.id) && typeof item?.name === "string" && item.name.toLowerCase().includes(key)
    );
    const match = choices.find((item) => item.name.toLowerCase() === key) ?? choices[0];
    if (!match) return null;
    return { kind, id: kind === "series" ? match.id + ":1:1" : match.id };
  }));
  return matches.filter(Boolean);
}
export {
  activate
};
