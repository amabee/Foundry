import { activateRss } from "../../nyaa/src/rss.js";

export function activate({ host }) {
  return activateRss(host, "https://sukebei.nyaa.si", "0_0");
}
