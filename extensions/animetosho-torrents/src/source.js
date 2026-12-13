import {
  queryText,
  readFeed,
  torrentRows,
} from "../../nyaa/src/torrent-feed.js";

export function activate({ host }) {
  return {
    async searchTorrents(value) {
      const query = queryText(value);
      if (query.length < 2) return [];
      const json = await readFeed(
        host,
        "https://feed.animetosho.net/feed/json?only_tor=1&q=" +
          encodeURIComponent(query),
        "application/json",
      );
      const rows = JSON.parse(json);
      if (!Array.isArray(rows)) throw Error("Invalid Anime Tosho feed.");
      return torrentRows(
        rows.slice(0, 100).map((row) => ({
          name: row?.title || row?.torrent_name,
          hash: row?.info_hash,
          seeds: row?.seeders,
        })),
      );
    },
  };
}
