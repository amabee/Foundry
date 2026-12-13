import { activateRss } from "../../nyaa/src/rss.js";

export function activate({ host }) {
  return activateRss(host, "https://nyaa.si", "0_0");
}
