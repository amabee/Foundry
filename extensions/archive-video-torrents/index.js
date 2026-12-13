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

// extensions/archive-video-torrents/src/source.js
var activate = torrentSource(async (host, query) => {
  const title = query.replace(/["\\\x00-\x1f]/g, " ").trim();
  if (title.length < 2) return [];
  const search = 'mediatype:movies AND format:"Archive BitTorrent" AND title:"' + title + '"';
  const result = await readJson(host, "https://archive.org/advancedsearch.php?rows=30&output=json&fl%5B%5D=identifier&fl%5B%5D=title&q=" + encodeURIComponent(search));
  const matches = /* @__PURE__ */ new Map();
  for (const item of list(result?.response?.docs).slice(0, 30)) {
    const id = item?.identifier;
    const name = typeof item?.title === "string" ? item.title.trim().slice(0, 300) : "";
    if (!name || !/^[a-z0-9][a-z0-9._-]{0,99}$/i.test(id) || id.includes("..")) continue;
    matches.set(id, { name, link: "https://archive.org/download/" + id + "/" + id + "_archive.torrent", seeds: null });
  }
  return [...matches.values()];
});
export {
  activate
};
