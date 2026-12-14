const W=1672, H=941;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// x, y, hit width, hit height, magnification, action, label
const objects=[
  [625,170,625,227,1.95,'ocean','水族窗 · 看鱼群'],
  [154,185,246,119,2.4,'light','台灯 · 切换灯光'],
  [785,768,0,0,2.45,'saved'],
  [229,384,344,214,2.16,'settings','电脑 · 书房设置'],
  [231,708,381,146,2.2,'search','键盘 · 搜索项目和笔记'],
  [556,579,146,116,3.22,'contact','电话 · 联系我'],
  [625,413,82,154,3.1,'timer','沙漏 · 番茄钟与秒表'],
  [522,436,113,108,3.3,'calendar','台历 · 查看日历'],
  [258,581,146,64,3.4,'clock','电子钟 · 查看日历'],
  [522,436,0,0,2.8,'archive'],
  [795,432,162,116,3.65,'tracks','收音机 · 海底电台'],
  [1501,111,304,146,2.82,'projects','书架 · 我的仓库'],
  [1176,506,420,620,2.05,'profile','人物 · 关于我'],
  [809,770,245,155,3.3,'library','翻开书本 · 知识库']
];

export function camera(reduced, busy, hint) {
  const stage=document.querySelector('#stage'), world=document.querySelector('#world');
  const back=document.querySelector('#return');
  const sea=world.querySelector('#aquatic');
  const group=document.querySelector('#objects');
  const smallClock=document.querySelector('.clock');
  const [clockX,,clockWidth]=objects.find(o=>o[5]==='clock');
  let width,height,fit,current,target,home,frame,hover,hoverTimer,last,dragged=false;
  const pointers=new Map();
  function normalize({x,y,z}) {
    z=clamp(z,1,4);
    const dx=width/(fit*z*2), dy=height/(fit*z*2);
    // When the whole scene fits vertically, anchor the upper edge above the dock.
    return {x:dx>W/2 ? W/2 : clamp(x,dx,W-dx),y:dy>H/2 ? dy : clamp(y,dy,H-dy),z};
  }
  function paint() {
    const {x,y,z}=current;
    const scale=fit*z;
    const left=width/2-x*scale, top=height/2-y*scale;
    world.style.transform=`translate3d(${left}px,${top}px,0) scale(${scale})`;
    sea.style.transform=`translate(${(x-W/2)*.056}px,${(y-H/2)*.046}px)`;
    const showSmallClock=width/height<1.1 && (left+(clockX-clockWidth/2)*scale<0 || left+(clockX+clockWidth/2)*scale>width);
    if(smallClock.hidden===showSmallClock) smallClock.hidden=!showSmallClock;
    stage.style.setProperty('--desk-edge',Math.max(-.06*height,height-H*scale)+'px');
  }
  function resize() {
    width=stage.clientWidth; height=stage.clientHeight;
    const ratio=width/height;
    fit=Math.max(width/W,height/H)*1.014;
    // Frame both ends of the room on desktop. In portrait leave enough
    // horizontal space for all 87 keys when switching to the desk.
    fit=Math.min(fit,width/(ratio>=1.1?1660:452),height/690);
    const x=ratio>=1.1 ? W/2 : W/2+clamp(1.5-ratio,0,1)*208;
    const span=height/fit;
    const top=Math.max(800-span,Math.min(16,(H-span)/2));
    // On a wide display the usable wall above the chair is shorter.
    world.style.setProperty('--shelf-scale',clamp((180-top)/164,.42,1));
    home=normalize({x,y:top+span/2,z:1});
    if(!target || target.z===1) current=target=home;
    else current=target=normalize(target);
    paint();
  }
  function go(view,ms=670) {
    cancelAnimationFrame(frame);
    const from=current;
    target=normalize(view);
    const start=performance.now();
    back.hidden=target.z<=1.02 || busy() || document.body.classList.contains('immersive');
    if(!ms||reduced()) {current=target; paint(); return}
    function step(now) {
      const p=clamp((now-start)/ms,0,1);
      // Keep the camera inside the scene throughout a zoom.
      const ease=p*p*(3-2*p);
      const mix=k=>from[k]+(target[k]-from[k])*ease;
      current=normalize({x:mix('x'),y:mix('y'),z:mix('z')});
      paint();
      if(p<1) frame=requestAnimationFrame(step);
    }
    frame=requestAnimationFrame(step);
  }
  function resetHover() {
    clearTimeout(hoverTimer);
    hoverTimer=null;
    if(hover) {const previous=hover; hover=null; go(previous,340)}
    hint();
  }
  function view(name) {
    resetHover();
    if(name==='home') go(home);
    if(name==='desk') {
      const narrow=width/height<1.1;
      const z=clamp(Math.min(width/(narrow?435:925),height/(narrow?710:570))/fit,1.035,1.65);
      go({x:231,y:542,z});
    }
    if(name==='ocean') go({x:615,y:180,z:width/height<1?1.36:2.23});
  }
  function focus(name) {
    resetHover();
    const [x,y,,,zoom]=objects.find(o=>o[5]===name);
    // Give the full width of the TKL board to the left of the search dialog.
    if(name==='search' && width>820) {
      const available=width*.94-parseFloat(getComputedStyle(document.querySelector('#panel')).width);
      go({x:0,y,z:Math.min(zoom,(available-20)/(fit*436))},810);
      return;
    }
    const right=name==='profile'||name==='projects';
    const focusY=name==='profile'?375:y;
    const z=Math.min(zoom,Math.max(1.55,zoom*width/height*.73));
    if(width<=820 && height>width && (right || name==='settings' || name==='search')) {
      // Keep the selected object above the bottom sheet.
      const scale=Math.min(z,width/(fit*(name==='profile'?293:name==='search'?435:365)));
      go({x:name==='profile'?1110:x,y:focusY+height*.292/(fit*scale),z:scale},810);
      return;
    }
    const offset=width>820 && name!=='library'?width*.205/(fit*z):0;
    go({x:(name==='profile'?1110:x)+(right?-offset:offset),y:focusY,z},810);
  }
  // The other positions are camera targets for the menu only.
  for(const [x,y,w,h,,act,label] of objects) {
    if(!w || !h) continue;
    const el=document.createElement('button');
    el.className='object';
    el.dataset.act=act;
    el.setAttribute('aria-label',label);
    Object.assign(el.style,{left:(x-w/2)+'px',top:(y-h/2)+'px',width:w+'px',height:h+'px'});
    group.append(el);
    // A moving camera can bring an object beneath a stationary cursor.
    // Only actual pointer movement should start another close-up.
    el.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||busy()||pointers.size||hoverTimer) return;
      hoverTimer=setTimeout(()=>{
        if(!el.matches(':hover')||pointers.size||busy()) return;
        hint(el);
        if(reduced()||act==='ocean'||act==='light') return;
        hover=target;
        go({x:target.x+(x-target.x)*.052,y:target.y+(y-target.y)*.052,z:target.z*1.055},420);
        back.hidden=hover.z<=1.02;
      },230);
    });
    el.addEventListener('pointerleave',resetHover);
    el.addEventListener('focus',()=>{if(el.matches(':focus-visible')) hint(el)});
    el.addEventListener('blur',()=>hint());
  }
  const zoom=(cx,cy,amount)=>{
    const z=clamp(target.z*amount,1,4);
    if(z<=1) return home;
    const offset=(1/target.z-1/z)/fit;
    return {x:target.x+(cx-width/2)*offset,y:target.y+(cy-height/2)*offset,z};
  };
  stage.addEventListener('wheel',e=>{
    e.preventDefault();
    if(busy()) return;
    resetHover();
    go(zoom(e.clientX,e.clientY,Math.exp(-e.deltaY*.0011)),175);
  },{passive:false});
  function sample() {
    const [a,b=a]=pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  stage.addEventListener('pointerdown',e=>{
    if(busy()||e.button!==0) return;
    resetHover();
    pointers.set(e.pointerId,e);
    if(pointers.size===1) dragged=false;
    last=sample();
  });
  window.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId,e);
    const point=sample(),dx=point.x-last.x,dy=point.y-last.y;
    if(!dragged&&Math.hypot(dx,dy)<5&&!point.d) return;
    dragged=true;
    stage.classList.add('dragging');
    stage.setPointerCapture(e.pointerId);
    const next=point.d&&last.d ? zoom(point.x,point.y,point.d/last.d) :
      {...target,z:Math.max(1.16,target.z)};
    go({...next,x:next.x-dx/(fit*next.z),y:next.y-dy/(fit*next.z)},0);
    last=point;
  });
  function release(e) {
    pointers.delete(e.pointerId);
    if(pointers.size) last=sample();
    else stage.classList.remove('dragging');
  }
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  stage.addEventListener('click',e=>{
    if(dragged&&e.detail) {e.stopPropagation(); e.preventDefault()}
  },true);
  function move(key) {
    const dir={a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]}[key];
    if(!dir) return;
    resetHover();
    const z=Math.max(1.35,target.z);
    go({x:target.x+dir[0]*125/z,y:target.y+dir[1]*100/z,z},200);
  }
  window.addEventListener('resize',resize);
  resize();
  return {view,focus,move,resetHover,position:()=>hover||target,go};
}
