// extensions/anime-rankings/src/source.js
var query = `query AnimeRankings($id: Int!) {
  Media(id: $id, type: ANIME) {
    id
    rankings { id rank type format year season allTime }
  }
}`;
var formats = {
  TV: "TV anime",
  TV_SHORT: "TV short",
  MOVIE: "Film",
  SPECIAL: "Special",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "Music video"
};
var seasons = { WINTER: "Winter", SPRING: "Spring", SUMMER: "Summer", FALL: "Fall" };
var types = { RATED: "Highest rated", POPULAR: "Most popular" };
var title = "Anime rankings";
var emptyMessage = "AniList has no rankings for this anime.";
var positive = (n) => Number.isSafeInteger(n) && n > 0;
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "rankings") throw Error("Unknown Anime Rankings panel.");
      const id = context?.animeId;
      if (id === void 0)
        return { title, items: [], emptyMessage: "Open an AniList anime to use this tool." };
      if (!Number.isInteger(id) || id < 1 || id > 2147483647)
        throw Error("Invalid AniList anime ID.");
      const response = await host.fetch({
        url: "https://graphql.anilist.co/",
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables: { id } })
      });
      if (response.status === 404)
        return { title, items: [], emptyMessage: "AniList could not find this anime." };
      if (response.status === 429) throw Error("AniList is rate limiting requests. Try again shortly.");
      if (response.status !== 200) throw Error("AniList returned HTTP " + response.status + ".");
      if (typeof response.body !== "string" || response.body.length > 128 * 1024)
        throw Error("AniList returned an invalid ranking response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      if (payload?.errors?.length || media?.id !== id || !Array.isArray(media.rankings))
        throw Error("AniList could not load the anime rankings.");
      const ranks = /* @__PURE__ */ new Map();
      for (const row of media.rankings) {
        if (!positive(row?.id) || !positive(row.rank) || ranks.has(row.id) || !Object.hasOwn(types, row.type) || !Object.hasOwn(formats, row.format))
          continue;
        const year = positive(row.year) && row.year <= 9999 ? row.year : null;
        if (row.allTime !== true && year === null) continue;
        if (row.season != null && !Object.hasOwn(seasons, row.season)) continue;
        const season = row.season == null ? null : seasons[row.season];
        const period = row.allTime === true ? "All time" : season ? season + " " + year : String(year);
        ranks.set(row.id, { ...row, year, season, period });
      }
      const items = [...ranks.values()].sort((a, b) => Number(b.allTime === true) - Number(a.allTime === true) || (b.year ?? 0) - (a.year ?? 0) || Number(!!a.season) - Number(!!b.season) || a.rank - b.rank).slice(0, 100).map((row) => ({
        id: "rank-" + row.id,
        title: "#" + row.rank + " " + types[row.type],
        description: formats[row.format] + " \xB7 " + row.period,
        url: "https://anilist.co/anime/" + id
      }));
      return { title, items, emptyMessage };
    }
  };
}
export {
  activate
};
