// extensions/manga-recommendations/src/source.js
var API = "https://graphql.anilist.co/";
var QUERY = `query SimilarManga($id: Int!) {
  Media(id: $id, type: MANGA, isAdult: false) {
    id title { english romaji }
    recommendations(perPage: 25, sort: RATING_DESC) {
      nodes {
        rating
        mediaRecommendation { id type isAdult format startDate { year } title { english romaji } }
      }
    }
  }
}`;
function title(media) {
  for (const value of [media?.title?.english, media?.title?.romaji]) {
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, 300);
  }
  return "";
}
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "similar") throw Error("Unknown recommendations panel.");
      const id = context?.mangaId;
      if (id === void 0) return {
        title: "Similar manga",
        items: [],
        emptyMessage: "Open an AniList manga in Nova and select Similar manga."
      };
      if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw Error("Invalid AniList manga ID.");
      if (!host.fetch) throw Error("Manga Recommendations needs network permission.");
      const response = await host.fetch({
        url: API,
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query: QUERY, variables: { id } })
      });
      if (response.status === 429) throw Error("AniList is rate limiting recommendations. Try again shortly.");
      if (response.status !== 200) throw Error("AniList returned HTTP " + response.status + ".");
      if (typeof response.body !== "string" || response.body.length > 1048576)
        throw Error("AniList returned an invalid recommendations response.");
      let data;
      try {
        data = JSON.parse(response.body);
      } catch {
        throw Error("AniList returned an invalid recommendations response.");
      }
      if (!data?.data || data.errors?.length) throw Error("AniList could not load recommendations.");
      const manga = data.data.Media;
      if (manga === null) return {
        title: "Similar manga",
        items: [],
        emptyMessage: "No public recommendations are available for this manga."
      };
      const rows = manga?.recommendations?.nodes;
      if (manga?.id !== id || !Array.isArray(rows) || rows.length > 25)
        throw Error("AniList returned an invalid recommendations list.");
      const items = /* @__PURE__ */ new Map();
      for (const row of rows) {
        const media = row?.mediaRecommendation;
        if (media?.type !== "MANGA" || media.isAdult !== false || media.id === id || !Number.isInteger(media.id) || media.id < 1 || media.id > 2147483647 || items.has(media.id)) continue;
        if (!Number.isSafeInteger(row.rating) || row.rating <= 0) continue;
        const name2 = title(media);
        if (!name2) continue;
        const format = typeof media.format === "string" ? media.format.replaceAll("_", " ").slice(0, 40) : "";
        const year = Number.isInteger(media.startDate?.year) && media.startDate?.year > 0 ? media.startDate?.year : "";
        items.set(media.id, {
          id: "manga-" + media.id,
          title: name2,
          url: "https://anilist.co/manga/" + media.id,
          description: [format, year].filter(Boolean).join(" \xB7 "),
          badge: "+" + row.rating + " community score"
        });
      }
      const name = title(manga);
      return {
        title: (name ? "Similar to " + name : "Similar manga").slice(0, 120),
        description: "Recommendations from the AniList community, ordered by recommendation score.",
        items: [...items.values()],
        emptyMessage: "No positively rated manga recommendations are available for this title."
      };
    }
  };
}
export {
  activate
};
