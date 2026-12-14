// ANSI tenkeyless layout. Row positions, gaps and key widths use standard key units.
// A number is a gap. A string is a 1u key. Tuples specify code, legend and width.
const letters=word=>[...word].map(c=>['Key'+c,c]);
const functions=start=>Array.from({length:4},(_,i)=>'F'+(start+i));
const rows=[
  [0, [['Escape','Esc'],1,...functions(1),.5,...functions(5),.5,...functions(9),
    .25,['PrintScreen','Prt'],['ScrollLock','Scr'],['Pause','Pau']]],
  [1.5, [['Backquote','`'],...[...'1234567890'].map(n=>['Digit'+n,n]),['Minus','-'],['Equal','='],
    ['Backspace','Back',2],.25,['Insert','Ins'],'Home',['PageUp','Pg↑']]],
  [2.5, [['Tab','Tab',1.5],...letters('QWERTYUIOP'),['BracketLeft','['],['BracketRight',']'],
    ['Backslash','\\',1.5],.25,['Delete','Del'],'End',['PageDown','Pg↓']]],
  [3.5, [['CapsLock','Caps',1.75],...letters('ASDFGHJKL'),['Semicolon',';'],['Quote',"'"],['Enter','Enter',2.25]]],
  [4.5, [['ShiftLeft','Shift',2.25],...letters('ZXCVBNM'),['Comma',','],['Period','.'],['Slash','/'],
    ['ShiftRight','Shift',2.75],1.25,['ArrowUp','↑']]],
  [5.5, [['ControlLeft','Ctrl',1.25],['MetaLeft','⌘',1.25],['AltLeft','Alt',1.25],['Space','',6.25],
    ['AltRight','Alt',1.25],['MetaRight','⌘',1.25],['ContextMenu','☰',1.25],['ControlRight','Ctrl',1.25],
    .25,['ArrowLeft','←'],['ArrowDown','↓'],['ArrowRight','→']]]
];

function buildKeys(board) {
  const keys=new Map();
  for(const [y,row] of rows) {
    let x=0;
    for(const item of row) {
      if(typeof item==='number') {x+=item;continue}
      const [code,label,w=1]=typeof item==='string'?[item,item]:item;
      const key=document.createElement('i');
      key.dataset.code=code;
      key.textContent=label;
      if(code==='Escape'||code==='Enter') key.className='coral';
      else if(x>=15 || (w>1 && code!=='Space') || (y===0 && x>=6 && x<10.5)) key.className='iris';
      if(label.length>2) key.classList.add('small');
      key.style.left=(9+20*x)+'px';
      key.style.top=(7+20*y)+'px';
      key.style.width=(20*w-2)+'px';
      board.append(key);
      keys.set(code,key);
      x+=w;
    }
  }
  return keys;
}

export function deskKeyboard(busy) {
  const board=document.querySelector('.key-bed');
  const target=document.querySelector('.object[data-act=search]');
  const search=document.querySelector('#library-search');
  // The visual keyboard and its single search button share the exact same plane.
  board.style.cssText=target.style.cssText;
  const keys=buildKeys(board);
  let enabled=false, visible=false, lastHardware=-Infinity;
  // Project key centres onto the desk once, in the same world space as the hands.
  const plane=new DOMMatrix(getComputedStyle(board).transform);
  const cx=board.offsetWidth/2,cy=board.offsetHeight/2;
  const positions=new Map();
  for(const [code,key] of keys) {
    const p=plane.transformPoint({x:key.offsetLeft+key.offsetWidth/2-cx,y:key.offsetTop+key.offsetHeight/2-cy});
    positions.set(code,[parseFloat(board.style.left)+cx+p.x/p.w,parseFloat(board.style.top)+cy+p.y/p.w]);
  }
  const ready=()=>enabled && visible && !document.hidden;
  function press(code) {
    if(!ready()) return;
    const key=keys.get(code);
    if(!key) return;
    if(key.classList.contains('pressed')) {
      for(const animation of key.getAnimations()) animation.currentTime=0;
    } else key.classList.add('pressed');
  }
  board.addEventListener('animationend',event=>event.target.classList.remove('pressed'));
  function update() {
    for(const key of board.querySelectorAll('.pressed')) key.classList.remove('pressed');
  }
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    update();
  });
  observer.observe(board);
  document.addEventListener('visibilitychange',update);
  target.addEventListener('pointerdown',event=>{
    if(!ready()||event.button!==0) return;
    const {offsetX:x,offsetY:y}=event;
    for(const [code,key] of keys) {
      const dx=x-key.offsetLeft,dy=y-key.offsetTop;
      if(dx>=-1 && dx<key.offsetWidth+1 && dy>=-1 && dy<19) {press(code); break}
    }
  });
  document.addEventListener('keydown',event=>{
    if(event.repeat) return;
    if(busy() && event.target!==search) return;
    if(keys.has(event.code)) {
      lastHardware=event.timeStamp;
      press(event.code);
    }
  });
  // On-screen keyboards can emit characters without a hardware code.
  search.addEventListener('beforeinput',event=>{
    if(event.timeStamp-lastHardware<80||event.isComposing||!event.data||event.data.length!==1) return;
    const c=event.data;
    if(/^[a-z]$/i.test(c)) press('Key'+c.toUpperCase());
    else if(/^[0-9]$/.test(c)) press('Digit'+c);
    else if(c===' ') press('Space');
  });
  return {press,centre:code=>positions.get(code),enable(on){enabled=on; update()}};
}
