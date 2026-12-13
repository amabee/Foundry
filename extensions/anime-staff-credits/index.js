// extensions/anime-staff-credits/src/source.js
var api = "https://graphql.anilist.co/";
var query = `query StaffCredits($id: Int!) {
  Media(id: $id, type: ANIME) {
    id title { english romaji }
    staff(perPage: 25) {
      pageInfo { hasNextPage }
      edges { role node { id name { full } } }
    }
  }
}`;
function text(value, limit) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "staff") throw Error("Unknown Staff Credits panel.");
      const id = context?.animeId;
      if (id === void 0) return {
        title: "Staff Credits",
        items: [],
        emptyMessage: "Open an AniList anime and choose Staff credits under Anime tools."
      };
      if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw Error("Invalid AniList anime ID.");
      const response = await host.fetch({
        url: api,
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables: { id } })
      });
      if (response.status === 429) throw Error("AniList is rate limiting requests. Try again shortly.");
      if (response.status === 404) return {
        title: "Staff Credits",
        items: [],
        emptyMessage: "AniList could not find this anime."
      };
      if (response.status !== 200) throw Error("AniList returned HTTP " + response.status + ".");
      if (typeof response.body !== "string" || response.body.length > 128 * 1024)
        throw Error("AniList returned an invalid staff response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      const edges = media?.staff?.edges;
      if (payload?.errors?.length || media?.id !== id || !Array.isArray(edges) || edges.length > 25)
        throw Error("AniList could not load the staff credits.");
      const staff = /* @__PURE__ */ new Map();
      for (const edge of edges) {
        const person = edge?.node;
        const name = text(person?.name?.full, 300);
        if (!name || !Number.isSafeInteger(person.id) || person.id < 1) continue;
        if (!staff.has(person.id)) staff.set(person.id, { name, roles: /* @__PURE__ */ new Set() });
        const role = text(edge.role, 120);
        if (role) staff.get(person.id).roles.add(role);
      }
      const title = text(media.title?.english, 100) || text(media.title?.romaji, 100);
      return {
        title: title ? "Staff Credits \xB7 " + title : "Staff Credits",
        description: media.staff.pageInfo?.hasNextPage ? "Showing the first 25 credits. Open the anime on AniList for the full staff list." : "",
        items: [...staff].map(([personId, { name, roles }]) => ({
          id: "staff-" + personId,
          title: name,
          description: [...roles].join(" \xB7 ").slice(0, 2e3),
          url: "https://anilist.co/staff/" + personId
        })),
        emptyMessage: "AniList has no staff credits for this title."
      };
    }
  };
}
export {
  activate
};
