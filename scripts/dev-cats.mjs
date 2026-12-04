import {execFile} from 'node:child_process';
import {watch} from 'node:fs';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

const run=promisify(execFile),root=fileURLToPath(new URL('../',import.meta.url));
const dist=path.join(root,'cats-dist'),port=Number(process.env.PORT||4174);
if (!Number.isInteger(port)||port<1||port>65535) throw Error('PORT must be a TCP port number.');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml'};
const clients=new Set();
let snapshot=new Map(),revision=0,building=false,dirty=false,debounce;

async function collect(directory=dist, files=new Map()){
 for(const entry of await readdir(directory,{withFileTypes:true})){
  const file=path.join(directory,entry.name);
  if(entry.isDirectory()) await collect(file,files);
  else if(entry.isFile()) files.set('/'+path.relative(dist,file).split(path.sep).join('/'),await readFile(file));
 }
 return files;
}

async function rebuild(){
 if(building){dirty=true;return}
 building=true;
 try{
  await run(process.execPath,['scripts/build-cats.mjs'],{cwd:root});
  snapshot=await collect();
  revision++;
  for(const res of clients)res.write('data: '+revision+'\n\n');
  console.log('Cats Lab built, revision '+revision);
 }catch(error){
  console.error(error.stderr||error.message);
  if(!snapshot.size)throw error;
 }finally{
  building=false;
  if(dirty){dirty=false;void rebuild();}
 }
}
await rebuild();

function changed(){
 clearTimeout(debounce);debounce=setTimeout(()=>void rebuild(),100);
}
for(const [directory,pattern] of [
 ['scripts',/^(?:build-cats|cats-content|projects)\.mjs$/],['content',/^cats/],['public',/^site\.css$/],
 ['public/brand',/^rpi-white\.svg$/],
 ['public/portraits',/\.webp$/],['src/web',/^(?:theme|scene|proof-layout|rules|logic|formula|equation-search|problems)\.js$/],['src/cats',/.*/],
])watch(path.join(root,directory),(_event,file)=>{if(!file||pattern.test(file))changed()});

const reload='<script>(()=>{const revision='+ 'REVISION' +';const changes=new EventSource("/__cats_reload");changes.onmessage=e=>{if(Number(e.data)!==revision){changes.close();location.reload()}}})()</script>';
createServer((req,res)=>{
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))return res.writeHead(403).end();
 if(req.method!=='GET'&&req.method!=='HEAD')return res.writeHead(405,{Allow:'GET, HEAD'}).end();
 let pathname;
 try{pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}catch{return res.writeHead(400).end()}
 if(pathname==='/__cats_reload' && req.method==='GET'){
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive'});
  res.write('data: '+revision+'\n\n');
  clients.add(res);res.on('close',()=>clients.delete(res));return;
 }
 if(!pathname.endsWith('/') && snapshot.has(pathname+'/index.html')){
  return res.writeHead(308,{Location:encodeURI(pathname)+'/'}).end();
 }
 const file=pathname.endsWith('/')?pathname+'index.html':pathname;
 let body=snapshot.get(file);
 if(!body)return res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}).end('Not found');
 const extension=path.extname(file);
 if(extension==='.html')body=Buffer.from(body.toString('utf8').replace('</body>',()=>reload.replace('REVISION',String(revision))+'</body>'));
 res.writeHead(200,{'Content-Type':mime[extension]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 res.end(req.method==='HEAD'?undefined:body);
}).listen(port,'127.0.0.1',()=>console.log('Cats Lab · http://127.0.0.1:'+port+'/ (live reload)'));
