import {test} from "node:test";
import assert from "node:assert/strict";
import {activate} from "../extensions/mangapill/index.js";
const grid=body=>'<div class="grid grid-cols-2 justify-end">'+body+'</div>';
const entry=(id=3069,title="Naruto")=>`<a href="/manga/${id}/naruto"><img data-src="https://cdn.readdetectiveconan.com/file/mangapill/i/${id}.jpg" alt="${title} cover"></a><a href="/manga/${id}/naruto"><div>${title}</div></a>`;
test("MangaPill isolates result cards, preserves all source results and follows only the matching Next page",async()=>{
 const calls=[];const p=activate({host:{fetch:async r=>{calls.push(r.url);return{status:200,body:'<div class="grid grid-cols-2">'+entry(999,'Filter')+'</div>'+grid(Array.from({length:30},(_,i)=>entry(3069+i,'Title '+i)).join(''))+'<a href="/search?q=one&amp;page=2">Next</a><a href="/manga/999/outside">Outside</a>'};}}});
 const result=await p.searchPage('one',{page:1,limit:18});assert.equal(result.items.length,30);assert.equal(result.hasMore,true);assert.equal(result.items[0].title,'Title 0');assert.equal(result.items[0].cover.url,'https://cdn.readdetectiveconan.com/file/mangapill/i/3069.jpg');
 await p.searchPage('one',{page:2});assert.match(calls.at(-1),/page=2$/);assert.equal((await p.searchPage('different',{page:1})).hasMore,false);
 assert.equal((await p.search('one')).length,30);assert.deepEqual(await p.searchPage(''),{items:[],hasMore:false});
});
test("MangaPill scopes chapters to the selected title and preserves decimal numbers and page order",async()=>{
 const calls=[];const p=activate({host:{fetch:async r=>{calls.push(r.url);return {status:200,body:r.url.includes('/manga/')?'<a href="/chapters/3069-9/outside">Chapter 999</a><div id="chapters"><a href="/chapters/3069-10002000/naruto-chapter-2">Chapter 2</a><a href="/chapters/3069-10001500/naruto-chapter-1.5">Chapter 1.5</a><a href="/chapters/999-10001000/foreign">Chapter 1</a></div>':'<img src="https://ads.invalid/track"><img class="js-page" data-src="https://cdn.readdetectiveconan.com/file/mangap/3069/10001500/2.jpg"><img class="js-page" data-src="https://cdn.readdetectiveconan.com/file/mangap/3069/10001500/1.jpg">'};}}});
 const chapters=await p.getChapters('/manga/3069/naruto');assert.deepEqual(chapters.map(c=>c.number),['1.5','2']);
 const images=await p.getPages(chapters[0].id);assert.equal(images.length,2);assert.match(images[0].url,/2.jpg$/);assert.equal(images[0].headers.Referer,'https://mangapill.com'+chapters[0].id);assert.equal(images[1].index,1);
 const n=calls.length;for(const id of ['https://evil.test/manga/3069/naruto','/manga/3069/../secrets','/chapters/3069-10001500/../../secret'])await assert.rejects(async()=>p.getPages(id));assert.equal(calls.length,n);
});
test("MangaPill refuses unrelated reader images, verification pages and changed markup",async()=>{
 let body='';let status=200;const p=activate({host:{fetch:async()=>({status,body})}});
 for(const b of ['<img class="js-page" data-src="https://evil.test/a.jpg">','<img class="js-page" data-src="https://cdn.readdetectiveconan.com/file/mangap/999/10001000/1.jpg">','<html>Changed reader</html>']){body=b;await assert.rejects(async()=>p.getPages('/chapters/3069-10001000/naruto-chapter-1'));}
 body='<title>Just a moment</title>';await assert.rejects(async()=>p.searchPage('one'));body='<html>No results markup</html>';await assert.rejects(async()=>p.searchPage('one'));
 body=grid('');assert.deepEqual(await p.searchPage('none'),{items:[],hasMore:false});status=403;await assert.rejects(async()=>p.searchPage('one'));
});
