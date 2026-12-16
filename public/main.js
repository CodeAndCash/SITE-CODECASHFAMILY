'use strict';
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const isPreview = location.search === '?preview' && window.parent !== window && location.protocol !== 'file:';
const c = (isPreview && JSON.parse(sessionStorage.getItem('cc-preview') || 'null')) || window.CC;
const arrow = '<svg aria-hidden="true"><use href="#arrow"/></svg>';
const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const el = (tag, cls, txt) => {
  const item=document.createElement(tag);
  if(cls) item.className=cls;
  if(txt!==undefined) item.textContent=txt;
  return item;
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let calm = reduced.matches;
try { calm = sessionStorage.getItem('cc-motion') === 'off' || calm; } catch {}
document.documentElement.classList.toggle('calm', calm);
document.title=c.title;
$('.brand').setAttribute('aria-label',c.brand+' · На главную');
$('meta[name=description]').content=c.description;
$$('[data-t]').forEach(node=>node.textContent=c[node.dataset.t]);

function addLink(root,label,href,symbol=''){
  const link=el('a');
  if(symbol) link.innerHTML=icon(symbol);
  link.append(el('span','',label));
  if(href.startsWith('#'))link.href=href;
  else link.dataset.url=href;
  root.append(link);
  return link;
}
const contacts=[['channel','urlChannel','telegram'],['support','urlSupport','headset'],['bot','urlBot','arrow'],['extra1','urlExtra1','arrow'],['extra2','urlExtra2','arrow']];
for(const [label,key,symbol] of contacts) if(c[key] && c[label]) addLink($('.links'),c[label],key,symbol);
const menu=$('#menu'),burger=$('.burger');
['inside','demo','course','faq'].forEach((id,i)=>{
  const label=c['nav'+(i+1)];
  addLink($('.bar nav'),label,'#'+id);
  addLink(menu,label,'#'+id).insertAdjacentHTML('beforeend',arrow);
});
for(const [label,key] of contacts.slice(0,2))addLink(menu,c[label],key).insertAdjacentHTML('beforeend',arrow);
$$('.bar nav a, .help').forEach(node=>{
  const span=el('span','flip',node.textContent);
  span.dataset.alt=span.textContent;span.setAttribute('aria-hidden','true');
  node.setAttribute('aria-label',node.textContent);node.replaceChildren(span);
});
function toggleNav(on){
  menu.hidden=!on;burger.setAttribute('aria-expanded',on);
  if(on) pop(menu);
}
burger.onclick=()=>toggleNav(menu.hidden);
document.addEventListener('click',e=>{if(!menu.hidden&&!burger.contains(e.target))toggleNav(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){toggleNav(false);burger.focus()}});
document.addEventListener('focusin',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!burger.contains(e.target))toggleNav(false)});
$$('[data-cta]').forEach(a=>{
  const key='url'+a.dataset.cta;
  if(c[key]||c.urlConditions)a.dataset.url=c[key]?key:'urlConditions';
  else{
    a.href='#details';a.setAttribute('aria-haspopup','dialog');
    a.onclick=e=>{e.preventDefault();openModal($('#details'))};
  }
  a.append(el('span','',c.conditions));a.insertAdjacentHTML('beforeend',arrow);
});
$$('[data-url]').forEach(a=>{
  const url=c[a.dataset.url];
  if(!url){a.hidden=true;return}
  a.href=url;
  if(!url.startsWith('#')){a.target='_blank';a.rel='noopener noreferrer'}
});
document.addEventListener('click',e=>{
  const a=e.target.closest('a[data-cta], a[data-url]');
  if(!a)return;
  if(isPreview){if(a.dataset.url)e.preventDefault();return}
  const place=a.dataset.cta||a.dataset.url;
  if(/^https?:$/.test(location.protocol)&&navigator.sendBeacon)navigator.sendBeacon('/api/hit',place);
});
function pop(node){
  if(!calm)node.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.18,.72,.15,1)'});
}
function controls(node,labels,handler){
  return labels.map((label,i)=>{
    const b=el('button','',label);b.onclick=()=>handler(i);node.append(b);return b;
  });
}
function active(buttons,i){
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
}
let niche=0, step=-1;
const cases=controls($('.niches'),[0,1,2].map(n=>c['case'+n+'0']),selectCase);
const steps=controls($('.steps'),['','',''],showStep);
steps.forEach((b,i)=>b.setAttribute('aria-label',[c.searchTitle,c.clientTitle,c.messageTitle][i]));
function selectCase(i){
  niche=i;
  const field=j=>c['case'+niche+j];
  active(cases,i);
  $('.case-name').textContent=field(1);
  $('.case-info').textContent=c.city+' / '+field(1);
  $('.customer-name').textContent=field(2);
  $('.check-text').textContent=field(3);
  $('.pitch').textContent=field(4);
  $('blockquote').textContent=field(5);
  showStep(0,true);
}
function showStep(i,force=false){
  if(i===step&&!force)return;
  step=i;active(steps,i);
  $$('.page').forEach((p,j)=>p.hidden=j!==i);
  $('.advance').textContent=[c.find,c.suggest,c.restart][i];
  pop($('.mini-pages'));updateVideo();
}
$('.advance').onclick=()=>showStep((step+1)%3);

