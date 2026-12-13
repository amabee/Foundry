import { list, magnetHash, readJson, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const root = "https://anibt.net/api/";
  const matches = await readJson(host, root + "bgm/search?limit=4&q=" + encodeURIComponent(query));
  if (!matches?.ok) throw Error("AniBT returned a search error.");
  const ids = list(matches.data).map((row) => row?.bgmId).filter((id) => Number.isSafeInteger(id) && id > 0);
  const releases = await Promise.all([...new Set(ids)].slice(0, 2).map(async (id) => {
    const result = await readJson(host, root + "anime/groups?bgmId=" + id);
    if (!result?.ok) throw Error("AniBT returned a release lookup error.");
    return list(result.data?.groups).flatMap((group) => list(group?.items));
  }));
  return torrentRows(releases.flat().map((item) => ({ name: item?.title, hash: magnetHash(item?.magnet) })));
});
