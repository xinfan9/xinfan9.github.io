import {camera} from './camera.js?v=objects2';
import {library} from './library.js';
import {aquarium} from './aquarium.js?v=reef3';
import {reading} from './reading.js?v=read1';
import {deskCalendar} from './calendar.js';
import {deskKeyboard} from './keyboard.js?v=click1';
import {player, clock} from './sound.js?v=solo1';

const $ = s=>document.querySelector(s);
const body=document.body, panel=$('#panel'), views=$('#views'), hintBox=$('#hint');
const get=(key,fallback)=>{
  try {return JSON.parse(localStorage.getItem('studio.'+key)) ?? fallback} catch {return fallback}
};
const set=(key,value)=>{
  try {localStorage.setItem('studio.'+key,JSON.stringify(value)); return true} catch {return false}
};
let toastTimer;
function notice(text) {
  const toast=$('#toast');
  toast.textContent=text;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.classList.remove('show'),2100);
}
const preference=matchMedia('(prefers-reduced-motion: reduce)');
const motion=$('#motion'), night=$('#night'), markers=$('#markers');
motion.checked=get('motion',preference.matches);
night.checked=get('dimRoom',false);
markers.checked=get('showSpots',false);
$('#reading').checked=document.documentElement.dataset.theme==='dark';
const reduced=()=>motion.checked;
let animateScene;
function sceneMotion() {
  animateScene?.(!reduced() && !(panel.open && panel.classList.contains('paper')));
}
function settings() {
  body.classList.toggle('night',night.checked);
  body.classList.toggle('no-marks',!markers.checked);
  body.classList.toggle('still',reduced());
  sceneMotion();
  animateKeys(!reduced());
  animateReading(!reduced());
  const lamp=$('.object[data-act=light]');
  lamp.setAttribute('aria-label',night.checked?'台灯 · 调亮书房':'台灯 · 调暗书房');
  lamp.setAttribute('aria-pressed',night.checked);
}
for(const [box,key] of [[motion,'motion'],[night,'dimRoom'],[markers,'showSpots']])
  box.onchange=()=>{set(key,box.checked); settings()};
