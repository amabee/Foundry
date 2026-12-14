// extensions/manga-characters/src/source.js
var query = `query MangaCharacters($id: Int!) {
  Media(id: $id, type: MANGA) {
    id
    characters(perPage: 25, sort: [ROLE, FAVOURITES_DESC]) {
      edges { role node { id name { full native } } }
    }
  }
}`;
var roles = { MAIN: "Main", SUPPORTING: "Supporting", BACKGROUND: "Background" };
var title = "Manga Characters";
var emptyMessage = "AniList has no characters listed for this manga.";
var label = (value) => typeof value === "string" ? value.trim().slice(0, 120) : "";
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "cast") throw Error("Unknown Manga Characters panel.");
      const id = context?.mangaId;
      if (id === void 0) {
        return { title, items: [], emptyMessage: "Open an AniList manga and choose Manga Tools \u2192 Characters." };
      }
      if (!Number.isInteger(id) || id < 1 || id > 2147483647)
        throw Error("Invalid AniList manga ID.");
      const response = await host.fetch({
        url: "https://graphql.anilist.co/",
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables: { id } })
      });
      if (response.status === 404) return { title, items: [], emptyMessage };
      if (response.status === 429) throw Error("AniList is rate limiting requests. Try again shortly.");
      if (response.status !== 200) throw Error("AniList returned HTTP " + response.status + ".");
      if (typeof response.body !== "string" || response.body.length > 128 * 1024)
        throw Error("AniList returned an invalid character response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      const edges = media?.characters?.edges;
      if (payload?.errors?.length || media?.id !== id || !Array.isArray(edges) || edges.length > 25)
        throw Error("AniList could not load the manga cast.");
      const items = /* @__PURE__ */ new Map();
      for (const edge of edges) {
        const character = edge?.node;
        const characterId = character?.id;
        if (!Number.isSafeInteger(characterId) || characterId < 1 || items.has(characterId)) continue;
        const native = label(character.name?.native);
        const name = label(character.name?.full) || native;
        if (!name) continue;
        items.set(characterId, {
          id: "character-" + characterId,
          title: name,
          ...native && native !== name ? { description: native } : {},
          ...Object.hasOwn(roles, edge.role) ? { badge: roles[edge.role] } : {},
          url: "https://anilist.co/character/" + characterId
        });
      }
      return { title, items: [...items.values()], emptyMessage };
    }
  };
}
export {
  activate
};
