// extensions/manga-reading-links/src/source.js
var query = "query ReadingLinks($id: Int!) { Media(id: $id, type: MANGA) { id externalLinks { site url type language isDisabled } } }";
var platforms = /* @__PURE__ */ new Map([
  ["MANGA Plus", ["mangaplus.shueisha.co.jp"]],
  ["MANGA MILLION", ["mangamillion.shueisha.co.jp"]],
  ["VIZ", ["viz.com"]],
  ["Shonen Jump", ["shonenjump.com"]],
  ["Shonen Jump Plus", ["shonenjumpplus.com"]],
  ["K MANGA", ["kmanga.kodansha.com"]],
  ["Manga UP!", ["manga-up.com", "global.manga-up.com"]],
  ["MangaPlaza", ["mangaplaza.com"]],
  ["Comikey", ["comikey.com", "br.comikey.com"]],
  ["Alpha Manga", ["alpha-manga.com"]],
  ["WEBTOON", ["webtoons.com"]],
  ["Tapas", ["tapas.io"]],
  ["Tappytoon", ["tappytoon.com"]],
  ["Manta", ["manta.net"]],
  ["Lezhin", ["lezhin.com", "lezhinus.com", "lezhin.jp", "lezhin.es"]],
  ["KakaoPage", ["page.kakao.com"]],
  ["Naver Webtoon", ["comic.naver.com"]],
  ["Naver Series", ["series.naver.com"]],
  ["Bilibili", ["manga.bilibili.com"]],
  ["ONO", ["ono.live"]]
]);
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "reading") throw Error("Unknown Manga Reading Links panel.");
      const title = "Manga Reading Links";
      const id = context?.mangaId;
      if (id === void 0) return {
        title,
        items: [],
        emptyMessage: "Open an AniList-linked manga and choose Reading links under Manga tools."
      };
      if (!Number.isInteger(id) || id < 1 || id > 2147483647)
        throw Error("Invalid AniList manga ID.");
      const response = await host.fetch({
        url: "https://graphql.anilist.co/",
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables: { id } })
      });
      if (response.status === 429) throw Error("AniList is rate limiting requests. Try again shortly.");
      if (response.status === 404) return { title, items: [], emptyMessage: "AniList could not find this manga." };
      if (response.status !== 200) throw Error("AniList returned HTTP " + response.status + ".");
      if (typeof response.body !== "string" || response.body.length > 128 * 1024)
        throw Error("AniList returned an invalid reading links response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      if (payload?.errors?.length || media?.id !== id || !Array.isArray(media.externalLinks))
        throw Error("AniList could not load the reading links.");
      const links = /* @__PURE__ */ new Map();
      for (const entry of media.externalLinks) {
        if (entry?.type !== "STREAMING" || entry.isDisabled || typeof entry.url !== "string" || entry.url.length > 2048)
          continue;
        const match = /^https:\/\/([a-z0-9.-]+)(\/[^\s\\\x00-\x1f\x7f]+)$/i.exec(entry.url);
        if (!match) continue;
        const hostname = match[1].toLowerCase();
        if (!platforms.get(entry.site)?.some((domain) => hostname === domain || hostname === "www." + domain))
          continue;
        const url = "https://" + hostname + match[2];
        const existing = links.get(url);
        const link = existing ?? { title: entry.site, url, languages: /* @__PURE__ */ new Set() };
        if (typeof entry.language === "string" && entry.language.trim()) link.languages.add(entry.language.trim());
        links.set(url, link);
      }
      return {
        title,
        description: "Reading platforms listed by AniList. Access and languages vary by region.",
        items: [...links.values()].slice(0, 30).map(({ title: title2, url, languages }, index) => ({
          id: "reading-" + (index + 1),
          title: title2,
          url,
          description: [...languages].join(", ").slice(0, 300)
        })),
        emptyMessage: "AniList has no links for this title on supported reading platforms."
      };
    }
  };
}
export {
  activate
};
