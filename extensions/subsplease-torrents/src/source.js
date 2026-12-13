import { list, magnetHash, readJson, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const found = await readJson(host, "https://subsplease.org/api/?f=search&tz=UTC&s=" + encodeURIComponent(query));
  if (found === null || typeof found !== "object") throw Error("Unexpected SubsPlease search response.");
  return torrentRows(Object.values(found).flatMap((release) => {
    if (!release?.show || !release.episode) return [];
    return list(release.downloads).map((item) => ({
      name: "[SubsPlease] " + release.show + " - " + release.episode + " (" + item?.res + "p)",
      hash: magnetHash(item?.magnet),
    }));
  }));
});
