// extensions/anime-studios/src/source.js
var query = `query AnimeStudios($id: Int!) {
  Media(id: $id, type: ANIME) {
    id
    studios { edges { isMain node { id name isAnimationStudio } } }
  }
}`;
var title = "Studios & production";
var validId = (id) => Number.isInteger(id) && id >= 1 && id <= 2147483647;
var roles = ["Lead animation studio", "Animation studio", "Production company"];
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "studios") throw Error("Unknown Anime Studios panel.");
      const id = context?.animeId;
      if (id === void 0) {
        return { title, items: [], emptyMessage: "Open an AniList anime to use this tool." };
      }
      if (!validId(id)) throw Error("Invalid AniList anime ID.");
      const response = await host.fetch({
        url: "https://graphql.anilist.co/",
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables: { id } })
      });
      if (response.status === 404) {
        return { title, items: [], emptyMessage: "AniList could not find this anime." };
      }
      if (response.status === 429) throw Error("AniList is rate limiting requests. Try again shortly.");
      if (response.status !== 200) throw Error("AniList returned HTTP " + response.status + ".");
      if (typeof response.body !== "string" || response.body.length > 128 * 1024) {
        throw Error("AniList returned an invalid studio response.");
      }
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      const edges = media?.studios?.edges;
      if (payload?.errors?.length || media?.id !== id || !Array.isArray(edges)) {
        throw Error("AniList could not load the studio credits.");
      }
      const credits = /* @__PURE__ */ new Map();
      for (const edge of edges) {
        const studio = edge?.node;
        if (!validId(studio?.id) || typeof studio.name !== "string" || typeof studio.isAnimationStudio !== "boolean") continue;
        const name = studio.name.trim().slice(0, 200);
        if (!name) continue;
        const role = studio.isAnimationStudio ? edge.isMain === true ? 0 : 1 : 2;
        const previous = credits.get(studio.id);
        if (!previous || role < previous.role) credits.set(studio.id, { name, role });
      }
      const items = [...credits].sort(([, left], [, right]) => left.role - right.role).slice(0, 50).map(([studioId, { name, role }]) => ({
        id: "studio-" + studioId,
        title: name,
        badge: roles[role],
        url: "https://anilist.co/studio/" + studioId
      }));
      return { title, items, emptyMessage: "AniList has no studio credits for this anime." };
    }
  };
}
export {
  activate
};
