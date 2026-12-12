import {openPluginRuntime} from "./plugin-runtime.mjs";import {resolve} from "node:path";
if(process.argv[2]!=="--live"||process.argv[3]!=="anime-news")throw Error("Use --live anime-news for the public RSS check.");
const runtime=await openPluginRuntime("anime-news",process.env.VESTRA_CHECKOUT??resolve("../Vestra"));
try{const result=runtime.sdk.pluginPanelSchema.parse(await runtime.call("getPanel",["latest"]));if(!result.items.length)throw Error("The live feed returned no headlines.");console.log(JSON.stringify({plugin:runtime.manifest.id,panel:"latest",articles:result.items.length,permissions:runtime.manifest.permissions,hosts:runtime.manifest.hosts,validPublisherLinks:result.items.every(i=>i.url.startsWith("https://www.animenewsnetwork.com/"))}));}finally{await runtime.dispose();}
