import {test} from "node:test";
import assert from "node:assert/strict";
import {activate} from "../extensions/anilist-timetable/index.js";
function response(request, extra={}) {
 const {page,start}=JSON.parse(request.body).variables;
 return {status:200,body:JSON.stringify({data:{Page:{pageInfo:{currentPage:page,hasNextPage:page<2},airingSchedules:[{id:page,episode:3,airingAt:start+3601,media:{id:123,isAdult:false,format:"TV_SHORT",title:{english:"Example title"}}}],...extra}}})};
}
test("Timetable reads public UTC-day airings without account or library access",async()=>{
 const calls=[];const p=activate({host:{fetch:async r=>{calls.push(r);return response(r);},readLibrary(){throw Error("Private API used");},readProgress(){throw Error("Private API used");}}});
 assert.equal(calls.length,0);const panel=await p.getPanel("schedule"),r=calls[0],v=JSON.parse(r.body);
 assert.equal(r.url,"https://graphql.anilist.co/");assert.equal(r.method,"POST");assert.doesNotMatch(v.query,/mutation|Viewer|MediaList|token/);assert.equal(v.variables.end-v.variables.start,86401);
 assert.equal(panel.items[0].title,"Example title");assert.equal(panel.items[0].badge,"01:00 UTC");assert.equal(panel.items[0].url,"https://anilist.co/anime/123");assert.equal(panel.items[0].description,"Episode 3 · TV SHORT");
 assert.equal(panel.items[0].publishedAt.slice(0,10),panel.title.split(" — ")[1]);assert.equal(Object.keys(r.headers).some(k=>/cookie|authorization/i.test(k)),false);
});
test("Timetable navigation resets pages for a new day, preserves failed selection and returns to today",async()=>{
 const calls=[];let fail=false;const p=activate({host:{fetch:async r=>{calls.push(JSON.parse(r.body).variables);return fail?{status:503,body:"offline"}:response(r);}}});
 await assert.rejects(async()=>p.runAction("schedule","next-day"));await p.getPanel("schedule");const initial=calls.at(-1).start;
 await p.runAction("schedule","next-page");assert.equal(calls.at(-1).page,2);await assert.rejects(async()=>p.runAction("schedule","next-page"));
 await p.runAction("schedule","previous-page");assert.equal(calls.at(-1).page,1);
 fail=true;await assert.rejects(async()=>p.runAction("schedule","next-day"));fail=false;await p.getPanel("schedule");assert.equal(calls.at(-1).start,initial);
 await p.runAction("schedule","next-day");assert.equal(calls.at(-1).start,initial+86400);assert.equal(calls.at(-1).page,1);
 await p.runAction("schedule","previous-day");assert.equal(calls.at(-1).start,initial);
 await p.runAction("schedule","today");assert.equal(calls.at(-1).start,initial);
 const n=calls.length;await assert.rejects(async()=>p.getPanel("other"));await assert.rejects(async()=>p.runAction("schedule","delete"));assert.equal(calls.length,n);
});
test("Timetable excludes adult and out-of-day records without losing pagination",async()=>{
 const p=activate({host:{fetch:async r=>{const start=JSON.parse(r.body).variables.start;const row={id:1,episode:1,airingAt:start+1,media:{id:10,isAdult:true,title:{romaji:"Adult"}}};return response(r,{airingSchedules:[row,{...row,id:2,media:{...row.media,isAdult:false,title:{romaji:"Safe"}}},{...row,id:3,airingAt:start+86401}]});}}});
 const panel=await p.getPanel("schedule");assert.deepEqual(panel.items.map(i=>i.title),["Safe"]);assert(panel.actions.some(a=>a.id==="next-page"));
 const empty=activate({host:{fetch:async r=>response(r,{airingSchedules:[]})}});assert.equal((await empty.getPanel("schedule")).items.length,0);
});
test("Timetable rejects rate limits, GraphQL errors and invalid response pages without hidden retries",async()=>{
 for(const bad of [{status:429,body:"slow"},{status:200,body:"<html>bad</html>"},{status:200,body:"null"},{status:200,body:JSON.stringify({errors:[{message:"failed"}]})},{status:200,body:"x".repeat(1048577)},{status:200,body:JSON.stringify({data:{Page:{airingSchedules:[],pageInfo:{currentPage:9,hasNextPage:false}}}})}]){
  let calls=0;const p=activate({host:{fetch:async()=>{calls++;return bad;}}});await assert.rejects(async()=>p.getPanel("schedule"));assert.equal(calls,1);
 }
});
