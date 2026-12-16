'use strict';
/* Scroll-linked transforms are sampled by the browser. The page never captures the wheel. */
const journey=$('.journey'),stage=$('.stage'),world=$('.world'),space=$('.space');
const emblem=$('.emblem'),inside=$('.inside'),heroBottom=$('.hero-bottom');
const timelineSupported=typeof ViewTimeline!=='undefined'&&CSS.supports('animation-range: contain');
const timeline=timelineSupported?new ViewTimeline({subject:journey,axis:'block'}):null;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const rad=Math.PI/180;
const media=['compass','knot','book','blocks','city','chat','pen','family'];
const artTypes=['knot','lines','compass','book','brand','blocks','type','city','wire','chat','family','pen','compass','knot','book','type','blocks','city','brand','chat','lines','knot','pen','compass','family','blocks','book','city','type','knot','wire','compass','brand','chat','city'];
const light=new Set([1,3,7,9,13,16,19,21,23,26,29,30,34]);
function artwork(type,i){
  const card=el('div','poster'),pic=el('div','art '+(type==='brand'?'sign':type)+(light.has(i)?' paper':''));
  if(type==='type')pic.innerHTML='<b>C&C</b><b>C&C</b><b>C&C</b>';
  else if(type==='wire'||type==='lines'){
    const curves=Array.from({length:35},(_,n)=>type==='wire'
      ?'<ellipse cx="50" cy="50" rx="43" ry="15" transform="rotate('+n*5.15+' 50 50)"/>'
      :'<path d="M-5 '+(92-n*2)+'Q 24 '+(102-n*2.7)+' 51 '+(50-n*.9)+' T 105 '+(85-n*2.8)+'"/>').join('');
    pic.innerHTML='<svg viewBox="0 0 100 100">'+curves+'</svg>';
  }else{
    const img=el('img');img.alt='';img.draggable=false;
    if(type==='brand'){img.className='poster-bird';img.src='media/bird-chrome.png'}
    else img.src='media/'+type+'.png';
    pic.append(img);
  }
  if(!['type','lines','wire','brand'].includes(type)){
    pic.append(el('span','stamp',c.brand),el('span','index','0'+(media.indexOf(type)+1)+' / 08'));
  }
  card.append(pic);space.append(card);return card;
}
const posters=artTypes.map(artwork);
/* Coordinates describe an art-directed opening frame. Other poses are generated in 3D. */
const wide=[
 [34,34,10.4,-24,-26,14],[46,14,8.5,20,20,-28],[69,46,10.5,22,-24,18],[82,61,9.7,24,24,16],
 [13,60,10.4,-26,32,14],[23,72,7.3,14,30,-13],[58,71,7.2,-17,-36,8],[3,45,8,19,43,-17],
 [62,22,6.8,-25,27,30],[94,45,7,-14,34,12],[36,61,6.8,28,-20,-12],[72,70,6.8,-27,34,15],
 [2,78,10,17,-32,23],[99,75,12,-26,-30,-24],[27,0,9,-12,32,-35],[75,2,9,18,-20,12],
 [21,47,5.6,-14,25,-25],[55,27,4.2,22,-34,-16],[61,58,5.2,25,32,16],[44,71,4.6,-20,15,20]
];
const narrow=[
 [18,41,20,-24,-18,14],[64,15,16,25,28,-15],[83,54,22,15,-26,19],[94,70,14,25,-25,17],
 [6,60,17,-25,25,14],[23,70,12,30,25,12],[62,67,12,-21,-32,8],[4,31,12,24,15,12],
 [96,17,15,19,20,-12],[39,42,11,-18,34,17],[32,65,13,17,-18,-15],[99,41,13,24,-28,12],
 [17,6,12,-35,7,18],[19,51,10,-10,-20,8],[68,45,10,-20,18,24],[2,70,12,14,21,0]
];
let sceneAnimations=[],idle=[],inView=true;
function linkScene(target,frames){
  if(calm){Object.assign(target.style,Object.fromEntries(Object.entries(frames[0]).filter(([k])=>k!=='offset')));return}
  const animation=target.animate(frames,timeline?{
    timeline,rangeStart:'contain 0%',rangeEnd:'contain 100%',fill:'both',easing:'linear'
  }:{duration:1000,fill:'both'});
  if(!timeline)animation.pause();
  sceneAnimations.push(animation);
}
function idlePlay(){
  idle.forEach(a=>{if(inView&&!document.hidden&&!$('dialog[open]'))a.play();else a.pause()});
}
function scene(){
  const W=stage.clientWidth,H=stage.clientHeight,unit=Math.min(W,H*1.82);
  const portrait=W<=H, mobile=W<=740&&portrait;
  const start=mobile?narrow:wide;
  const tile=Math.round(Math.min(mobile?W*.32:W*.18,H*.4));
  const sizeGrid=Math.max(portrait?W*.29:W*.172,portrait?H*.216:H*.326);
  const radius=Math.min(W*(portrait?.339:.194),H*.369);
  const count=posters.length;
  sceneAnimations.forEach(a=>a.cancel());sceneAnimations=[];
  idle.forEach(a=>a.cancel());idle=[];
  space.style.setProperty('--tile',tile+'px');
  const indices=posters.map((_,i)=>(i*13)%count);
  [indices[4],indices[23]]=[indices[23],indices[4]];
  posters.forEach((card,i)=>{
    const shown=i<start.length;
    const [x,y,s,rz,ry,rx]=start[i%start.length];
    const col=indices[i]%7-3,row=Math.floor(indices[i]/7)-2;
    const frames=[];
    const near=shown&&[0,2,4,3,6,7,10].includes(i);
    const spread=(i*17%11)*.006;
    const angle=i*360/count;
    function frame(t){
      const orbit=(angle+350*t-58)*rad;
      const toRing=ease(clamp((t-.028-spread)/.32));
      const toGrid=ease(clamp((t-.456-(2-row)*.025)/.23));
      const shift=ease(clamp((t-.69)/.195));
      const turn=(-34+12*shift)*rad;
      const u=col*sizeGrid*1.055,v=row*sizeGrid*1.055;
      const gx=u*Math.cos(turn)-v*Math.sin(turn)-(portrait?0:W*.25*shift);
      const gy=(u*Math.sin(turn)+v*Math.cos(turn))*.76-(portrait?H*.229*shift:0);
      const tilt=(.24+Math.sin((t-.31)*10)*.17);
      const ringGrow=1+ease(clamp((t-.37)/.22))*.75;
      const z=radius*Math.cos(orbit)*ringGrow;
      const x0=shown?(x-50)*W/100:W*.76*Math.sin(orbit);
      const y0=shown?(y-50)*H/100:H*.81*Math.cos(orbit);
      const dx=mix(mix(x0,radius*Math.sin(orbit)*ringGrow,toRing),gx,toGrid);
      const dy=mix(mix(y0,z*tilt,toRing),gy,toGrid);
      const dz=mix(mix(0,z,toRing),0,toGrid);
      const a=mix(mix(rx,-tilt*55,toRing),0,toGrid);
      // Unwrapped headings avoid a full turn at the sign change.
      const initial=ry+360*Math.round((angle+115-ry)/360);
      const end=360*Math.round((angle+244)/360);
      const b=mix(mix(initial,angle+350*t+32,toRing),end,toGrid);
      const d=mix(mix(rz,0,toRing),turn/rad,toGrid);
      const dim=mix(mix(s*(mobile?W:unit)/100,radius*.644,toRing),sizeGrid,toGrid);
      const alpha=shown?mix(near?1:.8,1,toRing):clamp((t-.115-spread)/.15);
      frames.push({offset:t,opacity:alpha,transform:'translate3d('+dx.toFixed(2)+'px,'+dy.toFixed(2)+'px,'+dz.toFixed(2)+'px) rotateX('+a.toFixed(1)+'deg) rotateY('+b.toFixed(1)+'deg) scaleY('+mix(1,.76,toGrid).toFixed(3)+') rotateZ('+d.toFixed(1)+'deg) scale('+(dim/tile).toFixed(4)+')'});
    }
    if(!calm){for(let j=0;j<=54;j++)frame(j/60);frame(1)}
    else frame(0);

    linkScene(card,frames);
    if(!calm&&shown){
      const amp=near?9:15;
      const drift=card.firstChild.animate([
        {transform:'translate(-10%,-9%) rotateY(-12deg) rotate('+(-amp)+'deg) scale(.9)'},
        {transform:'translate(11%,9%) rotateY(13deg) rotate('+amp+'deg) scale(1.09)'}
      ],{delay:-i*2230,duration:3100+i%6*390,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
      idle.push(drift);
    }
  });
  if(calm)return;
  linkScene(emblem,[
    {offset:0,opacity:1,transform:'translate(-50%,-50%) scale(1)'},
    {offset:.06,opacity:1,transform:'translate(-50%,-50%) scale(1.1)'},
    {offset:.225,opacity:0,transform:'translate(-50%,-50%) scale(.12) rotate(-32deg)'},{offset:1,opacity:0}]);
  linkScene(heroBottom,[{offset:0,opacity:1,transform:'none',visibility:'visible'},{offset:.106,opacity:0,transform:'translateY(60px)',visibility:'hidden'},{offset:1,opacity:0,visibility:'hidden'}]);
  $$('.headline .char').forEach((ch,i,all)=>{
    const end=.085+.12*(1-i/all.length);
    linkScene(ch,[{offset:0,opacity:1,transform:'none'},{offset:end-.084,opacity:1,transform:'none'},{offset:end,opacity:0,transform:'translateY(.6em) scaleY(1.28)'},{offset:1,opacity:0}]);
  });
  linkScene(world,[{offset:0,transform:'none'},{offset:.697,transform:'none'},{offset:.89,transform:portrait?'translateY(-49%)':'translateX(-50%)'},{offset:1,transform:portrait?'translateY(-49%)':'translateX(-50%)'}]);
  linkScene(space,[{offset:0,transform:'none'},{offset:.697,transform:'none'},{offset:.89,transform:portrait?'translateY(49%)':'translateX(50%)'},{offset:1,transform:portrait?'translateY(49%)':'translateX(50%)'}]);
  const translate=portrait?'none':'translateY(-50%)';
  linkScene(inside,[{offset:0,opacity:0,visibility:'hidden',transform:translate},{offset:.788,opacity:0,visibility:'hidden',transform:portrait?'translateY(42px)':'translate(6vw,-50%)'},{offset:.888,opacity:1,visibility:'visible',transform:translate},{offset:1,opacity:1,visibility:'visible',transform:translate}]);
  idle.push($('img',emblem).animate([{transform:'translateY(2%) rotate(-3deg)'},{transform:'translateY(-3%) rotate(2deg)'}],{duration:4200,easing:'ease-in-out',iterations:Infinity,direction:'alternate'}));
  idlePlay();
}
if(calm){
  journey.after(inside);inside.id='inside';$('.intro-anchor').remove();
}else{
  const header=$('.headline');
  header.setAttribute('aria-label',[c.heroA,c.heroB,c.heroC,c.heroD].join(' '));
  $$('.headline [data-t]').forEach((part,j)=>{
    part.setAttribute('aria-hidden','true');
    part.replaceChildren(...Array.from(part.textContent,(letter,i)=>{
      const ch=el('span','char',letter===' '?'\u00a0':letter);
      ch.replaceChildren(el('span','glyph',ch.textContent));ch.firstChild.classList.add('char-in');ch.style.setProperty('--i',i+j*3);return ch;
    }));
  });
  // Parentheses leave with the last word.
  const roll=$('.roll');
  roll.firstChild.replaceWith(el('span','char','('));roll.lastChild.replaceWith(el('span','char',')'));
  const word=$('.roll [data-t]');
  setInterval(()=>{
    if(!inView||document.hidden||$('dialog[open]'))return;
    [...word.children].forEach((ch,i)=>{
      const letter=ch.firstElementChild;
      letter.animate([{transform:'translateY(0)'},{opacity:0,transform:'translateY(-.4em)',offset:.44},{opacity:0,transform:'translateY(.5em)',offset:.45},{opacity:1,transform:'translateY(0)'}],{delay:i*55,duration:540,easing:'ease-in-out'});
    });
  },7000);
}
scene();
let lastSize=[stage.clientWidth,stage.clientHeight];
new ResizeObserver(([e])=>{
  const {width,height}=e.contentRect;
  if(Math.abs(lastSize[0]-width)<1&&Math.abs(lastSize[1]-height)<1)return;
  lastSize=[width,height];scene();
}).observe(stage);
const bar=$('.bar');
if(!calm){
  const stopIdle=new IntersectionObserver(([e])=>{
    inView=e.isIntersecting;idlePlay();
    space.classList.toggle('aligned',!inView);
  },{rootMargin:'0px'});
  const marker=el('div');marker.style.cssText='position:absolute;inset:0 0 auto;height:104svh;pointer-events:none';
  journey.append(marker);stopIdle.observe(marker);
  document.addEventListener('visibilitychange',idlePlay);
  $$('dialog').forEach(d=>d.addEventListener('toggle',idlePlay));
  if(!timeline){
    const fallback=new IntersectionObserver(([e])=>{
      const p=clamp(-e.boundingClientRect.top/(e.boundingClientRect.height-innerHeight));
      sceneAnimations.forEach(a=>a.currentTime=1000*p);
    },{rootMargin:'0px 0px 15000px 0px',threshold:Array.from({length:851},(_,i)=>i/850)});
    fallback.observe(journey);
  }
  const reveal=new IntersectionObserver(entries=>entries.forEach(e=>{
    if(!e.isIntersecting)return;
    const node=e.target;
    node.animate([{opacity:0,transform:'translateY(45px)'},{opacity:1,transform:'none'}],{duration:840,easing:'cubic-bezier(.15,.72,.24,1)'});
    reveal.unobserve(node);
  }),{threshold:.18});
  $$('.appear').forEach(t=>reveal.observe(t));
  if(timeline){
    $$('.fan img').forEach((img,i)=>{
      const angle=[-12,12,0,0][i],end=[-18,18,-8,3][i],x=[-44,44,-18,6][i];
      img.animate([{transform:'translateY(2%) rotate('+angle/4+'deg) scale(.75)'},{transform:'translateX('+x[i]+'%) rotate('+end+'deg)',offset:.38},{transform:'translateX('+x[i]*.66+'%) rotate('+angle+'deg)'}],{timeline:new ViewTimeline({subject:$('.course')}),fill:'both'});
    });
  }
}
// Discrete progress boundaries for the interactive scenes. Buttons always work as well.
const stageSettings=[['.demo',3,showStep],['.course',4,showTopic],['.week',7,showDay]];
const desktop=matchMedia('(min-width:741px) and (min-height:571px)');
function bindStages(){
  $$('.sector').forEach(e=>e.remove());
  if(!desktop.matches||calm)return;
  stageSettings.forEach(([selector,n,select])=>{
    const host=$(selector);
    let current=-1;
    const io=new IntersectionObserver(entries=>{
      const entry=entries.find(e=>e.isIntersecting);
      if(!entry)return;
      const index=Number(entry.target.dataset.index);
      if(current!==index){current=index;select(index)}
    },{rootMargin:'-49% 0px -49% 0px'});
    for(let i=0;i<n;i++){
      const zone=el('div','sector');zone.dataset.index=i;
      const pos=j=>'calc('+(j/n*100)+'% + '+(50-j/n*100)+'svh)';
      zone.style.cssText='position:absolute;left:0;width:1px;pointer-events:none;top:'+(i?pos(i):'0')+';bottom:'+(i===n-1?'0':pos(n-i-1));
      host.append(zone);io.observe(zone);
    }
  });
}
bindStages();desktop.addEventListener('change',bindStages);
// Direction is used only for the discrete header state, never for scrubbing.
let boundary=0;
document.addEventListener('scroll',()=>{
  const pos=window.scrollY;
  if(Math.abs(pos-boundary)<24&&pos>80)return;
  bar.classList.toggle('away',pos>boundary&&pos>80&&menu.hidden);
  boundary=pos;
},{passive:true});
