import { list, readJson, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const title = query.replace(/["\\\x00-\x1f]/g, " ").trim();
  if (title.length < 2) return [];
  const search = 'mediatype:movies AND format:"Archive BitTorrent" AND title:"' + title + '"';
  const result = await readJson(host, "https://archive.org/advancedsearch.php?rows=30&output=json&fl%5B%5D=identifier&fl%5B%5D=title&q=" + encodeURIComponent(search));
  const matches = new Map();
  for (const item of list(result?.response?.docs).slice(0, 30)) {
    const id = item?.identifier;
    const name = typeof item?.title === "string" ? item.title.trim().slice(0, 300) : "";
    if (!name || !/^[a-z0-9][a-z0-9._-]{0,99}$/i.test(id) || id.includes("..")) continue;
    matches.set(id, { name, link: "https://archive.org/download/" + id + "/" + id + "_archive.torrent", seeds: null });
  }
  return [...matches.values()];
});
