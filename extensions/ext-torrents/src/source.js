import { list, readJson, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const url = "https://extto.org/get-posts/order:-a:category:Anime:keywords:" + encodeURIComponent(query) + "/?format=json";
  const result = await readJson(host, url);
  return torrentRows(list(result?.results).flatMap((item) => {
    if (item?.c !== "Anime") return [];
    return [{ name: item.n, hash: item.h, seeds: item.se }];
  }));
});
