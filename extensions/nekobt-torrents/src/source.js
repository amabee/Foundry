import { list, magnetHash, readJson, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const url = "https://nekobt.to/api/v1/torrents/search?sort_by=best&limit=5&query=" + encodeURIComponent(query);
  const result = await readJson(host, url);
  if (result?.error) throw Error("nekoBT returned a search error.");
  return torrentRows(list(result?.data?.results).map((item) => ({
    name: item?.title, hash: magnetHash(item?.magnet), seeds: item?.seeders,
  })));
});
