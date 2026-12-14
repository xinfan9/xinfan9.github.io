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

function illustrator(canvas) {
  const ratio=Math.min(devicePixelRatio,1.6);
  canvas.width=1100*ratio; canvas.height=700*ratio;
  const c=canvas.getContext('2d');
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
  // Coordinates in the hand plane, measured from the cuff towards the fingers.
  // Each row follows one digit from the knuckle through the two joints to the pad.
  // The left hand shows its back, the right hand is seen from its thumb side.
  const poses={
    trace:[
      [68,-14, 96,-17, 112,-15, 126,-14],
      [68,-3, 91,-5, 108,2, 119,3],
      [62,6, 81,7, 95,15, 105,16],
      [51,14, 67,16, 77,23, 86,25],
      [31,-10, 52,-18, 68,-20, 80,-21]
    ],
    rest:[
      [55,-16, 78,-19, 90,-17, 99,-15],
      [63,-8, 91,-10, 106,-5, 115,-4],
      [68,2, 96,1, 112,7, 123,7],
      [65,11, 90,12, 104,18, 116,19],
      [19,8, 40,19, 60,28, 75,30]
    ],
    pinch:[
      [63,-17, 91,-14, 103,2, 107,17],
      [59,-5, 86,0, 94,13, 94,24],
      [54,6, 74,11, 80,23, 79,31],
      [44,14, 59,20, 63,29, 61,36],
      [31,-4, 60,10, 84,19, 101,23]
    ],
    phones:[
      [56,-16, 76,-17, 84,-11, 87,-5],
      [65,-5, 92,-6, 105,2, 110,11],
      [69,7, 99,9, 114,20, 119,31],
      [66,19, 91,25, 103,37, 105,46],
      [28,11, 47,34, 59,48, 73,58]
    ],
    leftKeys:[
      [64,-19, 94,-17, 109,-4, 115,11],
      [61,-7, 89,-3, 100,11, 102,22],
      [53,4, 77,8, 87,20, 89,29],
      [42,11, 60,17, 68,28, 69,35],
      [24,-10, 45,-18, 65,-17, 81,-14]
    ],
    rightKeys:[
      [46,-14, 66,-21, 77,-12, 82,-2],
      [55,-10, 81,-16, 95,-5, 99,7],
      [61,-3, 91,-8, 106,5, 110,16],
      [65,6, 97,4, 112,15, 116,24],
      [28,4, 44,15, 61,23, 76,28]
    ],
    pencil:[
      [66,-18, 95,-9, 103,8, 101,22],
      [65,-5, 87,6, 91,23, 81,29],
      [60,5, 78,16, 77,30, 66,34],
      [50,13, 64,22, 62,33, 54,37],
      [25,2, 47,12, 69,14, 91,14]
    ],
    handle:[
      [65,-17, 91,-15, 94,-4, 86,2],
      [66,-6, 89,-3, 89,9, 79,14],
      [59,5, 81,9, 79,21, 69,25],
      [50,14, 67,18, 68,28, 57,29],
      [24,0, 45,-7, 66,-17, 84,-20]
    ]
  };
  const outline='#764053';
  // Draw a tapered, softly rounded finger. Only the outer edges are inked,
  // leaving the root continuous with the back of the hand.
  function digit([x,y,u,v,s,t,a,b],width,tone,thumb=false,curl=0) {
    const base=atan2(v-y,u-x), end=atan2(b-t,a-s), mid=atan2(t-y,s-x);
    const side=(i,j,r,ang)=>[i-r*sin(ang),j+r*cos(ang)];
    const edge=k=>[side(x,y,k*width,base),side(u,v,k*width*.89,mid),
      side(s,t,k*width*.72,end),side(a,b,k*width*.61,end)];
    const [h,j,d,n]=edge(-1),[l,k,e,m]=edge(1);
    const smooth=(a,b,c)=>`L${between(b,a,.24)}Q${b} ${between(b,c,.26)}`;
    const profile=`M${h}${smooth(h,j,d)}${smooth(j,d,n)}L${n}Q${offset([a,b],width*1.02,0,end)} ${m}${smooth(m,e,k)}${smooth(e,k,l)}L${l}`;
    const shape=fill(profile,tone);
    c.save();c.clip(shape);
    fill(`M${x} ${y+2}Q${u} ${v+width*.36} ${s} ${t+1}L${a} ${b}L${m}L${e}L${k}L${l}Z`,'#bb5a5d31');
    line(`M${between(h,j,.35)}L${j}L${d}`,'#fff1caca',2.9);
    line(`M${between(j,k,.22)}l-1.6 2.1`,'#b458535c',.88);
    c.globalAlpha=.44*(1-curl);
    c.translate(a,b);c.rotate(end);c.scale(width/7,width/7);
    fill('M-8 -2.6Q-5 -4 .5 -3L1.5 -1Q1 2 -7 1Q-9 0 -8 -2.6','#ffd5c1','#cd797577',.8);
    line('M-5 -2L-1 -2.3','#fff6d9',1.15);
    c.restore();
    const ink=gradient(x,y,x+(thumb?20:10),y,thumb?'#92495200':'#92495275',outline);
    line(profile,ink,thumb?1.3:1.15);
  }

  function hand(wrist,elbow,rotation,near,name,amount,press=0,prop) {
    const world=prop && c.getTransform();
    function insertProp() {
      c.save();c.setTransform(world);prop();c.restore();
    }
    c.save();c.translate(...wrist);c.rotate(rotation);
    const scale=near?1:.91;
    c.scale(-scale,scale);
    const rest=near?poses.trace:poses.rest;
    const fingers=rest.map((f,i)=>f.map((p,j)=>mix(p,poses[name][i][j],amount)));
    const index=near?0:3;
    if(press) {
      const f=fingers[index];
      f[3]+=3*press; f[5]+=7*press; f[7]+=10*press;
    }
    const tone=gradient(7,-25,10,40,'#ffedc4','#ffd4aa','#ffc19c','#ec9c83','#d68078');
    const grip=name==='pencil'||name==='handle';
    const widths=[7.5,7.3,6.8,5.7].map((w,i,list)=>{
      const reverse=list[3-i];
      return near?mix(w,reverse,name==='phones'?amount:0):mix(reverse,w,grip?amount:0);
    });
    const thumb=fingers[4];
    if(amount<1) {
      for(const finger of fingers)shadow(finger[6]-4,finger[7]+4,17,5.5,.18*(1-amount));
    }
    if(near)digit(thumb,9.4,gradient(0,-53,0,35,'#ffe1b5','#f1a784','#bf6871'),true);
    // The sheet lies on the thumb, underneath the pinching index finger.
    if(near && prop)insertProp();
    // Both ends of the wrist follow the opening of the sleeve as it turns.
    const angle=atan2(elbow[1]-wrist[1],elbow[0]-wrist[0])-rotation;
    const top=[-18*sin(angle),-18*cos(angle)],bottom=[-top[0],-top[1]];
    const upper=fingers[0],lower=fingers[3];
    const root=(f,w)=>offset(f,0,w,atan2(f[3]-f[1],f[2]-f[0]));
    const hi=root(upper,-widths[0]),lo=root(lower,widths[3]);
    const back=`M${top}C18 -16 ${hi[0]-15} ${hi[1]-3} ${hi}`;
    const heel=`C${lo[0]-18} ${lo[1]+1} 19 16 ${bottom}`;
    const web=fingers.slice(0,4).map(([x,y])=>`L${x+7} ${y}`).join('');
    const palm=fill(`${back}${web}L${lo}${heel}Q${-10*cos(angle)} ${10*sin(angle)} ${top}Z`,tone);
    c.save();c.clip(palm);
    fill('M-16 -23Q8 -7 24 -2L43 3L36 4L65 13L78 40L-16 30Z','#d6756d21');
    fill('M-15 -18Q7 -15 10 -1L16 10L12 8L14 27L-14 22Z','#773c6747');
    line(`M10 -18Q30 -20 ${hi}`,'#fff6d9',3);
    line('M21 -6Q31 -5 46 -10M37 5L54 5','#fff0d180',1.7);
    c.restore();
    line(back,outline,1.35);
    line(`M${lo}${heel}`,outline,1.35);
    // The pencil rests on the middle finger and passes under the index.
    for(let i=3;i>=0;i--) {
      if(i===0 && !near && prop)insertProp();
      digit(fingers[i],widths[i],tone,false,grip&&i>0?amount:0);
    }
    if(!near)digit(thumb,9.2,tone,true);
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
        const ch=pick(i%2?'IOPJKLNM':'WERSDFXCV');
        beats.push({t,code:'Key'+ch,which:i%2});
      }
      beats.push({t:.86,code:'Enter',which:1});
    }
  }
  function next() {
    if(!enabled)return;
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
    const penGrip=offset(nib,0,-40,penAngle);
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
    function onKeys(i) {
      const next=beats.slice(stroke).find(b=>b.which===i);
      const key=keyboard.centre(hands[i]);
      const target=next?between(key,keyboard.centre(next.code),ramp(t,next.t-.039,next.t-.008),5):key;
      return offset(target,i?115:106,i?-26:-35);
    }
    // Lock the finger pads to the moving props from pickup through release.
    const takePen=action==='write'?envelope(t,0,.16,.84,1):0;
    const takeCup=action==='sip'?envelope(t,0,.17,.84,1):0;
    const pageAngle=.04+.37*sin(PI*turn);
    const cupAngle=.06+lift*1.16;
    const farAngle=mix(-.028*(1-typing)+.098*takePen,cupAngle,takeCup);
    const nearAngle=-.029*(1-typing-page-listen)+pageAngle*page+listen*1.21;
    // A short sweep along the line, with the far hand resting on the margin.
    const trace=sin(time*1.14)*5;
    let far=[742,710],near=[986+trace,754-trace*.1];
    far=between(far,onKeys(0),typing,28);
    // Let the sheet settle on the left before resting the right hand on it.
    const clearPage=page*(1-ramp(turn,.32,.66));
    far=between(far,[750,742],page,18);
    far=between(far,[725,651],clearPage,8);
    near=between(near,offset(corner,106,-19,pageAngle),page,27);
    far=between(far,offset(penGrip,86,-15,farAngle),takePen,42);
    far=between(far,offset(offset(cup,67,-3,mugTilt),68,0,cupAngle),takeCup,42);
    near=between(near,onKeys(1),typing,44);
    near=between(near,offset(ear,54,83),listen,34);
    const farElbow=between([899+dx*.62,680+dy],[1030,659],lift);
    farElbow[0]+=-21*page-45*typing-126*takeCup*(1-lift)+22*takePen;
    farElbow[1]-=90*typing+19*clearPage;
    const nearElbow=between([1170+dx,789+dy],[1296,652],listen);
    nearElbow[0]-=163*typing+page*(64+124*(1-turn));
    nearElbow[1]-=49*typing+page*(39+74*sin(PI*turn));

    draw.shadow(far[0]-57,far[1]+21,87,17,.2*(1-lift)*(1-clearPage));
    draw.shadow(near[0]-66,near[1]+18,91,17,.21*(1-listen)*(1-page));
    draw.arm([947+dx,532+dy],farElbow,far,false);
    draw.mug(cup,mugTilt,time);
    const pencil=()=>draw.pen(nib,penAngle);
    if(!takePen)pencil();
    draw.hand(far,farElbow,farAngle,false,takePen?'pencil':takeCup?'handle':'rightKeys',
      Math.max(takePen,takeCup,typing),press[0],takePen?pencil:null);
    draw.arm([1220+dx,544+dy],nearElbow,near,true);
    draw.hand(near,nearElbow,nearAngle,true,page?'pinch':listen?'phones':'leftKeys',
      Math.max(page,listen,typing),press[1],page?()=>draw.leaf(turn):null);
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
    if(enabled&&visible&&!document.hidden) {
      last=performance.now();id=requestAnimationFrame(frame);
    }
  }
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()});
  observer.observe(el('writing-desk'));
  document.addEventListener('visibilitychange',update);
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
