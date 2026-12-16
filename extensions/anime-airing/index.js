// extensions/anime-airing/src/source.js
var query = `query AnimeAiring($id: Int!) {
  Media(id: $id, type: ANIME) {
    id
    airingSchedule(notYetAired: true, page: 1, perPage: 8) {
      nodes { mediaId episode airingAt }
    }
  }
}`;
var title = "Upcoming episodes";
var positiveInt = (value) => Number.isInteger(value) && value > 0 && value <= 2147483647;
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "airing") throw Error("Unknown Anime Airing panel.");
      const id = context?.animeId;
      if (id === void 0) {
        return { title, items: [], emptyMessage: "Open an AniList anime to use this tool." };
      }
      if (!positiveInt(id)) throw Error("Invalid AniList anime ID.");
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
        throw Error("AniList returned an invalid airing schedule response.");
      }
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      const schedule = media?.airingSchedule?.nodes;
      if (payload?.errors?.length || media?.id !== id || !Array.isArray(schedule)) {
        throw Error("AniList could not load the airing schedule.");
      }
      const now = Date.now() / 1e3;
      const upcoming = schedule.filter(
        (entry) => entry?.mediaId === id && positiveInt(entry.episode) && positiveInt(entry.airingAt) && entry.airingAt > now
      ).sort((a, b) => a.airingAt - b.airingAt || a.episode - b.episode);
      const seen = /* @__PURE__ */ new Set();
      const items = [];
      for (const { episode, airingAt } of upcoming) {
        if (seen.has(episode)) continue;
        seen.add(episode);
        const date = new Date(airingAt * 1e3).toISOString();
        items.push({
          id: "episode-" + episode,
          title: "Episode " + episode,
          description: date.slice(0, 10) + " at " + date.slice(11, 16) + " UTC",
          ...items.length === 0 ? { badge: "Next scheduled" } : {}
        });
        if (items.length === 8) break;
      }
      return { title, items, emptyMessage: "AniList has no upcoming episodes scheduled for this anime." };
    }
  };
}
export {
  activate
};
