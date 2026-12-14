import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fetchGithubActivity,githubActivityResponse} from '../src/utils/github-activity.js';
const owner={login:'SolarisPKN'};
const repo=(name,extra={})=>({name,owner,private:false,fork:false,archived:false,...extra});
const commit=(n,date='2026-12-13T10:00:00Z')=>({sha:n.toString(16).padStart(40,'0'),commit:{committer:{date},message:'Update '+n+'\nbody'}});
const req=new Request('https://labs.solarispkn.com.ar/api/github-activity');
const json=x=>Response.json(x);
test('fetches only eligible public repos and sorts/deduplicates commits',async()=>{
 const calls=[];
 const data=await fetchGithubActivity(async url=>{calls.push(url);if(url.includes('/users/'))return json([repo('Alpha'),repo('Hidden',{private:true}),repo('Fork',{fork:true}),repo('Bad/Name'),repo('Archived',{archived:true}),repo('Beta')]);if(url.includes('/Alpha/'))return json([commit(1),commit(1),commit(2,'2026-12-14T08:00:00Z')]);return json([commit(3,'2026-12-12T10:00:00Z'),{sha:'bad'}]);});
 assert.equal(calls.length,3);assert.deepEqual(data.commits.map(x=>x.repo),['Alpha','Alpha','Beta']);assert.equal(data.commits[0].message,'Update 2');assert.match(data.commits[0].url,/^https:\/\/github\.com\/SolarisPKN\/Alpha\/commit\/[a-f0-9]{40}$/);
});
test('cache avoids repeat upstream calls, and stale data is marked on failure',async()=>{
 let cached=null;let calls=0;const cache={match:async()=>cached?.clone(),put:async(_k,v)=>{cached=v.clone();}};
 const fetcher=async url=>{calls++;return url.includes('/users/')?json([repo('Alpha')]):json([commit(1)]);};
 const first=await githubActivityResponse(req,cache,fetcher);assert.equal(first.status,200);assert.equal(calls,2);
 const second=await githubActivityResponse(req,cache,fetcher);assert.equal((await second.json()).cached,true);assert.equal(calls,2);
 const old=await cached.json();old.checkedAt=new Date(Date.now()-3600000).toISOString();cached=json(old);
 const stale=await githubActivityResponse(req,cache,async()=>new Response('',{status:403}));assert.equal((await stale.json()).stale,true);
 const failed=await githubActivityResponse(req,null,async()=>new Response('',{status:403}));assert.equal(failed.status,503);
});
test('portfolio locale assets and dynamic section are complete',()=>{
 const es=JSON.parse(fs.readFileSync('src/locales/es/portfolioskills.json','utf8'));
 const en=JSON.parse(fs.readFileSync('src/locales/en/portfolioskills.json','utf8'));
 assert.deepEqual(es.techIcons,en.techIcons);
 for(const icon of es.techIcons)assert.ok(fs.existsSync('public/images/portfolio/carruseltech/'+icon+'.svg'),icon);
 for(const lang of ['es','en']){const p=JSON.parse(fs.readFileSync('src/locales/'+lang+'/portfolio.json','utf8'));assert.ok(p.githubActivity.title&&p.githubActivity.stale&&p.projects.link);assert.equal(p.contacto.whatsapp,undefined);}
});
