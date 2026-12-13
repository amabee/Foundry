import {
  queryText,
  readFeed,
  torrentRows,
} from "../../nyaa/src/torrent-feed.js";
import { magnetHash } from "../../nyaa/src/community-torrents.js";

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
          hash: /^[a-f0-9]{40}$/i.test(row?.info_hash) ? row.info_hash : magnetHash(row?.magnet_uri),
          seeds: /^\d+$/.test(row?.seeders) ? Number(row.seeders) : null,
        })),
      );
    },
  };
}
