import { queryText, readFeed, torrentRows } from "./torrent-feed.js";

function field(item, tag) {
  return (
    new RegExp("<" + tag + ">([^<]*)</" + tag + ">", "i").exec(item)?.[1] ?? ""
  );
}

function decode(value) {
  return value.replace(
    /&(amp|lt|gt|quot|apos|#\d{1,7}|#x[\da-f]{1,6});/gi,
    (match, entity) => {
      const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
      if (entity[0] !== "#") return named[entity.toLowerCase()] ?? match;
      const code =
        entity[1].toLowerCase() === "x"
          ? parseInt(entity.slice(2), 16)
          : Number(entity.slice(1));
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code)
        : "�";
    },
  );
}

export function activateRss(host, origin, category) {
  return {
    async searchTorrents(value) {
      const query = queryText(value);
      if (query.length < 2) return [];
      const xml = await readFeed(
        host,
        origin + "/?page=rss&c=" + category + "&q=" + encodeURIComponent(query),
        "application/rss+xml, text/xml",
      );
      if (!/<rss\b/i.test(xml) || /<!DOCTYPE|<!ENTITY/i.test(xml))
        throw Error("Invalid RSS torrent feed.");
      const rows = [];
      for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
        const seeds = field(item, "nyaa:seeders").trim();
        rows.push({
          name: decode(field(item, "title")),
          hash: field(item, "nyaa:infoHash").trim(),
          seeds: /^\d+$/.test(seeds) ? Number(seeds) : null,
        });
        if (rows.length === 100) break;
      }
      return torrentRows(rows);
    },
  };
}
