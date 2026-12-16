// extensions/anime-tags/src/source.js
var query = `query AnimeTags($id: Int!) {
  Media(id: $id, type: ANIME) {
    id
    genres
    tags { id name category rank isGeneralSpoiler isMediaSpoiler }
  }
}`;
var text = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "tags" && panel !== "spoilers")
        throw Error("Unknown Anime Tags panel.");
      const spoilers = panel === "spoilers";
      const title = spoilers ? "Anime spoiler tags" : "Genres & tags";
      const emptyMessage = spoilers ? "AniList has no spoiler tags listed for this anime." : "AniList has no genres or non-spoiler tags listed for this anime.";
      const id = context?.animeId;
      if (id === void 0) {
        return { title, items: [], emptyMessage: "Open an AniList anime to use this tool." };
      }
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
        throw Error("AniList returned an invalid tag response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      if (payload?.errors?.length || media?.id !== id || !Array.isArray(media.genres) || !Array.isArray(media.tags))
        throw Error("AniList could not load the anime tags.");
      const genres = [...new Set(media.genres.map((genre) => text(genre, 60)).filter(Boolean))];
      const items = !spoilers && genres.length ? [{ id: "genres", title: "Genres", description: genres.join(" \xB7 ").slice(0, 2e3) }] : [];
      const tags = /* @__PURE__ */ new Map();
      for (const tag of media.tags) {
        if (!Number.isSafeInteger(tag?.id) || tag.id < 1) continue;
        const name = text(tag.name, 120);
        if (!name) continue;
        const hidden = tag.isGeneralSpoiler !== false || tag.isMediaSpoiler !== false;
        const previous = tags.get(tag.id);
        if (previous) {
          previous.hidden || (previous.hidden = hidden);
          continue;
        }
        const rank = Number.isInteger(tag.rank) && tag.rank >= 0 && tag.rank <= 100 ? tag.rank : null;
        tags.set(tag.id, { name, category: text(tag.category, 60), rank, hidden });
      }
      for (const [tagId, tag] of [...tags].sort(([, a], [, b]) => (b.rank ?? -1) - (a.rank ?? -1))) {
        if (tag.hidden !== spoilers) continue;
        if (items.length === 100) break;
        items.push({
          id: "tag-" + tagId,
          title: tag.name,
          description: tag.category,
          ...tag.rank !== null ? { badge: tag.rank + "% relevance" } : {}
        });
      }
      return { title, items, emptyMessage };
    }
  };
}
export {
  activate
};
