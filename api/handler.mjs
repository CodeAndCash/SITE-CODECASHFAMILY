import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import defaults from '../lib/defaults.mjs';
import schema from '../lib/schema.mjs';
const keys=Object.values(schema).flatMap(Object.keys);
const version=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const eq=(a,b)=>{a=Buffer.from(a);b=Buffer.from(b);return a.length===b.length&&timingSafeEqual(a,b)};
const password=()=>process.env.ADMIN_PASSWORD||'';
const configured=()=>!!(process.env.UPSTASH_REDIS_REST_URL&&process.env.UPSTASH_REDIS_REST_TOKEN);
async function redis(...args){const r=await fetch(process.env.UPSTASH_REDIS_REST_URL,{method:'POST',headers:{Authorization:'Bearer '+process.env.UPSTASH_REDIS_REST_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(args)});const j=await r.json();if(!r.ok||j.error)throw Error('Storage unavailable');return j.result}
async function read(){if(!configured())return defaults;const v=await redis('GET','cc:content');return v?JSON.parse(v):defaults}
const sign=s=>createHmac('sha256',password()).update(s).digest('hex');
function validate(value){if(!value||typeof value!=='object'||Object.keys(value).length!==keys.length)return false;for(const k of keys){const v=value[k];if(typeof v!=='string'||v.length>(k.startsWith('url')?2000:1000))return false;if(!v.trim()&&!/^(url(Conditions|Header|Offer|Footer|Extra1|Extra2)|extra1|extra2)$/.test(k))return false;if(k.startsWith('url')&&v){try{const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||/\s/.test(v))return false}catch{return false}}}return [1,2].every(i=>Boolean(value['extra'+i])===Boolean(value['urlExtra'+i]));}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const reply=(status,data={})=>res.status(status).json(data);
 const action=req.query.action;
 try{
 if(action==='content'&&req.method==='GET'){let content=defaults;try{content=await read()}catch(e){console.error(e)}res.setHeader('Content-Type','application/javascript; charset=utf-8');return res.status(200).send('window.CC = '+JSON.stringify(content)+';');}
 const token=req.headers.cookie?.match(/(?:^|; *)cc_sid=(\d+\.[a-f0-9]{64})/)?.[1];const [expiry,sig]=(token||'').split('.');const logged=!!(password().length>=12&&sig&&Number(expiry)>Date.now()&&eq(sig,sign(expiry)));
 if(req.method==='GET'){if(action==='status')return reply(200,{logged,setup:false});if(!logged)return reply(401);if(action==='editor'){const content=await read();const raw=configured()?await redis('HGETALL','cc:hits'):[];const hits={};for(let i=0;i<(raw||[]).length;i+=2)hits[raw[i]]=Number(raw[i+1]);return reply(200,{schema,content,version:version(content),hits});}return reply(404)}
 if(req.method!=='POST'||req.headers.origin!=='https://'+req.headers.host)return reply(403);
 if(action==='hit'){const key=typeof req.body==='string'?req.body:'';if(configured()&&['Header','Offer','Footer','urlChannel','urlSupport','urlBot','urlExtra1','urlExtra2'].includes(key))await redis('HINCRBY','cc:hits',key,1);return reply(200)}
 const input=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
 if(action==='login'){if(password().length<12)return reply(503);if(!configured())return reply(503);const ip=(req.headers['x-forwarded-for']||'unknown').split(',')[0];const k='cc:attempt:'+createHash('sha256').update(ip).digest('hex');const n=await redis('EVAL',"local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",1,k);if(n>8)return reply(429);if(typeof input.password!=='string'||!eq(input.password,password()))return reply(401);await redis('DEL',k);const exp=String(Date.now()+28800000);res.setHeader('Set-Cookie','cc_sid='+exp+'.'+sign(exp)+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800');return reply(200)}
 if(!logged)return reply(401);
 if(action==='logout'){res.setHeader('Set-Cookie','cc_sid=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0');return reply(200)}
 if(action==='save'){if(!configured())return reply(503);if(!validate(input.content))return reply(422);const old=await redis('GET','cc:content');const current=old?JSON.parse(old):defaults;if(input.version!==version(current))return reply(409);const ok=await redis('EVAL',"local v=redis.call('GET',KEYS[1]); if (v or '')~=ARGV[1] then return 0 end; redis.call('SET',KEYS[1],ARGV[2]); return 1",1,'cc:content',old||'',JSON.stringify(input.content));return ok?reply(200,{version:version(input.content)}):reply(409)}
 return reply(404);
 }catch(e){console.error(e);return reply(e instanceof SyntaxError?400:500)}
}