preference.onchange=()=>{motion.checked=get('motion',preference.matches); settings()};
$('#reading').onchange=e=>{
  const theme=e.target.checked?'dark':'light';
  document.documentElement.dataset.theme=theme;
  try {localStorage.setItem('theme',theme)} catch {notice('保存阅读设置需要允许本地存储')}
};
let transition, origin, active, previousButton;
function busy(){return panel.open || !!transition}
function hint(el) {
  if(!el || busy() || !views.hidden || body.classList.contains('immersive')) {hintBox.hidden=true; return}
  hintBox.hidden=false;
  hintBox.textContent=el.getAttribute('aria-label');
  const r=el.getBoundingClientRect(), w=hintBox.offsetWidth, h=hintBox.offsetHeight;
  const x=r.x+(r.width-w)/2, y=r.top-h-13;
  hintBox.style.left=Math.max(6,Math.min(innerWidth-w-6,x))+'px';
  hintBox.style.top=Math.max(6,Math.min(innerHeight-h-6,y))+'px';
}
const cam=camera(reduced,busy,hint);
const animateKeys=deskKeyboard(busy);
const animateReading=reading(busy);
const books=library({get,set,notice,open});
const sound=player({notice,get,set});
const timer=clock({notice,get,set});
const showCalendar=deskCalendar();
const headings={library:'知识库',projects:'我的仓库',search:'搜索项目和笔记',archive:'文章归档',saved:'我的收藏',profile:'关于我',timer:'沙漏计时',calendar:'日历',settings:'书房设置',tracks:'海底电台',contact:'联系我'};
function menu(show) {
  views.hidden=!show;
  $('#more').setAttribute('aria-expanded',show);
  if(!show && views.contains(document.activeElement)) $('#more').focus({preventScroll:true});
}
document.addEventListener('focusin',e=>{
  if(!views.hidden && e.target.matches(':focus-visible') && !e.target.closest('.dock')) menu(false);
});
function open(name,index=0) {
  if(transition) return;
  hint();
  menu(false);
  const isBook=name==='library', page=isBook?'notebook':(['search','saved','archive'].includes(name)?'catalog':name);
  function reveal() {
    transition=null;
    active=name;
    $('#heading').textContent=headings[name];
    $('#qr').hidden=true;
    for(const option of panel.querySelectorAll('[data-qr]')) option.setAttribute('aria-pressed',false);
    for(const p of panel.querySelectorAll('.page')) p.hidden=p.id!==page;
    if(isBook || page==='catalog') books.show(name,index);
    if(name==='calendar') showCalendar();
    if(!panel.open) panel.showModal();
    sceneMotion();
    body.classList.remove('travelling');
    panel.scrollTop=0;
    if(name==='search') $('#library-search').focus({preventScroll:true});
    else if(isBook) $('[data-act="close"]').focus({preventScroll:true});
  }
  if(panel.open && active===name && isBook) {books.turn(index); return}
  if(!panel.open) {
    origin=cam.position();
    previousButton=document.activeElement;
  }
  if(panel.open && active===name) {
    reveal(); cam.focus(name); return;
  }
  body.classList.add('travelling');
  if(panel.open) {panel.close(); sceneMotion()}
  // The camera measures the incoming dialog to leave the keyboard in view.
  panel.classList.toggle('paper',isBook);
  transition=setTimeout(reveal,reduced()?0:815);
  cam.focus(name);
}
function close() {
  clearTimeout(transition); transition=null;
  panel.close();
  sceneMotion();
  body.classList.remove('travelling');
  if(location.hash) history.replaceState(null,'',location.pathname+location.search);
  if(origin) cam.go(origin);
  origin=null;
  if(previousButton?.matches('button')) previousButton.focus({preventScroll:true});
  hint();
}
function hide(){
  const hidden=body.classList.toggle('immersive');
  $('#restore').hidden=!hidden;
  $('#return').hidden=hidden||cam.position().z<=1.02;
  hint();
}
const actions={
  ...sound, ...timer, ...books, close, hide,
  views:()=>menu(views.hidden),
  clock:()=>open('calendar'),
  home:()=>cam.view('home'),desk:()=>cam.view('desk'),ocean:()=>cam.view('ocean'),
  light:()=>{night.checked=!night.checked; night.onchange()}
};
// Closing the menu should never also zoom in or flip the desk lamp.
$('#stage').addEventListener('click',e=>{
  if(views.hidden) return;
  e.stopPropagation();
  menu(false);
},true);
function act(name) {
  if(name!=='views') menu(false);
  if(transition) return;
  if(Object.hasOwn(headings,name)) open(name);
  else actions[name]?.();
}
panel.addEventListener('cancel',e=>{e.preventDefault(); close()});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b) {
    if(e.target===panel) {
      const r=panel.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) close();
    }
    if(!views.contains(e.target)) menu(false);
    return;
  }
  hint();
  if(b.dataset.step) timer.step(...b.dataset.step.split(','));
  if(b.dataset.qr) {
    const img=$('#qr');
    img.hidden=img.getAttribute('src')===b.dataset.qr&&!img.hidden;
    img.alt=b.textContent+'二维码';
    img.src=b.dataset.qr;
    for(const option of panel.querySelectorAll('[data-qr]'))
      option.setAttribute('aria-pressed',option===b&&!img.hidden);
  }
  if(b.dataset.act) act(b.dataset.act);
});
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey) return;
  const k=e.key.toLowerCase();
  if(k==='escape') {
    e.preventDefault();
    if(busy()) close();
    else if(!views.hidden) menu(false);
    else if(body.classList.contains('immersive')) hide();
    else act('home');
    return;
  }
  if(e.target.matches('input')||transition) return;
  if(panel.open) {
    if(active==='library'&&k==='arrowright') books.forward();
    if(active==='library'&&k==='arrowleft') books.previous();
    if(active==='library'&&k==='/') {e.preventDefault(); act('search')}
    return;
  }
  const name={'1':'home','2':'desk','3':'ocean',m:'play',h:'hide',t:'timer',c:'calendar',p:'projects',b:'library','/':'search'}[k];
  if(name && !e.repeat) {e.preventDefault(); act(name)}
  else cam.move(({arrowleft:'a',arrowright:'d',arrowup:'w',arrowdown:'s'})[k]||k);
});
try {animateScene=aquarium($('#aquatic'))} catch {motion.checked=true; motion.disabled=true}
settings();
body.classList.add('ready');
books.hashPage();
