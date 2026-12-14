// extensions/manga-relations/src/source.js
var query = `query MangaRelations($id: Int!) {
  Media(id: $id, type: MANGA) {
    id
    relations {
      edges { relationType(version: 3) node { id type isAdult format title { english romaji } } }
    }
  }
}`;
var relations = /* @__PURE__ */ new Map([
  ["SOURCE", "Source material"],
  ["PREQUEL", "Prequel"],
  ["SEQUEL", "Sequel"],
  ["ADAPTATION", "Adaptation"],
  ["PARENT", "Parent story"],
  ["SIDE_STORY", "Side story"],
  ["SPIN_OFF", "Spin-off"],
  ["ALTERNATIVE", "Alternative version"],
  ["SUMMARY", "Summary"],
  ["COMPILATION", "Compilation"],
  ["CONTAINS", "Contains"],
  ["CHARACTER", "Shared character"],
  ["SAME_UNIVERSE", "Same universe"],
  ["OTHER", "Other"]
]);
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "relations") throw Error("Unknown Manga Relations panel.");
      const title = "Manga Relations";
      const id = context?.mangaId;
      if (id === void 0) return {
        title,
        items: [],
        emptyMessage: "Open an AniList-linked manga and choose Manga relations under Manga tools."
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
        throw Error("AniList returned an invalid relations response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      if (payload?.errors?.length || media?.id !== id || !Array.isArray(media.relations?.edges))
        throw Error("AniList could not load the manga relations.");
      const items = /* @__PURE__ */ new Map();
      for (const edge of media.relations.edges) {
        const node = edge?.node;
        if (node?.isAdult !== false || !["MANGA", "ANIME"].includes(node.type) || !Number.isInteger(node.id) || node.id < 1 || node.id > 2147483647 || node.id === id)
          continue;
        const name = [node.title?.english, node.title?.romaji].find((value) => typeof value === "string" && value.trim());
        if (!name || !relations.has(edge.relationType)) continue;
        const kind = node.type.toLowerCase();
        const key = kind + "-" + node.id;
        const item = items.get(key) ?? {
          id: key,
          title: name.trim().slice(0, 300),
          url: "https://anilist.co/" + kind + "/" + node.id,
          badge: node.format === "NOVEL" ? "Novel" : node.type === "ANIME" ? "Anime" : "Manga",
          labels: /* @__PURE__ */ new Set()
        };
        item.labels.add(relations.get(edge.relationType));
        items.set(key, item);
      }
      return {
        title,
        items: [...items.values()].slice(0, 100).map(({ labels, ...item }) => ({
          ...item,
          description: [...labels].join(" \xB7 ")
        })),
        emptyMessage: "AniList has no related titles to show for this manga."
      };
    }
  };
}
export {
  activate
};
