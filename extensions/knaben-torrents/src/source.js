import { magnetHash, readFeed, text, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const url = "https://knaben.org/search/" + encodeURIComponent(query) + "/6000000/1/";
  const feed = await readFeed(host, url, "text/html");
  return torrentRows([...feed.matchAll(/<a\b[^>]*href="(magnet:\?[^"]+)"[^>]*>([^<]+)<\/a>/gi)].map((match) => ({
    name: text(match[2]), hash: magnetHash(text(match[1])),
  })));
});
