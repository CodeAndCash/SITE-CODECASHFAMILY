'use strict';
const $=s=>document.querySelector(s);
const el=(tag,txt='')=>{const n=document.createElement(tag);n.textContent=txt;return n};
const gate=$('#gate'),form=$('#content'),select=$('select'),dialog=$('dialog');
let setup=false,saved={},draft={},schema,groups,revision,index=0,dirty=false;
const optional=/^(url(Conditions|Header|Offer|Footer|Extra1|Extra2)|extra1|extra2)$/;
const guide=[
 'Укажи общую ссылку на условия в формате https://… Пока поле пустое, кнопки открывают описание и контакт поддержки. Внизу есть поля для отдельных адресов. Дополнительные кнопки появятся, когда у них есть и название, и адрес.',
 'Сохраняй короткие названия разделов, чтобы они помещались в меню.',
 'Лучше оставить по одному короткому слову на строку. Скобки добавятся автоматически.'
];
const destinations=['top','top','top','inside','demo','demo','course','week','tools','access','faq','contacts'];
async function api(url,body){
 const r=await fetch('/api/'+url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
 if(!r.ok)throw Error(({400:'Проверь введённые данные.',401:url==='login'?'Неверный пароль.':'Сессия истекла. Войди снова в другой вкладке и повтори сохранение.',409:'В другой вкладке уже сохранены изменения. Скопируй свой текст и обнови страницу.',422:'Проверь заполнение полей и формат ссылок.',429:'Слишком много попыток. Попробуй через минуту.'})[r.status]||'Запрос не выполнен. Проверь, запущен ли сервер.');
 return r.json();
}
function message(txt){$('#status').textContent=txt}
function mark(){
 dirty=Object.keys(saved).some(k=>saved[k]!==draft[k]);
 $('#undo').disabled=!dirty;
 message(dirty?'Есть несохранённые изменения':'Все изменения сохранены');
}
function render(i){
 index=i;select.value=String(i);
 [...$('nav').children].forEach((b,j)=>b.setAttribute('aria-current',j===i));
 const stats=i===groups.length;
 form.hidden=stats;$('#stats').hidden=!stats;
 window.scrollTo(0,0);
 if(stats){refresh();return}
 $('#current').textContent=groups[i];
 $('#guide').textContent=guide[i]||'Проверь изменения в предпросмотре. Сохранение обновит сайт для всех посетителей.';
 const fields=$('#fields');fields.replaceChildren();
 for(const [key,title] of Object.entries(schema[groups[i]])){
   const value=draft[key],url=key.startsWith('url');
   const multiline=!url&&(value.length>50||value.includes('\n')||/^(a\d|task|learn|toolText|finalTitle|demoTitle|courseTitle|once|inside$)/.test(key));
   const label=el('label',title),input=el(multiline?'textarea':'input');
   input.name=key;input.maxLength=url?2000:1000;
   if(multiline)input.rows=Math.min(9,Math.max(3,Math.ceil(value.length/50)+1));
   else if(url){input.type='url';input.placeholder='https://…'}
   input.value=value;input.required=!optional.test(key);
   input.oninput=()=>{input.setCustomValidity('');draft[key]=input.value;mark()};
   label.append(input);fields.append(label);
 }
}
function check(){
 for(const [key,val] of Object.entries(draft)){
   let error='';
   if(!optional.test(key)&&!val.trim())error='Заполни поле';
   if(key.startsWith('url')&&val.trim()){
     try{
       const u=new URL(val.trim());
       if(u.protocol!=='https:'||u.username||u.password||/\s/.test(val.trim()))throw Error();
     }catch{error='Укажи полный адрес с https:// без пробелов'}
   }
   if(/^extra[12]$/.test(key)&&!!val.trim()!==!!draft['urlExtra'+key.slice(-1)].trim())error='Для дополнительной кнопки нужны название и ссылка. Или оставь оба поля пустыми.';
   if(error){
     const idx=groups.findIndex(n=>Object.hasOwn(schema[n],key));
     if(index!==idx)render(idx);
     const field=form.elements.namedItem(key);field.setCustomValidity(error);field.focus();field.reportValidity();message(error);return false;
   }
 }
 return true;
}
async function refresh(){
 try{
  const {hits}=await api('editor');
  const counts=$('#counts');counts.replaceChildren();
  const names={Header:'Условия · шапка',Offer:'Условия · сравнение',Footer:'Условия · низ страницы',urlSupport:saved.support,urlChannel:saved.channel,urlBot:saved.bot,urlExtra1:saved.extra1,urlExtra2:saved.extra2};
  for(const [key,name] of Object.entries(names))if(name){
    const row=el('div',name);row.append(el('b',hits[key]||'0'));counts.append(row);
  }
 }catch(e){$('#counts').textContent=e.message}
}
async function editor(){
 const data=await api('editor');
 saved=data.content;draft={...saved};schema=data.schema;revision=data.version;
 groups=Object.keys(schema);
 [...groups,'Статистика'].forEach((name,i)=>{
  const btn=el('button',name);btn.onclick=()=>render(i);$('nav').append(btn);
  select.add(new Option(name,i));
 });
 select.onchange=()=>render(+select.value);
 gate.hidden=true;$('#editor').hidden=false;$('#logout').hidden=false;
 render(0);mark();
}
async function init(){
 const status=await api('status');setup=status.setup;
 if(status.logged){await editor();return}
 gate.hidden=false;$('#repeat').hidden=!setup;$('#confirm').required=setup;
 $('#info').textContent=setup?'Задай пароль администратора из 12 или более символов. Сохрани его для следующих входов.':'Введи пароль администратора C&C Family.';
 if(setup){$('#password').autocomplete='new-password';$('#gate button').textContent='Создать пароль и войти'}
}
gate.onsubmit=async e=>{
 e.preventDefault();const password=$('#password').value;
 if(setup&&password!==$('#confirm').value){$('#loginStatus').textContent='Пароли не совпадают';return}
 $('#gate button').disabled=true;
 try{await api(setup?'setup':'login',{password});gate.reset();await editor()}
 catch(err){$('#loginStatus').textContent=err.message}finally{$('#gate button').disabled=false}
};
form.onsubmit=async e=>{
 e.preventDefault();if(!check())return;
 const value=Object.fromEntries(Object.entries(draft).map(([k,v])=>[k,v.trim()]));
 const btn=$('#content .primary');btn.disabled=true;message('Сохраняю…');
 try{
   const result=await api('save',{content:value,version:revision});
   revision=result.version;saved=value;mark();
   message(dirty?'Сохранено. Есть новые правки.':'Сохранено. Обнови вкладку сайта, чтобы увидеть изменения.');
 }catch(err){message(err.message)}finally{btn.disabled=false}
};
$('#logout').onclick=async()=>{
 if(dirty&&!confirm('Выйти без сохранения изменений?'))return;
 try{await api('logout',{});dirty=false;sessionStorage.removeItem('cc-preview');location.reload()}catch(err){alert(err.message)}
};
$('#undo').onclick=()=>{if(confirm('Отменить все несохранённые изменения?')){draft={...saved};render(index);mark()}};
$('#preview').onclick=()=>{
 if(!check())return;
 sessionStorage.setItem('cc-preview',JSON.stringify(draft));
 dialog.showModal();$('iframe').src='/?preview#'+destinations[index];
};
$('#compact').onclick=()=>{$('#compact').textContent=$('iframe').classList.toggle('compact')?'На всю ширину':'Телефон'};
$('#exit').onclick=()=>dialog.close();
dialog.onclose=()=>{$('iframe').removeAttribute('src');sessionStorage.removeItem('cc-preview')};
$('#refresh').onclick=refresh;
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}};
init().catch(err=>{gate.hidden=false;$('#loginStatus').textContent=err.message});
