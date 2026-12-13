import { list, readJson, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const url = "https://api.tsukihime.org/v1/search/torrents?limit=30&offset=0&q=" + encodeURIComponent(query);
  const result = await readJson(host, url);
  if (result?.error) throw Error("Tsukihime returned a search error.");
  return torrentRows(list(result?.results).flatMap((item) => {
    if (item?.is_adult !== 0 && item?.is_adult !== false) return [];
    return [{ name: item.name, hash: item.btih }];
  }));
});
