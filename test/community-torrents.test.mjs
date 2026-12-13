import assert from "node:assert/strict";
import { test } from "node:test";
import { activate as activateExt } from "../extensions/ext-torrents/index.js";
import { activate as activateMikan } from "../extensions/mikan-torrents/index.js";
import { activate as activateTokyo } from "../extensions/tokyo-toshokan-raws/index.js";
import { activate as activateTorrentio } from "../extensions/torrentio-torrents/index.js";

const hash = "a".repeat(40);
const magnet = "magnet:?xt=urn:btih:" + hash.toUpperCase();
const rss = (body) => "<rss><channel>" + body + "</channel></rss>";

test("EXT Torrents returns canonical magnets from the Anime category only", async () => {
  const source = activateExt({ host: { async fetch({ url }) {
    assert.equal(url, "https://extto.org/get-posts/order:-a:category:Anime:keywords:A%20%26%20B/?format=json");
    return { status: 200, body: JSON.stringify({ results: [
      { n: "A & B", c: "Anime", h: hash, se: 10 },
      { n: "Other category", c: "XXX", h: "b".repeat(40), se: 99 },
      { n: "Missing hash", c: "Anime", h: "invalid", se: 5 },
      { n: "Duplicate", c: "Anime", h: hash, se: 2 },
    ] }) };
  } } });
  assert.deepEqual(await source.searchTorrents("A & B"), [{ name: "A & B", link: magnet, seeds: 10 }]);
});

test("Mikan accepts hash-named enclosures from its own host", async () => {
  const source = activateMikan({ host: { async fetch({ url }) {
    assert.equal(url, "https://mikanani.kas.pub/RSS/Search?searchstr=A%20%26%20B");
    return { status: 200, body: rss(
      '<item><title>A &amp; B</title><enclosure url="https://mikanani.kas.pub/Download/20261213/' + hash + '.torrent"/></item>' +
      '<item><title>External</title><enclosure url="https://unrelated.example/Download/20261213/' + "b".repeat(40) + '.torrent"/></item>',
    ) };
  } } });
  assert.deepEqual(await source.searchTorrents("A & B"), [{ name: "A & B", link: magnet, seeds: null }]);
});

test("Tokyo Toshokan Raws filters its RSS by category and title", async () => {
  const source = activateTokyo({ host: { async fetch({ url }) {
    assert.equal(url, "https://www.tokyotosho.info/rss.php?filter=7");
    const item = (category, title) => "<item><category>" + category + "</category><title>" + title +
      '</title><description><![CDATA[<a href="' + magnet + '&tr=udp://example.org">Magnet</a>]]></description></item>';
    return { status: 200, body: rss(item("Anime", "Match Title") + item("Raws", "Another Title") + item("Raws", "Title matches Match")) };
  } } });
  assert.deepEqual(await source.searchTorrents("match title"), [{ name: "Title matches Match", link: magnet, seeds: null }]);
});

test("Torrentio accepts episode IDs and uses exact title matches for first episodes", async () => {
  const requests = [];
  const source = activateTorrentio({ host: { async fetch({ url }) {
    requests.push(url);
    if (url.includes("/catalog/")) return { status: 200, body: JSON.stringify({ metas: url.includes("/series/") ? [
      { id: "tt1111111", name: "Hero Returns" },
      { id: "tt2222222", name: "Hero" },
    ] : [] }) };
    return { status: 200, body: JSON.stringify({ streams: [{ title: "Hero release\nDetails", infoHash: hash }] }) };
  } } });
  const expected = [{ name: "Hero release", link: magnet, seeds: null }];
  assert.deepEqual(await source.searchTorrents("Hero"), expected);
  assert.equal(requests.length, 3);
  assert.equal(requests.at(-1), "https://torrentio.strem.fun/stream/series/tt2222222:1:1.json");
  assert.deepEqual(await source.searchTorrents("kitsu:1555:2"), expected);
  assert.equal(requests.at(-1), "https://torrentio.strem.fun/stream/series/kitsu:1555:2.json");
});
