// Orthographic desk, in the same pixel coordinates as the chair and keybed.
// Each gesture starts and finishes in the reading pose. A joint can change
// direction independently of its neighbours, including while carrying a prop.
const {sin,cos,PI,random,hypot,atan2}=Math;
const mix=(a,b,t)=>a+(b-a)*t;
function ramp(t,a,b) {
  const x=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return x*x*(3-2*x);
}
const envelope=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d));
const between=(a,b,t,height=0)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)-4*height*t*(1-t)];
function offset([x,y],dx,dy,angle=0) {
  return [x+dx*cos(angle)-dy*sin(angle),y+dx*sin(angle)+dy*cos(angle)];
}

const sheet=new Image();
sheet.src=new URL('gestures.webp',import.meta.url).href;
const loaded=()=>sheet.complete&&sheet.naturalWidth>0;

function illustrator(canvas) {
  const ratio=Math.min(Math.max(devicePixelRatio,1.25),1.6);
  canvas.width=1100*ratio; canvas.height=700*ratio;
  const c=canvas.getContext('2d');
  c.imageSmoothingQuality='high';
  c.scale(ratio,ratio);
  c.translate(-300,-180);
  c.lineCap=c.lineJoin='round';
  function fill(shape,color,stroke,width=1.4) {
    const path=new Path2D(shape);
    if(color){c.fillStyle=color;c.fill(path)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(path)}
    return path;
  }
  const line=(p,color,w)=>fill(p,null,color,w);
  function ellipse(x,y,w,h,color) {
    c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.fillStyle=color;c.fill();
  }
  function gradient(x,y,u,v,...tones) {
    const g=c.createLinearGradient(x,y,u,v);
    tones.forEach((color,i)=>g.addColorStop(i/(tones.length-1),color));
    return g;
  }
  function shadow(x,y,w,h,strength=.6) {
    c.save(); c.translate(x,y); c.scale(w,h); c.globalAlpha=strength;
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'#080e35');g.addColorStop(.64,'#0e1334b5');g.addColorStop(1,'#08103200');
    ellipse(0,0,1,1,g);c.restore();
  }

  function sleeve(a,b,fore,near) {
    const dx=b[0]-a[0],dy=b[1]-a[1],d=hypot(dx,dy);
    c.save();c.translate(...a);c.rotate(atan2(dy,dx));
    // Pull the ribbed cuff up the wrist, with the folds following the elbow.
    c.scale(d/230,(near?1:.83)*(fore?.88:1));
    const cloth=gradient(0,-64,0,65,'#7473ad','#a7a9d6','#cacdf1','#ede9ff','#ffefcf');
    const rim=near?'#94dafa':'#ffebc2';
    if(fore) {
      fill('M-28 -39 Q-46 19 -15 40 Q2 56 35 50 L73 54 Q96 55 107 47 Q160 51 189 38 Q208 40 213 27 V-27 L197 -32 Q177 -46 161 -40 L133 -49 L119 -46 Q61 -57 32 -50 Q-6 -59 -28 -39',cloth,'#4e497d',2);
      fill('M-22 -6Q79 -34 103 -25L161 -12L143 -25L189 -14L199 -32L158 -40L147 -36L132 -47L118 -43L105 -46L115 -39Q27 -57 -21 -36Z','#6c6fae96');
      fill('M-13 40L46 41L86 13L66 40L124 29L105 45L74 53L35 49Q-8 55 -13 40','#fff1daa0');
      fill('M45 48Q104 19 107 -23L88 16L57 17L78 21ZM122 45Q159 29 154 7L143 28Z','#7375b7a8');
      fill('M197 -29L232 -26Q244 3 232 26L198 33Q184 9 197 -29',gradient(0,-26,0,26,'#20224b','#435799','#8195dd'),'#484578',2);
      line('M207 -28Q199 3 208 30', '#80e2ed',3);
      ellipse(230,0,8,25,'#232149');
      line('M29 50L72 53Q88 54 102 47L146 45',rim,2.5);
    } else {
      fill('M-45 19C-62 -34 -20 -66 37 -61L92 -58L113 -62L133 -54Q170 -61 180 -51Q201 -62 229 -52Q276 -36 269 4Q266 54 224 51L193 48L166 54L128 48Q33 71 -17 50Q-42 38 -45 19',cloth,'#6b6597',1.7);
      fill('M-31 34Q-3 43 45 30L100 41L125 14Q105 46 68 51Q16 64 -16 49Z','#fff1d4be');
      fill('M3 -56Q95 -49 136 -26L111 -44L185 -18L140 -51L115 -59L94 -55ZM199 -52Q230 -40 237 -24L170 3L188 -24L139 -39L185 -39Z','#6e6ca991');
      line('M12 -58C39 -40 46 20 23 56','#8588bc',1.5);
      line('M145 48Q166 42 181 14L177 32L206 17','#8b89c3',2);
      line('M-39 -19Q-23 -62 45 -60L92 -57',rim,3.5);
      if(near) {
        c.save();c.translate(85,-7);c.rotate(-1.6);
        ellipse(0,0,30,32,'#d4cfe5');ellipse(0,0,28,30,'#323266');
        fill('M-24 5Q-17 -9 1 -5Q11 0 14 -4L16 -13L19 -8L24 -9L19 -2Q14 13 -10 11Z','#80e2f3');
        fill('M-12 8L3 7L-2 14Z','#5493d3'); ellipse(-15,2,1.8,1.8,'#181932');
        line('M-9 -10L-8 -17M-12 -13L-5 -14','#ffe1a3',2);
        c.restore();
      }
    }
    c.restore();
  }
  // Each drawing pivots about its wrist crease inside the sleeve.
  //                 crop x, y,   w,   h, wrist x, y, scale
  const cels={
    trace:         [20,  60, 590,250, 524, 178,.272],
    rest:          [640, 60, 600,255,1146, 159,.244],
    leftKeys:      [20, 350, 590,250, 524, 475,.266],
    rightKeys:     [650,340, 580,265,1146, 466,.242],
    pinch:         [32, 625, 580,290, 524, 803,.264],
    pencil:        [675,620, 560,308,1140, 815,.242],
    phones:        [45, 930, 570,320, 524,1130,.262],
    handle:        [760,940, 476,300,1140,1126,.241]
  };
  const cuff=new Path2D('M-260 -260H-3V-22Q10 0 -3 22V260H-260Z');
  // Keep the whole reading scene visible on slow or failed image loads.
  function restingHand(pointing) {
    const skin=gradient(0,-22,0,32,'#ffdfba','#f9c1a2','#ca8375');
    const edge='#995958';
    if(pointing) {
      fill('M10 -15Q-15 -13 -58 -24Q-67 -26 -79 -19L-99 -8L-106 9L-130 22Q-136 29 -125 30L-94 19L-78 27L-34 26L-8 15H10Z',skin,edge);
      line('M-106 9L-81 -3L-53 -8M-94 19L-61 8L-45 7M-81 15L-77 23',edge,1);
    } else {
      fill('M10 -15L-55 -17L-84 -14L-99 -6L-112 6L-118 16L-117 21Q-122 24 -114 27L-109 30L-78 17L-46 13L-69 23Q-80 32 -67 33L-31 28Q-24 28 -9 17L10 14Z',skin,edge);
      line('M-114 27L-84 10L-58 4M-117 21L-89 4L-62 -4M-46 13L-29 10',edge,1);
    }
  }
  function hand(wrist,elbow,angle,name) {
    const [x,y,w,h,ox,oy,scale]=cels[name];
    const forearm=atan2(elbow[1]-wrist[1],elbow[0]-wrist[0]);
    c.save();c.translate(...wrist);c.rotate(forearm);
    // The lip of the cuff covers the cut end of the wrist even during flexion.
    c.clip(cuff);
    c.rotate(angle-forearm);
    if(loaded()) {
      c.scale(scale,scale);
      c.drawImage(sheet,x,y,w,h,x-ox,y-oy,w,h);
    } else restingHand(name==='trace');
    c.restore();
  }
  function arm(shoulder,elbow,wrist,near) {
    sleeve(shoulder,elbow,false,near);
    sleeve(elbow,wrist,true,near);
  }
  // Pages share a fixed spine. The free edge travels along a half circle,
  // with the bottom corner following the upper one and a small curl at the tip.
  function book(ink) {
    shadow(785,805,259,36);
    c.save();c.translate(754,703);
    fill('M-170 1L164 -11L227 97L67 115L-112 114Z','#362a56','#14244c',4);
    fill('M-167 -5L160 -11L225 87L225 97L66 111L-111 108Z','#c59070','#704359',1.3);
    fill('M-161 -7Q-91 -23 0 2Q63 -23 156 -13L219 86Q135 81 62 105Q-19 82 -107 100Z',gradient(-144,0,200,-50,'#ffedc9','#fff8e4','#ce9183','#fff1c9','#f4deca'),'#bd836f',1.8);
    function rule(side,i,partial=1) {
      const y=10+i*7, x=y*.6;
      c.save(); c.translate(x,y);c.scale(side,1);
      const l=(i%4===3?91:133)*partial;
      line(`M16 -4 Q${16+l*.39} ${-5-l*.09} ${16+l} ${-3-.061*l}`,i===0?'#a9624a':'#73618596',i===0?2.7:1.4);
      c.restore();
    }
    for(const side of [-1,1])for(let i=0;i<12;i++)rule(side,i);
    line('M0 2L62 104','#ba876e',2);
    fill('M95 91L107 89L129 121L121 119L117 127Z','#d95561');
    if(ink>0) {
      c.save();c.translate(-55,54);c.scale(-ink,1);
      line('M0 0q12 -2 16 -4t5 1l14 -1l5 -2l12 1l6 -4l8 2l6 -2l4 1','#454075',2);
      c.restore();
    }
    c.restore();
  }
  function leaf(turn) {
    const angle=turn*PI, lift=sin(angle);
    const corner=[754-155*cos(angle),697-143*lift];
    if(turn>0&&turn<1) {
      const bottom=offset(corner,62,101);
      c.save();c.translate(754,703);
      const [x,y]=offset(corner,-754,-703), [u,v]=offset(bottom,-754,-703);
      const curl=24*lift;
      c.globalAlpha=envelope(turn,0,.045,.94,1);
      fill(`M0 1Q${x*.5+curl} ${y*.5-16} ${x} ${y}Q${x+30} ${y+51} ${u} ${v} Q${(u+62)*.5+curl} ${(v+102)*.5-16} 62 102Z`,
        gradient(0,0,x-12,y-7,'#c98c71','#f1c4a1','#fff5d5','#fff9ee'),'#f8ce9c',1.35);
      for(let i=1;i<=9;i++) {
        const t=i/11;
        const dx=mix(x,u,t)-62*t,dy=mix(y,v,t)-102*t;
        line(`M${62*t+.13*dx} ${102*t+.13*dy-3}q${.34*dx+curl} ${.36*dy-12} ${.72*dx} ${.73*dy-6}`,'#88709b6b',1.45);
      }
      c.restore();
    }

  }
  function mug(at,tilt,time) {
    if(tilt===0) for(let i=0;i<2;i++) {
      const x=at[0]+i*27-15,y=at[1]-47;
      const w=10*sin(time*1.8+i*4);
      line(`M${x} ${y}q${w-12} -21 0 -37t${w} -30`,gradient(x,y,x,y-67,'#fff5d758','#fff5d700'),3.6);
    }
    c.save(); c.translate(...at);c.rotate(tilt);
    line('M34 -22C91 -43 75 21 37 24','#422756',19);
    line('M34 -22C91 -43 75 21 37 24','#9dc4ed',15);
    line('M40 -25Q67 -35 69 -12','#fff6d7',4);
    fill('M-48 -40L-41 36Q-35 54 36 43Q44 41 46 30L49 -40Z',
      gradient(-47,-5,49,1,'#fff8d3','#fff1db','#acccef','#717ac2'),'#694b77',1.8);
    ellipse(0,-40,49,12,'#fffbe8');ellipse(0,-40,44,9,'#c38775');ellipse(0,-38,43,7,'#622b49');
    ellipse(-4,6,24,24,'#334478');
    fill('M-22 11Q-17 -2 1 1L9 2L16 -6L16 7L10 5Q-9 22 -22 11Z','#48cdd5');
    line('M-15 -4L-14 -12M-18 -8L-11 -9','#fff0ab',2.5);
    c.restore();
  }
  function pen(at,tilt) {
    c.save();c.translate(...at);c.rotate(tilt);
    line('M0 -13V-119','#392952',10);
    line('M-2 -10V-120','#e9ae64',5);
    fill('M-4 -12L0 0L4 -12Z','#fff3cf','#77464d',1);
    line('M-5 -104H5M-5 -88H5','#fff4cd',2);
    c.restore();
  }
  return {clear:()=>c.clearRect(300,180,1100,700),arm,hand,book,leaf,mug,pen,shadow};
}

