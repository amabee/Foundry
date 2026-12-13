import { readFeed, text, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const root = "https://www.anirena.com";
  const feed = await readFeed(host, root + "/?q=" + encodeURIComponent(query), "text/html", 1024 * 1024);
  const matches = new Map();
  for (const match of feed.matchAll(/<a\b[^>]*href="\/torrent\/([a-f0-9-]{36})"[^>]*>([^<]+)<\/a>/gi)) {
    const name = text(match[2]);
    if (!name || matches.has(match[1])) continue;
    matches.set(match[1], name);
    if (matches.size === 5) break;
  }
  const details = await Promise.all([...matches].map(async ([id, name]) => {
    const page = await readFeed(host, root + "/torrent/" + id, "text/html");
    if (!/>\s*Private\s*<\/div>\s*<div class="td-ov-meta-val">\s*<span[^>]*>\s*No\s*<\/span>/i.test(page)) return {};
    const hash = /<code class="td-ov-stat-hash"[^>]*>\s*([a-f0-9]{40})\s*<\/code>/i.exec(page)?.[1];
    return { name, hash };
  }));
  return torrentRows(details);
});
