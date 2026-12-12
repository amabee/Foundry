import { openPluginRuntime } from "./plugin-runtime.mjs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const name = process.argv[3];
if (process.argv[2] !== "--live" || !["anime-news", "anilist-forums", "anilist-timetable"].includes(name))
  throw Error("Use --live anime-news or --live anilist-forums or --live anilist-timetable for an opt-in public network check.");
const runtime = await openPluginRuntime(name, process.env.VESTRA_CHECKOUT ?? resolve("../Vestra"));
try {
  const panel = name === "anime-news" ? "latest" : name === "anilist-timetable" ? "schedule" : "active";
  const result = runtime.sdk.pluginPanelSchema.parse(await runtime.call("getPanel", [panel]));
  assert(result.items.length, "The live panel returned no items.");
  const validPublisherLinks = result.items.every(i => name === "anime-news"
    ? i.url.startsWith("https://www.animenewsnetwork.com/")
    : name === "anilist-timetable" ? /^https:\/\/anilist\.co\/anime\/[1-9]\d*$/.test(i.url) : /^https:\/\/anilist\.co\/forum\/thread\/[1-9]\d*$/.test(i.url));
  assert(validPublisherLinks);
  let nextPageItems;
  if (name === "anilist-forums" && result.actions.some(a => a.id === "next")) {
    const next = runtime.sdk.pluginPanelSchema.parse(await runtime.call("runAction", [panel, "next"]));
    assert.match(next.description, /^Page 2\./);
    nextPageItems = next.items.length;
  }
  let previews;
  if (name === "anime-news") {
    previews = 0;
    for (const item of result.items.slice(0, 3)) {
      const value = runtime.sdk.pluginPreviewSchema.parse(await runtime.call("getPreview", [panel, item.id]));
      if (!value.imageUrl) continue;
      assert(value.imageUrl.startsWith("https://www.animenewsnetwork.com/"));
      const bytes = await runtime.sdk.safeFetchBytes({url:value.imageUrl,maxBytes:2097152,timeoutMs:8000});
      assert(bytes.length > 0); previews++;
    }
    assert(previews, "No public story previews were available.");
  }
  const otherPanels = {};
  if (name === "anilist-timetable") {
    if (result.actions.some(a=>a.id==="next-page")) {
      const next=runtime.sdk.pluginPanelSchema.parse(await runtime.call("runAction",[panel,"next-page"]));
      assert.match(next.description,/Page 2\./); nextPageItems=next.items.length;
    }
    const next=runtime.sdk.pluginPanelSchema.parse(await runtime.call("runAction",[panel,"next-day"]));
    assert.notEqual(next.title,result.title); otherPanels.nextDay=next.items.length;
  }
  if (name === "anilist-forums") for (const id of ["recent", "releases"]) {
    const value = runtime.sdk.pluginPanelSchema.parse(await runtime.call("getPanel", [id]));
    assert(value.items.length, "The live " + id + " panel returned no threads.");
    assert(value.items.every(i => /^https:\/\/anilist\.co\/forum\/thread\/[1-9]\d*$/.test(i.url)));
    otherPanels[id] = value.items.length;
  }
  console.log(JSON.stringify({ plugin: runtime.manifest.id, panel, items: result.items.length,
    nextPageItems, otherPanels, previews, permissions: runtime.manifest.permissions, hosts: runtime.manifest.hosts, validPublisherLinks }));
} finally { await runtime.dispose(); }
