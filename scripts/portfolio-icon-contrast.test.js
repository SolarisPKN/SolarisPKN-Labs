import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';

const dir=new URL('../public/images/portfolio/carruseltech/',import.meta.url);
const lum=(r,g,b)=>[r,g,b].map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
const bg=lum(11,11,16);
test('dark-theme tech glyphs retain visible contrast when rasterized',async()=>{
 for(const name of ['Frigate','MCP','Ollama','Tailscale','Icinga','InfluxDB','DaVinci Resolve','Debian','FFmpeg','Whisper','FIO','Linux LUKS','OpenVINO','Yocto']){
 const {data}=await sharp(fs.readFileSync(new URL(encodeURIComponent(name)+'.svg',dir))).resize(64,64,{fit:'contain',background:'#00000000'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let opaque=0,visible=0;
 for(let i=0;i<data.length;i+=4){if(data[i+3]<200)continue;opaque++;if((lum(data[i],data[i+1],data[i+2])+.05)/(bg+.05)>=3)visible++;}
 assert.ok(opaque>0&&visible/opaque>=.85,name+': '+Math.round(100*visible/opaque)+'% contrasting pixels');
 }
});
test('carousel does not dim, crop or invert brand artwork',()=>{
 const css=fs.readFileSync(new URL('../src/styles/portfolio.css',import.meta.url),'utf8');
 const rule=css.match(/\.tech-icon\s*\{([^}]+)\}/)?.[1]||'';
 assert.match(rule,/object-fit:\s*contain/);
 assert.match(rule,/filter:\s*none/);
 assert.doesNotMatch(rule,/brightness|invert|saturate/);
});
