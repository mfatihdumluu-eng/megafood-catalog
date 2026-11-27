import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {inflateRawSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const base=fileURLToPath(new URL('./',import.meta.url));
const dir=path.join(base,'release-v20');
const parts=(await fs.readdir(dir)).filter(n=>/^part-\d+\.txt$/.test(n)).sort();
if(parts.length!==11)throw Error('Incomplete release package');
const entries=JSON.parse((await Promise.all(parts.map(n=>fs.readFile(path.join(dir,n),'utf8')))).join(''));
if(entries.length!==39)throw Error('Incomplete site files');
const files=new Map();
for(const e of entries){if(!e.name.startsWith('site/')||e.name.includes('..'))throw Error('Invalid entry');const raw=Buffer.from(e.b64,'base64');const out=e.method===8?inflateRawSync(raw):e.method===0?raw:null;if(!out||out.length!==e.uncompressed)throw Error('Corrupt entry '+e.name);files.set('/'+e.name.slice(5),out)}
const expected={'/index.html':'ab99364923157dbc27a68a38ec00bb27fdf7ba08816054463d99245131a5e6b9','/modern.css':'bc19316fd9e3f19de7137688c8c7e204c7eadc1b97158c1e75c786779947ade5','/app.js':'221e267ef0cc7a377aed0dad53db6d1731791fc7c1ad92b2b8b1990112604546','/assets/studio-hero.webp':'787ac40435107ec7461168988ef5ffe53e03971c6dc66795f962b5cc585c951d','/assets/category-world.webp':'2e30d7816b6516d350ddef57c1f4e3a977e31f4e597d7694f8caadba87626e01','/products.json':'2063e3b68d2a1f0393c493610137bccdc299f215f7f85d471b8e707ce1cf08c3'};
for(const [name,hash] of Object.entries(expected))if(createHash('sha256').update(files.get(name)).digest('hex')!==hash)throw Error('Original hash mismatch: '+name);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpeg':'image/jpeg','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
http.createServer((req,res)=>{try{if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'});return res.end()}let pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(pathname==='/health'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({ok:true,release:'v20-original-package',files:files.size,hashesVerified:6}))}if(pathname==='/')pathname='/index.html';const data=files.get(pathname);if(!data){res.writeHead(404);return res.end('File not found')}res.writeHead(200,{'Content-Type':mime[path.extname(pathname)]||'application/octet-stream','Cache-Control':'no-cache','Content-Length':data.length});res.end(req.method==='HEAD'?undefined:data)}catch(e){res.writeHead(400);res.end('Bad request')}}).listen(Number(process.env.PORT||8080),'0.0.0.0',()=>console.log('Megafood original package verified; '+files.size+' files ready'));
