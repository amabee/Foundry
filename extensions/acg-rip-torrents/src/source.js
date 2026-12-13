import { readFeed, rssField, rssItems, text, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const feed = await readFeed(host, "https://acg.rip/1.xml?term=" + encodeURIComponent(query), "application/rss+xml");
  const results = new Map();
  for (const entry of rssItems(feed)) {
    const name = text(rssField(entry, "title")).slice(0, 300);
    const link = /<enclosure\b[^>]*\burl="(https:\/\/acg\.rip\/t\/[1-9]\d{0,9}\.torrent)"/i.exec(entry)?.[1];
    if (name && link) results.set(link, { name, link, seeds: null });
    if (results.size === 50) break;
  }
  return [...results.values()];
});