const topics=[1,2,3,4].map(i=>{
  const box=el('div','topic'),b=el('button'),p=el('p','',c['learn'+i]);
  b.append(el('small','','0'+i),el('span','',c['course'+i]));
  b.insertAdjacentHTML('beforeend',arrow);
  p.id='learn'+i;b.setAttribute('aria-controls',p.id);b.onclick=()=>showTopic(i-1);
  box.append(b,p);$('#topics').append(box);return {p,b};
});
function showTopic(i){
  topics.forEach(({p,b},n)=>{
    b.setAttribute('aria-expanded',i===n);
    p.hidden=i!==n;if(!p.hidden)pop(p);
  });
}
function films(root,media){
  return media.map(name=>{
    const v=el('video','loop');v.muted=true;v.defaultMuted=true;v.loop=true;v.playsInline=true;v.preload='none';
    v.dataset.media=name;v.poster='media/'+name+'.png';v.hidden=true;v.setAttribute('aria-hidden','true');
    root.append(v);return v;
  });
}
const dayVideos=films($('.day-story .film'),['compass','blocks','city','city','pen','chat','knot']);
const days=controls($('.day-list'),dayVideos.map((_,i)=>c['day'+i]),showDay);
days.forEach((b,i)=>{
  b.setAttribute('aria-label','День '+(i+1)+'. '+c['day'+i]);b.dataset.day='0'+(i+1);
  const title=el('span','',b.textContent), a=el('i');a.innerHTML=arrow;b.replaceChildren(a,title);
});
function showDay(i){
  active(days,i);
  dayVideos.forEach((v,n)=>v.hidden=n!==i);
  $('.day-caption small').textContent='День '+(i+1)+' / '+c['day'+i];
  $('.day-caption p').textContent=c['task'+i];
  pop($('.day-caption'));pop(dayVideos[i]);updateVideo();
}
const toolsVideos=films($('.tool-visual .film'),['pen','book','blocks','chat']);
const toolButtons=controls($('.toolkit'),[1,2,3,4].map(i=>c['tool'+i]),showTool);
function showTool(i){
  active(toolButtons,i);
  toolsVideos.forEach((v,n)=>v.hidden=n!==i);
  $('.tool-visual p').textContent=c['toolText'+(i+1)];pop($('.tool-visual'));updateVideo();
}
for(let i=0;i<6;i++){
  const item=el('details');item.name='faq';
  const p=el('p','',c['a'+i]);
  item.append(el('summary','',c['q'+i]),p);item.ontoggle=()=>{if(item.open)pop(p)};
  $('.questions').append(item);
}
const visibleVideos=new Map(),loops=$$('.loop');
let playing;
function updateVideo(){
  const next=calm||document.hidden||$('dialog[open]')?null:
    loops.filter(v=>!v.closest('[hidden]')&&visibleVideos.get(v)>0.1)
     .sort((a,b)=>visibleVideos.get(b)-visibleVideos.get(a))[0];
  if(playing===next)return;
  if(playing)playing.pause();
  playing=next;
  if(playing){
    if(!playing.hasAttribute('src'))playing.src='media/'+playing.dataset.media+'.mp4';
    playing.play().catch(()=>{});
  }
}
const mediaObserver=new IntersectionObserver(entries=>{
  entries.forEach(e=>visibleVideos.set(e.target,e.intersectionRatio));updateVideo();
},{threshold:[0,.11,.4,.7,1]});
loops.forEach(v=>mediaObserver.observe(v));
document.addEventListener('visibilitychange',updateVideo);
selectCase(0);showDay(0);showTool(0);showTopic(0);
const tour=$('#video video');
tour.addEventListener('ended',()=>{tour.currentTime=0});
function openModal(d){
  d.showModal();updateVideo();pop(d);
}
$('.tour').onclick=()=>{openModal($('#video'));tour.currentTime=0;tour.play().catch(()=>{})};
$$('dialog').forEach(d=>{
  $('.close',d).onclick=()=>d.close();
  d.addEventListener('click',e=>{if(e.target===d&&e.target.id==='video')d.close()});
  d.onclose=()=>{tour.pause();updateVideo()};
});
const motionBtn=$('.motion-control');
motionBtn.textContent=calm?'Включить анимацию':'Отключить анимацию';
motionBtn.hidden=reduced.matches;
motionBtn.onclick=()=>{
  try{sessionStorage.setItem('cc-motion',calm?'on':'off');location.reload()}catch{motionBtn.textContent='Измени настройки движения в браузере'}
};
reduced.addEventListener('change',()=>location.reload());
const giant=$('.giant');
function fitBrand(){
  giant.style.fontSize=Math.min(innerWidth*.145,320)*Math.min(1,10/c.brand.length)+'px';
}
fitBrand();window.addEventListener('resize',fitBrand);
