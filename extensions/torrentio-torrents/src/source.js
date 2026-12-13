import { list, readJson, torrentRows, torrentSource } from "../../nyaa/src/community-torrents.js";

export const activate = torrentSource(async (host, query) => {
  const targets = await findTargets(host, query);
  const responses = await Promise.all(targets.map(async ({ kind, id }) => {
    const url = "https://torrentio.strem.fun/stream/" + kind + "/" + id + ".json";
    return list((await readJson(host, url))?.streams);
  }));
  return torrentRows(responses.flat().map((item) => ({
    name: typeof item?.title === "string" ? item.title.split("\n")[0] : "",
    hash: item?.infoHash,
  })));
});

async function findTargets(host, query) {
  const id = query.toLowerCase();
  if (/^(?:tt\d{7,10}|kitsu:[1-9]\d{0,8})$/.test(id)) return [{ kind: "movie", id }];
  if (/^(?:tt\d{7,10}:\d{1,3}|kitsu:[1-9]\d{0,8}):[1-9]\d{0,3}$/.test(id))
    return [{ kind: "series", id }];
  const key = query.toLowerCase();
  const matches = await Promise.all(["series", "movie"].map(async (kind) => {
    const url = "https://v3-cinemeta.strem.io/catalog/" + kind + "/top/search=" + encodeURIComponent(query) + ".json";
    const choices = list((await readJson(host, url))?.metas).filter((item) =>
      /^tt\d{7,10}$/.test(item?.id) && typeof item?.name === "string"
      && item.name.toLowerCase().includes(key),
    );
    const match = choices.find((item) => item.name.toLowerCase() === key) ?? choices[0];
    if (!match) return null;
    return { kind, id: kind === "series" ? match.id + ":1:1" : match.id };
  }));
  return matches.filter(Boolean);
}
