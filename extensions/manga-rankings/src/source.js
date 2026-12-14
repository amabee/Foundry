const query = `query MangaRankings($id: Int!) {
  Media(id: $id, type: MANGA) {
    id
    rankings { id rank type format year allTime }
  }
}`;

const formats = { MANGA: "Manga", NOVEL: "Novel", ONE_SHOT: "One-shot" };
const types = { RATED: "Highest rated", POPULAR: "Most popular" };
const title = "Manga rankings";
const emptyMessage = "AniList has no rankings for this manga.";
const positive = (n) => Number.isSafeInteger(n) && n > 0;

export function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "rankings") throw Error("Unknown Manga Rankings panel.");
      const id = context?.mangaId;
      if (id === undefined)
        return { title, items: [], emptyMessage: "Open an AniList manga to use this tool." };
      if (!Number.isInteger(id) || id < 1 || id > 2147483647)
        throw Error("Invalid AniList manga ID.");

      const response = await host.fetch({
        url: "https://graphql.anilist.co/",
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables: { id } }),
      });
      if (response.status === 404)
        return { title, items: [], emptyMessage: "AniList could not find this manga." };
      if (response.status === 429) throw Error("AniList is rate limiting requests. Try again shortly.");
      if (response.status !== 200) throw Error("AniList returned HTTP " + response.status + ".");
      if (typeof response.body !== "string" || response.body.length > 128 * 1024)
        throw Error("AniList returned an invalid ranking response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      if (payload?.errors?.length || media?.id !== id || !Array.isArray(media.rankings))
        throw Error("AniList could not load the manga rankings.");

      const ranks = new Map();
      for (const row of media.rankings) {
        if (!positive(row?.id) || !positive(row.rank) || ranks.has(row.id) ||
            !Object.hasOwn(types, row.type) || !Object.hasOwn(formats, row.format))
          continue;
        const year = positive(row.year) && row.year <= 9999 ? row.year : null;
        if (row.allTime !== true && year === null) continue;
        ranks.set(row.id, { ...row, year });
      }
      const items = [...ranks.values()]
        .sort((a, b) => Number(b.allTime === true) - Number(a.allTime === true) ||
          (b.year ?? 0) - (a.year ?? 0) || a.rank - b.rank)
        .slice(0, 100)
        .map((row) => ({
          id: "rank-" + row.id,
          title: "#" + row.rank + " " + types[row.type],
          description: formats[row.format] + " · " + (row.allTime === true ? "All time" : row.year),
          url: "https://anilist.co/manga/" + id,
        }));
      return { title, items, emptyMessage };
    },
  };
}
