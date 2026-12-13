import { list, magnetHash, readJson, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const result = await readJson(host, "https://api.animes.garden/resources?pageSize=30&search=" + encodeURIComponent(query));
  return torrentRows(list(result?.resources).flatMap((item) => {
    if (!/^(动画|動畫|合集|全集|Complete)$/i.test(item?.type)) return [];
    return [{ name: item.title, hash: magnetHash(item.magnet) }];
  }));
});
