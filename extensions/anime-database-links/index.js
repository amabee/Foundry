// extensions/anime-database-links/src/source.js
var query = `query AnimeDatabaseLinks($id: Int!) {
  Media(id: $id, type: ANIME) {
    id idMal
  }
}`;
var title = "Database links";
var validId = (id) => Number.isInteger(id) && id > 0 && id <= 2147483647;
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "databases") throw Error("Unknown Anime Database Links panel.");
      const id = context?.animeId;
      if (id === void 0)
        return { title, items: [], emptyMessage: "Open an AniList anime to use this tool." };
      if (!validId(id)) throw Error("Invalid AniList anime ID.");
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
        throw Error("AniList returned an invalid database links response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      if (payload?.errors?.length || media?.id !== id)
        throw Error("AniList could not load the database links.");
      const items = [{ id: "anilist", title: "AniList", url: "https://anilist.co/anime/" + id }];
      if (validId(media.idMal)) {
        items.push({ id: "mal", title: "MyAnimeList", url: "https://myanimelist.net/anime/" + media.idMal });
      }
      return { title, items };
    }
  };
}
export {
  activate
};
