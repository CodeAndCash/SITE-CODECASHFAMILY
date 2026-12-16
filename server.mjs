import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes, scrypt, timingSafeEqual, createHash} from 'node:crypto';
import {promisify} from 'node:util';

const dir=path.dirname(fileURLToPath(import.meta.url));
const port=Number(process.env.PORT||4173), host=process.env.HOST||'127.0.0.1';
const local=host==='127.0.0.1';
const data=path.resolve(process.env.DATA_DIR||path.join(dir,'data'));
const publicRoot=path.join(dir,'public');
if(data.startsWith(publicRoot))throw Error('DATA_DIR must be outside public');
fs.mkdirSync(data,{recursive:true});
const userFile=path.join(data,'account.json'),countsFile=path.join(data,'counts.json');
const defaults=path.join(publicRoot,'content.js');
const contentFile=process.env.DATA_DIR?path.join(data,'content.js'):defaults;
const schema=JSON.parse(fs.readFileSync(path.join(dir,'admin/schema.json'),'utf8'));
const keys=Object.values(schema).flatMap(Object.keys);
const load=p=>fs.readFileSync(p,'utf8');
const read=()=>JSON.parse(load(contentFile).trim().slice('window.CC = '.length,-1));
const version=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const store=(file,value)=>{
  const temp=file+'.'+randomBytes(8).toString('hex')+'.tmp';
  fs.writeFileSync(temp,value,{mode:0o600});fs.renameSync(temp,file);
};
if(!fs.existsSync(contentFile))store(contentFile,load(defaults));
const initialPassword=process.env.ADMIN_PASSWORD;
const hash=async(p,s)=>Buffer.from(await promisify(scrypt)(p,s,64)).toString('hex');
async function newAccount(p){
  const salt=randomBytes(24).toString('hex');
  const account={salt,hash:await hash(p,salt)};
  fs.writeFileSync(userFile,JSON.stringify(account),{flag:'wx',mode:0o600});
}
if(!fs.existsSync(userFile)&&initialPassword){
  if(initialPassword.length<12)throw Error('ADMIN_PASSWORD must have at least 12 characters');
  await newAccount(initialPassword);
}
if(!local&&!fs.existsSync(userFile))throw Error('Set ADMIN_PASSWORD before public deployment.');
const sessions=new Map(),attempts=new Map(),hits=fs.existsSync(countsFile)?JSON.parse(load(countsFile)):{};
let dirty=false;
const flush=()=>{if(dirty){store(countsFile,JSON.stringify(hits));dirty=false}};
setInterval(()=>{
 flush();
 for(const [k,v] of sessions)if(v<Date.now())sessions.delete(k);
 for(const [k,v] of attempts)if(v.time<Date.now())attempts.delete(k);
},10000).unref();
process.on('exit',flush);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.mp4':'video/mp4','.woff':'font/woff','.txt':'text/plain; charset=utf-8'};
const pages={'/':'public/index.html','/index.html':'public/index.html','/main.js':'public/main.js','/motion.js':'public/motion.js','/content.js':contentFile,'/style.css':'public/style.css','/admin':'admin/index.html','/admin/':'admin/index.html','/admin/panel.js':'admin/panel.js','/admin/admin.css':'admin/admin.css'};
function validate(value){
 if(!value||typeof value!=='object'||Object.keys(value).length!==keys.length)return false;
 for(const k of keys){
   const v=value[k];
   if(typeof v!=='string'||v.length>(k.startsWith('url')?2000:1000))return false;
   if(!v.trim()&&!/^(url(Conditions|Header|Offer|Footer|Extra1|Extra2)|extra1|extra2)$/.test(k))return false;
   if(k.startsWith('url')&&v){
     try{const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||/\s/.test(v))return false}catch{return false}
   }
 }
 return [1,2].every(i=>Boolean(value['extra'+i])===Boolean(value['urlExtra'+i]));
}
async function body(req){
 let buf='',len=0;req.setEncoding('utf8');
 for await(const part of req){len+=part.length;if(len>150000)throw Error('size');buf+=part}
 return buf;
}
const sendFile=(req,res,p)=>{
 const stat=fs.statSync(p,{throwIfNoEntry:false});
 if(!stat?.isFile()){res.writeHead(404);res.end();return}
 const ext=path.extname(p);
 res.setHeader('Content-Type',mime[ext]||'application/octet-stream');
 if(p.startsWith(path.join(publicRoot,'media')))res.setHeader('Cache-Control','public,max-age=86400');
 res.setHeader('Accept-Ranges','bytes');
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 let start=0,end=stat.size-1;
 if(range){
   start=Number(range[1]);end=range[2]?Math.min(+range[2],end):end;
   if(start>end){res.writeHead(416);res.end();return}
   res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+stat.size);
 }
 res.setHeader('Content-Length',end-start+1);
 res.writeHead(range?206:200);
 if(req.method==='HEAD'){res.end();return}
 const stream=fs.createReadStream(p,{start,end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
};
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'; object-src 'none'");
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Content-Type-Options','nosniff');
 function reply(code,json={}){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(json))}
 try{
   if(local&&!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))return reply(403);
   const p=new URL(req.url,'http://localhost').pathname;
   if(!p.startsWith('/api/')){
     if(!['GET','HEAD'].includes(req.method))return reply(405);
     if(Object.hasOwn(pages,p))return sendFile(req,res,path.resolve(dir,pages[p]));
     if(/^\/media\/[\w-]+\.(svg|png|woff|txt|mp4)$/.test(p))return sendFile(req,res,path.join(publicRoot,p.slice(1)));
     return reply(404);
   }
   const cookie=req.headers.cookie?.match(/(?:^|; *)cc_sid=([a-f0-9]{64})/)?.[1];
   const logged=!!cookie&&sessions.get(cookie)>Date.now();
   const setup=local&&!fs.existsSync(userFile);
   if(req.method==='GET'){
     if(p==='/api/status')return reply(200,{logged,setup});
     if(!logged)return reply(401);
     if(p==='/api/editor'){const content=read();return reply(200,{schema,content,version:version(content),hits})}
     return reply(404);
   }
   const origin=(local?'http://':'https://')+req.headers.host;
   if(req.method!=='POST'||req.headers.origin!==origin)return reply(403);
   if(p==='/api/hit'){
     const key=await body(req);
     if(['Header','Offer','Footer','urlChannel','urlSupport','urlBot','urlExtra1','urlExtra2'].includes(key)){
       hits[key]=(hits[key]||0)+1;dirty=true;
     }
     return reply(200);
   }
   if(req.headers['content-type']!=='application/json')return reply(415);
   const input=JSON.parse(await body(req));
   if(p==='/api/login'||p==='/api/setup'){
     const ip=req.socket.remoteAddress,now=Date.now();
     let limit=attempts.get(ip);
     if(!limit||limit.time<now){limit={time:now+60000,count:0};attempts.set(ip,limit)}
     if(++limit.count>8)return reply(429);
     const pass=input.password;
     if(typeof pass!=='string'||pass.length<12||pass.length>256)return reply(400);
     if(p==='/api/setup'){
       if(!setup)return reply(403);
       await newAccount(pass);
     }else{
       if(setup)return reply(403);
       const account=JSON.parse(load(userFile));
       const result=await hash(pass,account.salt);
       if(!timingSafeEqual(Buffer.from(result),Buffer.from(account.hash)))return reply(401);
     }
     attempts.delete(ip);
     const token=randomBytes(32).toString('hex');sessions.set(token,Date.now()+8*3600*1000);
     res.setHeader('Set-Cookie','cc_sid='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800'+(local?'':'; Secure'));
     return reply(200);
   }
   if(!logged)return reply(401);
   if(p==='/api/logout'){
     sessions.delete(cookie);res.setHeader('Set-Cookie','cc_sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return reply(200);
   }
   if(p==='/api/save'){
     if(!validate(input.content))return reply(422);
     if(input.version!==version(read()))return reply(409);
     store(path.join(data,'previous.js'),load(contentFile));
     store(contentFile,'window.CC = '+JSON.stringify(input.content,null,2)+';\n');
     return reply(200,{version:version(input.content)});
   }
   reply(404);
 }catch(e){if(!res.headersSent)reply(e instanceof SyntaxError?400:500);else res.end()}
});
server.listen(port,host,()=>console.log('C&C Family   http://'+host+':'+port+'   /admin'));
