// extensions/manga-stats/src/source.js
var query = `query MangaStats($id: Int!) {
  Media(id: $id, type: MANGA) {
    id averageScore popularity favourites
    stats {
      scoreDistribution { score amount }
      statusDistribution { status amount }
    }
  }
}`;
var statuses = [
  ["CURRENT", "Reading"],
  ["PLANNING", "Planning to read"],
  ["COMPLETED", "Completed"],
  ["REPEATING", "Rereading"],
  ["PAUSED", "Paused"],
  ["DROPPED", "Dropped"]
];
var number = { format: (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",") };
var isCount = (value) => Number.isSafeInteger(value) && value >= 0;
function breakdown(rows, key) {
  const counts = /* @__PURE__ */ new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (isCount(row?.amount) && !counts.has(row[key])) counts.set(row[key], row.amount);
  }
  return counts;
}
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "stats") throw Error("Unknown Manga Stats panel.");
      const id = context?.mangaId;
      const title = "Manga Stats";
      if (id === void 0) return {
        title,
        items: [],
        emptyMessage: "Open an AniList manga and choose Anime stats under Manga tools."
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
        throw Error("AniList returned an invalid stats response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      if (payload?.errors?.length || media?.id !== id)
        throw Error("AniList could not load the manga stats.");
      const items = [];
      const overview = [];
      if (isCount(media.averageScore) && media.averageScore <= 100)
        overview.push(number.format(media.averageScore) + "/100 weighted average");
      if (isCount(media.popularity)) overview.push(number.format(media.popularity) + " lists");
      if (isCount(media.favourites)) overview.push(number.format(media.favourites) + " favourites");
      if (overview.length) items.push({
        id: "overview",
        title: "Community overview",
        description: overview.join(" \xB7 ")
      });
      const statusesByName = breakdown(media.stats?.statusDistribution, "status");
      const tracking = statuses.flatMap(([key, label]) => statusesByName.has(key) ? [label + " \xB7 " + number.format(statusesByName.get(key))] : []);
      if (tracking.length) items.push({
        id: "tracking",
        title: "List status",
        description: tracking.join("\n")
      });
      const scores = [...breakdown(media.stats?.scoreDistribution, "score")].filter(([score]) => isCount(score) && score >= 1 && score <= 100).sort(([left], [right]) => right - left);
      if (scores.length) items.push({
        id: "ratings",
        title: "Score distribution",
        description: scores.map(([score, count]) => score + "/100 \xB7 " + number.format(count)).join("\n").slice(0, 2e3)
      });
      return { title, items, emptyMessage: "AniList has no community stats for this title." };
    }
  };
}
export {
  activate
};