export function companion(keyboard,busy) {
  const el=id=>document.getElementById(id);
  const actor=el('companion'), head=el('reader-head'), torso=el('reader-torso'), lids=el('eyelids');
  const draw=illustrator(el('writing-desk'));
  const duration={page:2.95,type:5.2,write:5.5,sip:4.35,listen:3.6,watch:4};
  const choices={idle:Object.keys(duration),focus:['type','write','page'],break:['sip','watch','listen']};
  const pick=a=>a[Math.floor(random()*a.length)];
  let enabled=false,mode='idle',time=0,last=0,nextBlink=1.2,id,action='',previous='',age=0;
  let queue=['page','type'],pause=1.35,stroke=0,beats=[],pending='';
  const hands=['KeyF','KeyJ'];
  function start(name) {
    action=name;age=0;actor.dataset.action=action;
    if(action==='type') {
      beats=[];stroke=0;
      for(let t=.16,i=0;t<.84;t+=.027+random()*.029,i++) {
        const ch=pick(i%2?'IOPJKLNM':'QWEASDZX');
        beats.push({t,code:'Key'+ch,which:i%2});
      }
      beats.push({t:.86,code:'Enter',which:1});
    }
  }
  function next() {
    if(!enabled||!loaded())return;
    const names=choices[mode],n=names[(names.indexOf(pending||action||previous)+1)%names.length];
    queue=[];
    if(!action)start(n);
    else pending=n;
  }
  function advance(dt) {
    // Finish the current movement before picking up the next object.
    age+=dt*(pending?4:1);
    if(action && age>=duration[action]) {
      previous=action; start(pending);pending='';
      pause=mode==='focus'?1+random()*2:2.1+random()*3.6;
    }
    if(!action&&age>=pause){
      if(!queue.length) {
        const pool=choices[mode].slice();
        while(pool.length)queue.push(pool.splice(Math.floor(random()*pool.length),1)[0]);
        if(queue[0]===previous)queue.push(queue.shift());
      }
      start(queue.shift());
    }
  }
  function pose() {
    const t=action?age/duration[action]:0;
    const active=name=>action===name?envelope(t,0,.21,.77,1):0;
    const page=active('page'),typing=action==='type'?envelope(t,0,.14,.88,1):0,write=active('write');
    const watch=active('watch'),listen=active('listen'),sip=active('sip');
    const lift=action==='sip'?envelope(t,.17,.44,.64,.84):0;
    const drinking=action==='sip'?envelope(t,.42,.51,.57,.68):0;
    const turn=action==='page'?1-ramp(t,.22,.74):0;
    const ink=action==='write'?ramp(t,.28,.73):0;
    const breath=sin(time*1.85);
    const lean=-16*page-40*typing-37*write+41*watch+18*listen-24*sip;
    const dx=lean+2.1*sin(.88*time),dy=2.4*breath;
    const pivot=[1105+dx*1.7+6*sin(time*.93)-13*ink*write,411+dy*1.5+sin(time*.66)*4+12*write-18*watch-12*typing-7*lift+listen*4*sin(time*5)];
    const tilt=-10+sin(time*1.2)*1.1+6*typing-4*write+25*watch+11*listen+10*lift+10*drinking+page*(turn-.5)*7;
    const angle=tilt*PI/180;
    torso.setAttribute('transform',`translate(${dx} ${dy})`);
    head.setAttribute('transform',`translate(${pivot.join(' ')}) rotate(${tilt}) scale(.292) translate(-690 -1010)`);
    const blink=time>=nextBlink&&time<nextBlink+.15;
    if(time>=nextBlink+.15) nextBlink=time+2.1+random()*3.5;
    lids.setAttribute('visibility',blink||drinking>.42||listen>.84?'visible':'hidden');
    const ear=offset(pivot,75,-82,angle),mouth=offset(pivot,-86,-10,angle);
    draw.clear();
    draw.shadow(413,764,93,21,1-lift);
    draw.shadow(875,809,118,22,.38);
    draw.book(ink*(1-ramp(t,.84,1)));
    const corner=[754-155*cos(PI*turn),697-143*sin(PI*turn)];
    const mugTilt=drinking*.36;
    const cup=between([389,718],offset(mouth,-42,40,mugTilt),lift,70);
    const writing=action==='write'?envelope(t,.16,.28,.73,.84):0;
    const nib=between([582,790],[699-64*ink+sin(time*28)*3,756+cos(time*25)*3],writing,32);
    const penAngle=mix(-1.34,.58+sin(time*23)*.05,writing);
    const penGrip=offset(nib,0,-31,penAngle);
    const press=[0,0];
    if(action==='type') {
      for(const b of beats) {
        if(t>=b.t-.02&&t<=b.t+.022)press[b.which]=envelope(t,b.t-.02,b.t,b.t+.007,b.t+.022);
      }
      while(stroke<beats.length && beats[stroke].t<=t) {
        const {code,which}=beats[stroke++];
        hands[which]=code;keyboard.press(code);
      }
    }
    // Flex the wrist just before the switch closes. Keep the fingertip
    // registered to the key cap using its position in each painted cel.
    const strikeAngle=[-.39,.145];
    function onKeys(i) {
      const next=beats.slice(stroke).find(b=>b.which===i);
      const key=keyboard.centre(hands[i]);
      const target=next?between(key,keyboard.centre(next.code),ramp(t,next.t-.039,next.t-.008),4):key;
      return offset(target,i?125:110,i?-25:-23,strikeAngle[i]);
    }
    const takePen=action==='write'?envelope(t,0,.16,.84,1):0;
    const takeCup=action==='sip'?envelope(t,0,.17,.84,1):0;
    const pageAngle=.07+.32*sin(PI*turn);
    const cupAngle=.04+lift*.76+drinking*.24;
    const farAngle=.03*write+cupAngle*takeCup+typing*(strikeAngle[0]+.075*(1-press[0]));
    const nearAngle=.13*(1-typing-page-listen)+pageAngle*page+listen*1.22+typing*(strikeAngle[1]+.073*(1-press[1]));

    // Use the natural change of direction at the top of the reach for the
    // in-between drawing. Keep each grasp locked from pickup through release.
    const farPose=takePen>.66?'pencil':takeCup>.68?'handle':
      Math.max(takeCup,takePen,typing)>.35?'rightKeys':'rest';
    const nearPose=page>.66?'pinch':listen>.58?'phones':
      Math.max(page,typing,listen)>.35?'leftKeys':'trace';
    const trace=sin(time*1.14)*7;
    let far=[742,707],near=[982+trace,750-trace*.1];
    far=between(far,onKeys(0),typing,30);
    const clearPage=page*(1-ramp(turn,.32,.66));
    far=between(far,[750,739],page,16);
    far=between(far,[725,651],clearPage,8);
    near=between(near,offset(corner,115,-14,pageAngle),page,27);
    far=between(far,offset(penGrip,98,-12,farAngle),takePen,42);
    far=between(far,offset(offset(cup,70,-2,mugTilt),71,4,cupAngle),takeCup,42);
    near=between(near,onKeys(1),typing,44);
    near=between(near,offset(ear,34,90),listen,34);
    const farElbow=between([907+dx*.62,685+dy],[1070,665],lift);
    farElbow[0]+=-21*page-98*typing-126*takeCup*(1-lift)+31*takePen;
    farElbow[1]-=101*typing+19*clearPage;
    const nearElbow=between([1170+dx,789+dy],[1296,652],listen);
    nearElbow[0]-=163*typing+page*(64+124*(1-turn));
    nearElbow[1]-=64*typing+page*(39+74*sin(PI*turn));

    draw.shadow(far[0]-62,far[1]+22,88,20,.25*(1-lift)*(1-clearPage));
    draw.shadow(near[0]-65,near[1]+18,90,17,.23*(1-listen)*(1-page));
    if(farPose==='rest')draw.shadow(far[0]-96,far[1]+25,36,8,.25*(1-clearPage));
    if(nearPose==='trace')draw.shadow(near[0]-113,near[1]+13,29,5,.31);
    if(typing) {
      for(const i of [0,1])draw.shadow(...keyboard.centre(hands[i]),25,6,typing*(.13+.24*press[i]));
    }
    draw.arm([947+dx,532+dy],farElbow,far,false);
    draw.mug(cup,mugTilt,time);
    draw.pen(nib,penAngle);
    draw.hand(far,farElbow,farAngle,farPose);
    if(page)draw.leaf(turn);
    draw.arm([1220+dx,544+dy],nearElbow,near,true);
    draw.hand(near,nearElbow,nearAngle,nearPose);
  }
  let visible=true;
  function frame(now) {
    if(now-last>=32) {
      const dt=Math.min(.09,(now-last)/1000);
      if(!busy()) {time+=dt;advance(dt);pose()}
      last=now;
    }
    id=requestAnimationFrame(frame);
  }
  function update() {
    cancelAnimationFrame(id);
    if(enabled&&visible&&!document.hidden&&loaded()) {
      last=performance.now();id=requestAnimationFrame(frame);
    }
  }
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()});
  observer.observe(el('writing-desk'));
  document.addEventListener('visibilitychange',update);
  sheet.addEventListener('load',()=>{pose();update()},{once:true});
  return {next,enable(on) {
    enabled=on;
    if(!on) {time=0;pending='';start('');pause=1.35;nextBlink=1.2}
    pose();update();
  },phase(value) {
    if(mode===value)return;
    mode=value;queue=[];previous='';pending='';
    if(mode==='idle'){start('');pause=1}
    else if(enabled)start(mode==='focus'?'type':'sip');
  }};
}
