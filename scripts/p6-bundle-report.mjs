import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join,relative} from 'node:path';
import {gzipSync} from 'node:zlib';
const root='.next/static';
function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(dir,e.name)):[join(dir,e.name)]);}
const assets=walk(root).filter(p=>/\.(js|css|woff2)$/.test(p)).map(p=>({file:relative(root,p),bytes:statSync(p).size,gzipBytes:gzipSync(readFileSync(p)).length}));
const totals={};
for(const a of assets){const kind=a.file.split('.').at(-1);const t=totals[kind]??={count:0,bytes:0,gzipBytes:0};t.count++;t.bytes+=a.bytes;t.gzipBytes+=a.gzipBytes;}
if(!totals.js?.count)throw new Error('No production JS assets found');
console.log(JSON.stringify({scope:'All emitted static assets, not per-route transferred bytes',totals,largest:assets.sort((a,b)=>b.bytes-a.bytes).slice(0,20)},null,2));
