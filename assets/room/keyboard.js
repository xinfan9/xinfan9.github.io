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
  const alphabet=[...keys.keys()].filter(code=>code.startsWith('Key'));
  const pick=()=>alphabet[Math.floor(Math.random()*alphabet.length)];
  let enabled=false, visible=false, pending, lastHardware=-Infinity;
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
  // A short backlight and key-travel sequence. Never synthesize input events.
  function schedule(delay,remaining=0) {
    clearTimeout(pending);
    if(!ready()) return;
    pending=setTimeout(()=>{
      if(busy()) {schedule(4000); return}
      if(!remaining) remaining=6+Math.floor(Math.random()*5);
      const code=remaining===1?'Enter':remaining===4?'Space':pick();
      press(code);
      if(remaining>1) schedule((code==='Space'?300:105)+Math.random()*125,remaining-1);
      else schedule(14000+Math.random()*16000);
    },delay);
  }
  function update() {
    for(const key of board.querySelectorAll('.pressed')) key.classList.remove('pressed');
    schedule(2600);
  }
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    update();
  });
  observer.observe(board);
  document.addEventListener('visibilitychange',update);
  function respond(code) {
    if(!ready()) return;
    press(code);
    schedule(15000);
  }
  target.addEventListener('pointerdown',event=>{
    if(!ready()||event.button!==0) return;
    const {offsetX:x,offsetY:y}=event;
    for(const [code,key] of keys) {
      const dx=x-key.offsetLeft,dy=y-key.offsetTop;
      if(dx>=-1 && dx<key.offsetWidth+1 && dy>=-1 && dy<19) {respond(code); break}
    }
  });
  document.addEventListener('keydown',event=>{
    if(event.repeat) return;
    if(busy() && event.target!==search) return;
    if(keys.has(event.code)) {
      lastHardware=event.timeStamp;
      respond(event.code);
    }
  });
  // On-screen keyboards can emit characters without a hardware code.
  search.addEventListener('beforeinput',event=>{
    if(event.timeStamp-lastHardware<80||event.isComposing||!event.data||event.data.length!==1) return;
    const c=event.data;
    if(/^[a-z]$/i.test(c)) respond('Key'+c.toUpperCase());
    else if(/^[0-9]$/.test(c)) respond('Digit'+c);
    else if(c===' ') respond('Space');
  });
  return on=>{enabled=on; update()};
}
