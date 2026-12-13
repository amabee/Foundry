import {
  queryText,
  readFeed,
  torrentRows,
} from "../../nyaa/src/torrent-feed.js";

export function activate({ host }) {
  return {
    async searchTorrents(value) {
      const query = queryText(value);
      if (!query) return [];
      const id =
        /^(?:https:\/\/anilist\.co\/anime\/)?([1-9]\d{0,9})(?:\/[^?#]*)?$/.exec(
          query,
        )?.[1];
      if (!id || Number(id) > 2147483647)
        throw Error(
          "Enter an AniList anime ID or paste its AniList anime URL.",
        );
      const json = await readFeed(
        host,
        "https://seadex.moe/api/collections/entries/records?perPage=1&skipTotal=1&expand=trs&filter=alID%3D" +
          id,
        "application/json",
      );
      const entries = JSON.parse(json)?.items;
      if (!Array.isArray(entries) || entries.length > 1)
        throw Error("Invalid SeaDex response.");
      const entry = entries[0];
      if (!entry) return [];
      if (entry.alID !== Number(id))
        throw Error("SeaDex returned a different anime.");
      const rows = entry.expand?.trs;
      if (!Array.isArray(rows)) return [];
      return torrentRows(
        rows
          .slice(0, 100)
          .filter((row) => row?.tracker === "Nyaa")
          .map((row) => ({
            name: [
              row.releaseGroup ? "[" + row.releaseGroup + "]" : "",
              entry.title || "AniList " + id,
              row.isBest === true ? "(best release)" : "",
            ]
              .filter(Boolean)
              .join(" "),
            hash: row.infoHash,
            seeds: null,
          })),
      );
    },
  };
}
