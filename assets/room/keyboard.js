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
      x+=w;
    }
  }
}

export function deskKeyboard(busy) {
  const board=document.querySelector('.key-bed');
  const target=document.querySelector('.object[data-act=search]');
  // The visual keyboard and its single search button share the exact same plane.
  board.style.cssText=target.style.cssText;
  buildKeys(board);
  let enabled=false;
  const reset=()=>board.querySelector('.pressed')?.classList.remove('pressed');
  // The camera cancels clicks after a drag. Waiting for click also lets a
  // cancelled tap, keyboard activation or search shortcut stay unlit.
  target.addEventListener('click',event=>{
    if(!enabled || busy() || !event.detail || event.button!==0) return;
    const {offsetX:x,offsetY:y}=event;
    for(const key of board.children) {
      const dx=x-key.offsetLeft,dy=y-key.offsetTop;
      if(dx<0 || dx>=key.offsetWidth || dy<0 || dy>=key.offsetHeight) continue;
      reset();
      key.classList.add('pressed');
      break;
    }
  });
  const release=event=>event.target.classList.remove('pressed');
  board.addEventListener('animationend',release);
  board.addEventListener('animationcancel',release);
  document.addEventListener('visibilitychange',reset);
  return on=>{enabled=on;if(!on)reset()};
}
