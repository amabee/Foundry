import { list, readJson, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const root = "https://aniliberty.top/api/v1/";
  const matches = list(await readJson(host, root + "app/search/releases?include=id&query=" + encodeURIComponent(query)));
  const ids = matches.map((row) => row?.id).filter((id) => Number.isSafeInteger(id) && id > 0);
  const releases = await Promise.all([...new Set(ids)].slice(0, 3).map(async (id) => {
    return list(await readJson(host, root + "anime/torrents/release/" + id + "?include=hash,label,seeders"));
  }));
  return torrentRows(releases.flat().map((item) => ({ name: item?.label, hash: item?.hash, seeds: item?.seeders })));
});
