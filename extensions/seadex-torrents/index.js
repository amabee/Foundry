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

// extensions/seadex-torrents/src/source.js
function activate({ host }) {
  return {
    async searchTorrents(value) {
      const query = queryText(value);
      if (!query) return [];
      const id = /^(?:https:\/\/anilist\.co\/anime\/)?([1-9]\d{0,9})(?:\/[^?#]*)?$/.exec(
        query
      )?.[1];
      if (!id || Number(id) > 2147483647)
        throw Error(
          "Enter an AniList anime ID or paste its AniList anime URL."
        );
      const json = await readFeed(
        host,
        "https://seadex.moe/api/collections/entries/records?perPage=1&skipTotal=1&expand=trs&filter=alID%3D" + id,
        "application/json"
      );
      const entries = JSON.parse(json)?.items;
      if (!Array.isArray(entries) || entries.length > 1)
        throw Error("Invalid SeaDex response.");
      const entry = entries[0];
      if (!entry) return [];
      if (entry.alID !== Number(id))
        throw Error("SeaDex returned a different anime.");
      const rows = entry.expand?.trs;
      if (!Array.isArray(rows)) return [];
      return torrentRows(
        rows.slice(0, 100).filter((row) => row?.tracker === "Nyaa").map((row) => ({
          name: [
            row.releaseGroup ? "[" + row.releaseGroup + "]" : "",
            entry.title || "AniList " + id,
            row.isBest === true ? "(best release)" : ""
          ].filter(Boolean).join(" "),
          hash: row.infoHash,
          seeds: null
        }))
      );
    }
  };
}
export {
  activate
};
