// extensions/anime-streaming-links/src/source.js
var query = "query StreamingLinks($id: Int!) { Media(id: $id, type: ANIME) { id externalLinks { site url type language } } }";
var providers = [
  ["Crunchyroll", "crunchyroll.com"],
  ["Hulu", "hulu.com"],
  ["Netflix", "netflix.com"],
  ["HIDIVE", "hidive.com"],
  ["Disney+", "disneyplus.com"],
  ["Amazon Prime Video", "primevideo.com", "amazon.com"],
  ["Bilibili", "bilibili.tv", "bilibili.com"],
  ["iQ", "iq.com"],
  ["RetroCrush", "retrocrush.tv"],
  ["Tubi TV", "tubitv.com"],
  ["YouTube", "youtube.com", "youtu.be"]
];
function streamingLink(entry) {
  if (entry?.type !== "STREAMING" || typeof entry.site !== "string" || typeof entry.url !== "string" || entry.url.length > 2047)
    return;
  const match = /^https?:\/\/([a-z0-9.-]+)(\/[^\s\\]*)$/i.exec(entry.url);
  if (!match) return;
  const hostname = match[1].toLowerCase();
  const provider = providers.find(
    ([name, ...hosts]) => name.toLowerCase() === entry.site.toLowerCase() && hosts.some((host) => hostname === host || hostname === "www." + host)
  );
  if (!provider) return;
  return {
    url: "https://" + hostname + match[2],
    title: provider[0],
    badge: typeof entry.language === "string" ? entry.language.trim().slice(0, 60) || void 0 : void 0
  };
}
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "streaming") throw Error("Unknown Streaming Links panel.");
      const id = context?.animeId;
      const title = "Streaming Links";
      if (id === void 0) return {
        title,
        items: [],
        emptyMessage: "Open an AniList anime and choose Streaming links under Anime tools."
      };
      if (!Number.isInteger(id) || id < 1 || id > 2147483647)
        throw Error("Invalid AniList anime ID.");
      const response = await host.fetch({
        url: "https://graphql.anilist.co/",
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables: { id } })
      });
      if (response.status === 429) throw Error("AniList is rate limiting requests. Try again shortly.");
      if (response.status === 404) return { title, items: [], emptyMessage: "AniList could not find this anime." };
      if (response.status !== 200) throw Error("AniList returned HTTP " + response.status + ".");
      if (typeof response.body !== "string" || response.body.length > 128 * 1024)
        throw Error("AniList returned an invalid streaming links response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      if (payload?.errors?.length || media?.id !== id || media.externalLinks != null && !Array.isArray(media.externalLinks))
        throw Error("AniList could not load the streaming links.");
      const items = /* @__PURE__ */ new Map();
      for (const entry of media.externalLinks ?? []) {
        const link = streamingLink(entry);
        if (!link || items.has(link.url)) continue;
        items.set(link.url, { ...link, id: "stream-" + (items.size + 1) });
        if (items.size === 30) break;
      }
      return {
        title,
        description: "Streaming services listed by AniList. Availability varies by region.",
        items: [...items.values()],
        emptyMessage: "AniList has no supported streaming links for this title."
      };
    }
  };
}
export {
  activate
};
