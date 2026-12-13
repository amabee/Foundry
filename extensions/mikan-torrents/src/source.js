import { readFeed, rssField, rssItems, text, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const url = "https://mikanani.kas.pub/RSS/Search?searchstr=" + encodeURIComponent(query);
  const feed = await readFeed(host, url, "application/rss+xml");
  return torrentRows(rssItems(feed).map((item) => ({
    name: text(rssField(item, "title")),
    hash: /<enclosure\b[^>]*\burl="https:\/\/mikanani\.kas\.pub\/Download\/\d{8}\/([a-f0-9]{40})\.torrent"/i.exec(item)?.[1],
  })));
});
