// extensions/anime-source-material/src/source.js
var query = `query AnimeSourceMaterial($id: Int!) {
  Media(id: $id, type: ANIME) {
    id source(version: 3)
    relations {
      edges {
        relationType(version: 3)
        node { id type format isAdult title { english romaji native } }
      }
    }
  }
}`;
var title = "Source material";
var validId = (value) => Number.isInteger(value) && value > 0 && value <= 2147483647;
var formatNames = {
  MANGA: "Manga",
  NOVEL: "Novel",
  ONE_SHOT: "One-shot",
  TV: "TV anime",
  TV_SHORT: "TV short",
  MOVIE: "Anime film",
  SPECIAL: "Special",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "Music video"
};
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "source-material") throw Error("Unknown Anime Source Material panel.");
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
        throw Error("AniList returned an invalid source material response.");
      }
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      const edges = media?.relations?.edges;
      if (payload?.errors?.length || media?.id !== id || !Array.isArray(edges)) {
        throw Error("AniList could not load the source material.");
      }
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      for (const edge of edges) {
        const node = edge?.node;
        if (edge?.relationType !== "SOURCE" || !validId(node?.id) || node.id === id || node.isAdult !== false || !["MANGA", "ANIME"].includes(node.type)) continue;
        const name = [node.title?.english, node.title?.romaji, node.title?.native].find((value) => typeof value === "string" && value.trim());
        const kind = node.type.toLowerCase();
        const key = kind + "-" + node.id;
        if (!name || seen.has(key)) continue;
        seen.add(key);
        items.push({
          id: key,
          title: name.trim().slice(0, 200),
          badge: Object.hasOwn(formatNames, node.format) ? formatNames[node.format] : node.type === "MANGA" ? "Manga" : "Anime",
          url: "https://anilist.co/" + kind + "/" + node.id
        });
        if (items.length === 20) break;
      }
      return {
        title,
        items,
        emptyMessage: media.source === "ORIGINAL" ? "AniList lists this title as an original anime." : "AniList has no source works to display for this anime."
      };
    }
  };
}
export {
  activate
};
