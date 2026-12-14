// extensions/manga-publication/src/source.js
var query = `query MangaPublication($id: Int!) {
  Media(id: $id, type: MANGA) {
    id format status countryOfOrigin chapters volumes
    startDate { year month day }
    endDate { year month day }
    title { english romaji native }
    synonyms
  }
}`;
var formats = { MANGA: "Manga", NOVEL: "Novel", ONE_SHOT: "One-shot" };
var statuses = {
  FINISHED: "Finished",
  RELEASING: "Publishing",
  NOT_YET_RELEASED: "Upcoming",
  CANCELLED: "Cancelled",
  HIATUS: "On hiatus"
};
var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var count = (value) => Number.isSafeInteger(value) && value > 0;
var text = (value) => typeof value === "string" ? value.trim().slice(0, 300) : "";
var lookup = (table, key) => Object.hasOwn(table, key) ? table[key] : "";
var title = "Publication details";
function date(value) {
  if (!count(value?.year) || value.year > 9999) return "";
  if (!count(value.month) || value.month > 12) return String(value.year);
  const month = months[value.month - 1];
  const maxDay = new Date(Date.UTC(value.year + 400, value.month, 0)).getUTCDate();
  return count(value.day) && value.day <= maxDay ? month + " " + value.day + ", " + value.year : month + " " + value.year;
}
function activate({ host }) {
  return {
    async getPanel(panel, context) {
      if (panel !== "publication") throw Error("Unknown Manga Publication panel.");
      const id = context?.mangaId;
      if (id === void 0)
        return { title, items: [], emptyMessage: "Open an AniList manga to use this tool." };
      if (!Number.isInteger(id) || id < 1 || id > 2147483647)
        throw Error("Invalid AniList manga ID.");
      const response = await host.fetch({
        url: "https://graphql.anilist.co/",
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables: { id } })
      });
      if (response.status === 404)
        return { title, items: [], emptyMessage: "AniList could not find this manga." };
      if (response.status === 429) throw Error("AniList is rate limiting requests. Try again shortly.");
      if (response.status !== 200) throw Error("AniList returned HTTP " + response.status + ".");
      if (typeof response.body !== "string" || response.body.length > 128 * 1024)
        throw Error("AniList returned an invalid publication response.");
      const payload = JSON.parse(response.body);
      const media = payload?.data?.Media;
      if (payload?.errors?.length || media?.id !== id)
        throw Error("AniList could not load the publication details.");
      const start = date(media.startDate);
      const end = date(media.endDate);
      const format = lookup(formats, media.format);
      const status = lookup(statuses, media.status);
      const rows = [
        format && "Format \xB7 " + format,
        status && "Status \xB7 " + status,
        typeof media.countryOfOrigin === "string" && /^[A-Z]{2}$/.test(media.countryOfOrigin) && "Country of origin \xB7 " + media.countryOfOrigin,
        start && (media.status === "NOT_YET_RELEASED" ? "Expected release \xB7 " : "First published \xB7 ") + start,
        end && "Last published \xB7 " + end,
        count(media.chapters) && "Chapters \xB7 " + media.chapters,
        count(media.volumes) && "Volumes \xB7 " + media.volumes
      ].filter(Boolean);
      const items = rows.length ? [{
        id: "publication",
        title: "Publication",
        description: rows.join("\n"),
        url: "https://anilist.co/manga/" + id
      }] : [];
      const names = /* @__PURE__ */ new Map();
      for (const value of [
        media.title?.english,
        media.title?.romaji,
        media.title?.native,
        ...Array.isArray(media.synonyms) ? media.synonyms : []
      ]) {
        const name = text(value);
        if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
      }
      if (names.size) {
        items.push({
          id: "titles",
          title: "Titles on AniList",
          description: [...names.values()].join("\n").slice(0, 2e3)
        });
      }
      return { title, items, emptyMessage: "AniList has no publication details for this manga." };
    }
  };
}
export {
  activate
};
