// extensions/manga-database-links/src/source.js
var query = `query MangaDatabaseLinks($id: Int!) {
  Media(id: $id, type: MANGA) {
    id idMal
    externalLinks { site type isDisabled url }
  }
}`;
var title = "Database links";
var validId = (id) => Number.isInteger(id) && id > 0 && id <= 2147483647;
var publishers = /* @__PURE__ */ new Map([
  ["one-piece.com", { name: "ONE PIECE.com", site: "Official Site", path: /^\/$/ }],
  ["shogakukan.co.jp", { name: "Shogakukan", site: "Official Site", path: /^\/books\/(?:volume\/)?[1-9]\d*\/?$/ }],
  ["kana.fr", { name: "Kana", site: "Official Site", path: /^\/series\/[a-z0-9-]+\/?$/ }],
  ["yenpress.com", { name: "Yen Press", site: "Yen Press", path: /^\/series\/[a-z0-9-]+\/?$/ }]
]);
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "databases") throw Error("Unknown Manga Database Links panel.");
      const id = context?.mangaId;
      if (id === void 0)
        return { title, items: [], emptyMessage: "Open an AniList manga to use this tool." };
      if (!validId(id)) throw Error("Invalid AniList manga ID.");
      const response = await host.fetch({
        url: "https://graphql.anilist.co/",
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables: { id } })
      });
      if (response.status === 404)
        return { title, items: [], emptyMessage: "AniList could not find this manga." };
      if (response.status === 429) throw Error("AniList is rate limiting requests. Try again shortly.");
      if (response.status !== 200) throw Error("AniList returned HTTP " + response.status + ".");
      if (typeof response.body !== "string" || response.body.length > 128 * 1024)
        throw Error("AniList returned an invalid database links response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      if (payload?.errors?.length || media?.id !== id || !Array.isArray(media.externalLinks))
        throw Error("AniList could not load the database links.");
      const items = [{ id: "anilist", title: "AniList", url: "https://anilist.co/manga/" + id }];
      if (validId(media.idMal)) {
        items.push({ id: "mal", title: "MyAnimeList", url: "https://myanimelist.net/manga/" + media.idMal });
      }
      const seen = /* @__PURE__ */ new Set();
      for (const entry of media.externalLinks) {
        if (entry?.type !== "INFO" || entry.isDisabled !== false || typeof entry.url !== "string" || entry.url.length > 512)
          continue;
        const match = /^https:\/\/(?:www\.)?([a-z0-9.-]+)(\/[a-zA-Z0-9/-]*)$/.exec(entry.url);
        if (!match) continue;
        const [, domain, path] = match;
        const catalogue = publishers.get(domain);
        if (!catalogue || entry.site !== catalogue.site || !catalogue.path.test(path))
          continue;
        const key = domain + path.replace(/\/$/, "");
        if (seen.has(key)) continue;
        seen.add(key);
        items.push({ id: "publisher-" + seen.size, title: catalogue.name, url: entry.url, badge: "Official site" });
        if (seen.size === 20) break;
      }
      return { title, items };
    }
  };
}
export {
  activate
};
