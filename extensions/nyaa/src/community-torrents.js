import { queryText, torrentRows } from "./torrent-feed.js";

export function torrentSource(search) {
  return ({ host }) => ({
    async searchTorrents(input) {
      const query = queryText(input);
      return query.length < 2 ? [] : await search(host, query);
    },
  });
}

export async function readJson(host, url) {
  return JSON.parse(await readFeed(host, url, "application/json"));
}

export async function readFeed(host, url, accept, maxLength = 512 * 1024) {
  const response = await host.fetch({ url, headers: { Accept: accept } });
  if (response.status !== 200)
    throw Error("The torrent source returned HTTP " + response.status + ".");
  if (typeof response.body !== "string" || response.body.length > maxLength)
    throw Error("Invalid torrent search response.");
  return response.body;
}

export function list(value) {
  if (!Array.isArray(value)) throw Error("Unexpected torrent search response.");
  return value;
}

export function magnetHash(value) {
  if (typeof value !== "string" || !/^magnet:\?/i.test(value)) return;
  return /(?:[?&])xt=urn:btih:([a-f0-9]{40}|[a-z2-7]{32})(?=[&"'<>]|\s|$)/i.exec(value)?.[1];
}

export function text(value) {
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return (value ?? "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(
    /&(#x[\da-f]+|#\d+|[a-z]+);/gi,
    (match, key) => {
      if (!key.startsWith("#")) return Object.hasOwn(entities, key) ? entities[key] : match;
      const point = /^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point)
        : match;
    },
  ).trim();
}

export function rssField(item, name) {
  return new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + name + ">", "i").exec(item)?.[1];
}

export function rssItems(feed) {
  if (!feed.trim()) return [];
  if (!/<rss\b/i.test(feed)) throw Error("Unexpected torrent RSS response.");
  return [...feed.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map((match) => match[1]);
}

export function rssMagnet(item) {
  const fields = /<enclosure\b[^>]*\burl="([^"]+)"/i.exec(item)?.[1]
    ?? /href="(magnet:\?[^"]+)"/i.exec(rssField(item, "description") ?? "")?.[1];
  return magnetHash(text(fields));
}

export function tokyoFeed(filter, category) {
  return torrentSource(async (host, query) => {
    const url = "https://www.tokyotosho.info/rss.php?filter=" + filter;
    const feed = await readFeed(host, url, "application/rss+xml");
    const words = query.toLowerCase().split(/\s+/);
    return torrentRows(rssItems(feed).flatMap((item) => {
      if (text(rssField(item, "category")) !== category) return [];
      const name = text(rssField(item, "title"));
      return words.every((word) => name.toLowerCase().includes(word))
        ? [{ name, hash: rssMagnet(item) }]
        : [];
    }));
  });
}

export { torrentRows };
