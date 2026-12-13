import { magnetHash, readFeed, text, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const feed = await readFeed(host, "https://dkb.lowpolyfire.com/index/releases?query=" + encodeURIComponent(query), "text/html");
  return torrentRows(feed.split('<div class="release_container">').slice(1).map((card) => {
    const href = text(/href="(magnet:\?[^"]+)"/i.exec(card)?.[1]);
    const title = /<div class="title">\s*<a[^>]*>([^<]*)<\/a>/i.exec(card)?.[1];
    const episode = text(/<div class="episode">([^<]*)<\/div>/i.exec(card)?.[1]);
    const encodedName = /[?&]dn=([^&]+)/i.exec(href)?.[1];
    let name = [text(title), episode].filter(Boolean).join(" ");
    if (encodedName) {
      try { name = decodeURIComponent(encodedName.replace(/\+/g, " ")); } catch {}
    }
    const seeds = /class="seeders">\s*<span[^>]*>S:<\/span>\s*<span class="value">\s*(\d+)/i.exec(card)?.[1];
    return { name, hash: magnetHash(href), seeds: seeds === undefined ? null : Number(seeds) };
  }));
});
