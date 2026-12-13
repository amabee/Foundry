import { readFeed, rssField, rssItems, rssMagnet, text, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const url = "https://share.acgnx.se/rss.xml?keyword=" + encodeURIComponent(query);
  const feed = await readFeed(host, url, "application/rss+xml");
  return torrentRows(rssItems(feed).flatMap((item) => {
    if (!/^(動畫|动画|Anime)$/i.test(text(rssField(item, "category")))) return [];
    return [{ name: text(rssField(item, "title")), hash: rssMagnet(item) }];
  }));
});
