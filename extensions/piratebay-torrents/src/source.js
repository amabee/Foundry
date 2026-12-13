import { list, readJson, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const result = await readJson(host, "https://apibay.org/q.php?q=" + encodeURIComponent(query));
  return torrentRows(list(result).flatMap((item) => {
    if (item?.id === "0" || !/^2\d{2}$/.test(item?.category)) return [];
    return [{ name: item.name, hash: item.info_hash, seeds: /^\d+$/.test(item.seeders) ? Number(item.seeders) : null }];
  }));
});
