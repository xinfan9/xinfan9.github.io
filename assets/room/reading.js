import {portrait} from './portrait.js?v=turn2';

// A single loose sheet behind the illustrated page edges. All positions are
// in workdesk.webp coordinates, so the binding stays put at any camera zoom.
const {sin,cos,PI}=Math;
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// Project a row across the curved page, from the binding to the free edge.
// The far corner leads slightly, twisting the sheet as it rises.
function row(angle,depth) {
  const a=angle+.49*depth*sin(angle), lift=sin(a), across=(1-cos(a))/2;
  const x=74*depth, y=99*depth;
  const curl=sin(PI*depth)*lift;
  return [
    749+x, 765+y,
    752+x+19*across+3*lift, 725+y-6*across-5*lift,
    727+x+96*across-13*lift, 702+y+14*across-28*lift,
    701+x*(1-.93*across**3)+169*across-3*lift, 683+y+43*across-51*lift-16*curl
  ];
}

// The stacks on either side of the spine hide the lower edge of the sheet.
const opening=new Path2D('M682 618H878V716L870 727C836 720 793 721 766 744Q734 706 701 684L682 687Z');

function turnPage(c,t) {
  // First a small flutter, then a full turn with one soft bounce on landing.
  const angle=PI*(smooth((t-.11)/.8)+.027*sin(PI*smooth(t/.20))-.018*sin(PI*smooth((t-.88)/.12)));
  const top=row(angle,0), end=row(angle,1);
  const page=new Path2D();
  page.moveTo(...top.slice(0,2));
  page.bezierCurveTo(...top.slice(2));
  page.bezierCurveTo(...row(angle,1/3).slice(6),...row(angle,2/3).slice(6),...end.slice(6));
  page.bezierCurveTo(end[4],end[5],end[2],end[3],end[0],end[1]);
  page.closePath();

  c.save();
  c.clip(opening);
  c.globalAlpha=smooth(t/.065)*smooth((1-t)/.077);
  const paper=c.createLinearGradient(top[6],top[7],749,765);
  paper.addColorStop(0,'#ffe2be');
  paper.addColorStop(.16,'#fff7e9');
  paper.addColorStop(.62,'#f4e2df');
  paper.addColorStop(.88,'#deccd8');
  paper.addColorStop(1,'#988db6');
  c.fillStyle=paper;
  c.fill(page);
  c.save();
  c.clip(page);
  // Faint print seen through the paper follows the bend of the top edge.
  c.strokeStyle='#7e749548';
  c.lineWidth=.85;
  for(let i=0;i<14;i++) {
    const r=row(angle,.11+.057*i);
    c.beginPath();
    c.moveTo(...r.slice(0,2));
    c.bezierCurveTo(...r.slice(2));
    c.setLineDash([0,15,11,2,16,1,9,2,i%5===4?4:15,1,10,180]);
    c.stroke();
  }
  c.restore();
  c.strokeStyle='#fffdf3';
  c.lineWidth=1.05;
  c.stroke(page);
  c.restore();
}

function draw(c,path,color,width=0) {
  const p=new Path2D(path);
  if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
  else {c.fillStyle=color;c.fill(p)}
}

// The reflection on the glasses stays in front of the moving eyes.
function rim(c) {
  draw(c,'M1115 365.9Q1121.2 368 1124 374.5','#713949aa',1.65);
  draw(c,'M1115 366.7Q1120 368.3 1122.4 373.5','#d8b1bcab',.85);
}

function lids(c,k) {
  function skin(x,y,length) {
    const g=c.createLinearGradient(x,y,x+length*.24,y+length);
    g.addColorStop(0,'#bc7477');
    g.addColorStop(.37,'#cc8280');
    g.addColorStop(.7,'#da9190');
    g.addColorStop(1,'#c67c7f');
    return g;
  }
  c.save();
  c.globalAlpha=smooth(k*3.5);
  const near=`C1118 ${366.4+k*8.5} 1106 ${371.5+k*9.3} 1095 379.2`;
  draw(c,`M1095 379.2Q1093.7 371.4 1098 370.3L1112 367.8Q1124 367 1133 365Q1131 369 1126.4 371${near}`,skin(1103,369,11.4));
  draw(c,`M1095 379.2C1104.5 ${383-k*2} 1118 ${375.6-k*.4} 1126.4 371Q1110 384 1095 380Z`,'#d58a89');
  draw(c,`M1126.4 371${near}C1103 ${374.1+k*8.7} 1119 ${370.8+k*7.0} 1129 ${366.8+k*2.5}Z`,'#321c30');
  draw(c,`M1097 373.5Q1107 ${368+k*4} 1118 368`,'#8c434b77',.6);

  rim(c);
  const far=`C1050 ${382.8+k*9} 1059 ${382.7+k*8.6} 1063.6 388.2`;
  draw(c,`M1044.6 387.5L1044.3 383.3Q1058 380.6 1063.6 385.5V388.2C1059 ${382.7+k*8.6} 1050 ${382.8+k*9} 1044.6 387.5`,skin(1052,382,11));
  draw(c,`M1044.6 387.5C1049 ${394.2-k*2.6} 1059 ${392.6-k*1.4} 1063.6 388.2Q1053 395.4 1047 391Z`,'#c58984');
  draw(c,`M1044.6 387.5${far}C1058 ${384.9+k*8.3} 1050 ${385.1+k*8.9} 1044 387.9Z`,'#30182e');
  c.restore();
}

const pulse=(t,inTime,outTime)=>smooth(t/inTime)*smooth((1-t)/outTime);
const blink=(c,t)=>lids(c,pulse(t,.32,.56));

// Clip both irises to the painted eye contours, accounting for perspective.
function eye(c,outline,x,y,r) {
  c.save();
  c.clip(new Path2D(outline));
  const white=c.createLinearGradient(x-4,y-r*.5,x+1,y+r);
  white.addColorStop(0,'#814b61');
  white.addColorStop(.55,'#c4929e');
  white.addColorStop(1,'#d68b8f');
  c.fillStyle=white;
  c.fillRect(x-25,y-12,50,24);
  const iris=c.createLinearGradient(x,y-r,x,y+r);
  iris.addColorStop(0,'#150f22');
  iris.addColorStop(.56,'#221738');
  iris.addColorStop(1,'#71384e');
  function spot(dx,dy,size,color) {
    c.beginPath();
    c.arc(x+dx*r,y+dy*r,size*r,0,2*PI);
    c.fillStyle=color;
    c.fill();
  }
  spot(0,0,1,iris);
  spot(0,-.09,.58,'#150e26');
  spot(.35,-.11,.18,'#b9c7efaf');
  spot(.12,-.36,.07,'#fff8ecbb');
  c.restore();
}

function gaze(c,dx,up,alpha) {
  c.save();
  c.globalAlpha=alpha;
  const right=`M1095 379.3C1097 ${370-2.65*up} 1109 ${375-5.8*up} 1123 370`;
  eye(c,right+'Q1104 383.6 1095 379.3',1107+dx,375-2.7*up,8.05);
  draw(c,right+`L1129 367Q1126 370.4 1122 371.2C1108 ${376-5.8*up} 1099 ${373-3*up} 1095 379.3`,'#26132a');
  const left=`M1045 387.7Q1056 ${380-3.7*up} 1063.4 387.8`;
  eye(c,left+'Q1054 395 1045 387.7',1054+.7*dx,388-1.95*up,6.15);
  draw(c,left+`Q1057 ${383.8-3.7*up} 1045 388.6`,'#24152e');
  rim(c);
  c.restore();
}

// Reflections of the window travel over the lower edge of the near lens
// as its normal changes. Leave both pupils and the rims legible.
function reflection(c,lift,turn) {
  if(lift<=0) return;
  c.save();
  c.globalAlpha=lift;
  c.clip(new Path2D('M1081 381C1081 358 1114 357 1123 376C1144 419 1084 414 1081 381Z'));
  const x=1143-62*turn,y=410-12*lift;
  const light=c.createLinearGradient(x-7,y-7,x+8,y+4);
  light.addColorStop(0,'#c4efff00');
  light.addColorStop(.4,'#d6f7ff38');
  light.addColorStop(.5,'#effdff48');
  light.addColorStop(.58,'#adf0ff08');
  light.addColorStop(.83,'#86d6ff24');
  light.addColorStop(1,'#a8e7ff00');
  c.fillStyle=light;c.fillRect(1080,383,51,26);
  const blue=c.createLinearGradient(1101,380,1104,405);
  blue.addColorStop(0,'#4baaff00');blue.addColorStop(1,'#88e2ff30');
  c.fillStyle=blue;c.fillRect(1080,380,51,30);
  c.restore();
}

// Minimum-jerk joint motion. The eyes acquire a fish before the head
// follows, and find the page again while the shoulders are still settling.
function glance(c,t,head,target) {
  function move(start,end) {
    const u=Math.min(1,Math.max(0,(t-start)/(end-start)));
    return u*u*u*(10+u*(6*u-15));
  }
  const pulse=(a,b,d,e)=>move(a,b)-move(d,e);
  const up=pulse(.039,.083,.647,.73);
  const lift=pulse(.058,.271,.681,.938),turn=pulse(.060,.284,.667,.93);
  const lean=pulse(.095,.369,.7,.994)-.22*pulse(.382,.61,.722,.944);
  const breath=pulse(.038,.324,.354,.678)+.52*pulse(.604,.775,.796,.992);
  const notice=pulse(.074,.235,.235,.398),nod=pulse(.811,.912,.912,.995);
  const {x,y}=target?.()??{x:640+140*t,y:130};
  const high=(180-y)/156,side=(x-650)/240;
  const follow=pulse(.265,.405,.609,.715);
  const blinkTime=(t-.648)/.059;
  const closing=blinkTime>0 && blinkTime<1;
  const focus=closing ? 1-pulse(.648,.663,.682,.707) : 1;
  const dx=-5.5+2.1*side+.65*follow+.8*move(.443,.465);
  gaze(c,up*dx,up*(1.24+.27*high),smooth(up*2)*focus);
  if(closing) blink(c,blinkTime);
  reflection(c,lift,turn);
  soften(c,.72*pulse(.268,.476,.61,.821));
  head.draw({
    lift:lift*(.99+.135*high)+.066*notice-.055*follow-.034*nod,
    turn:turn*(1.04-.19*side)+.052*notice-.064*move(.45,.659)*turn,
    lean,breath,
    sway:2.8*(pulse(.051,.151,.151,.267)-.66*pulse(.192,.303,.303,.422)
      -pulse(.687,.793,.793,.914)+.55*nod),
    mix:pulse(0,.053,.95,1)
  });
}

function followText(c,t) {
  // Short fixations separated by quick jumps, then a return to the next line.
  const step=start=>smooth((t-start)/.045);
  const x=-2.8+2*step(.16)+2.1*step(.3)+1.6*step(.42)-5.7*step(.52)+2.6*step(.66)+2*step(.79);
  const k=pulse(t,.08,.11);
  gaze(c,x*k,0,k);
}

function soften(c,k) {
  if(!k) return;
  c.save();
  c.globalAlpha=k;
  const glow=c.createRadialGradient(1118,415,0,1118,415,19);
  glow.addColorStop(0,'#f4616a40');
  glow.addColorStop(1,'#f4616a00');
  c.fillStyle=glow;
  c.fillRect(1099,396,38,38);
  // Blend the old lip corner into the cheek. Preserve the illuminated lip.
  const x=1127+1.2*k, y=431.5-2.8*k;
  const cheek=c.createRadialGradient(1125,432,4,1125,432,10);
  cheek.addColorStop(0,'#dfa9a6');
  cheek.addColorStop(1,'#dfa9a600');
  c.fillStyle=cheek;
  c.fillRect(1115,422,20,20);
  const lip=c.createLinearGradient(1116,435,1119,440);
  lip.addColorStop(0,'#bb5264');
  lip.addColorStop(1,'#e29c9a');
  draw(c,`M1101 444Q1115 437 ${x} ${y}Q1118 442.5 1101 447Z`,lip);
  draw(c,`M1094 445Q1115 439 ${x} ${y-.5}Q${x+2} ${y+1.5} 1094 445.7`,'#72243a');
  draw(c,`M1111 439Q1122 ${y+2} ${x} ${y-.5}Q${x+2} ${y+1.7} 1111 439`,'#46152b');
  c.restore();
}

function smile(c,t) {
  soften(c,pulse(t,.32,.37));
  lids(c,pulse(t,.24,.42));
}

function doubleBlink(c,t) {
  if(t<.4) blink(c,t/.4);
  else if(t>.59) blink(c,(t-.59)/.41);
}

// Alternate ordinary blinks with a shuffled selection of longer expressions.
// Refilling the bag only when empty keeps one expression from dominating.
function expressions() {
  const choices=[[4950,glance],[2180,followText],[1780,smile],[610,doubleBlink]];
  let bag=choices.slice(1),previous,special=false;
  return first=>{
    const delay=first?1650+Math.random()*1500:3000+Math.random()*4200;
    if(first || !special) {
      special=true;
      return [delay,235+Math.random()*60,blink];
    }
    special=false;
    // Let the first sheet settle before looking up, then resume random timing.
    if(!previous) {
      previous=choices[0];
      return [5500,...previous];
    }
    if(!bag.length)bag=choices.slice();
    const available=bag.filter(item=>item!==previous);
    previous=available[Math.floor(Math.random()*available.length)];
    bag.splice(bag.indexOf(previous),1);
    return [delay,...previous];
  };
}

// Sleep between actions. The two small layers can enter and leave the
// viewport independently when the camera moves, especially in portrait.
function occasional(canvas,busy,next,action,head,findFish) {
  const c=canvas.getContext('2d');
  if(!c) return ()=>{};
  c.scale(canvas.width/canvas.offsetWidth,canvas.height/canvas.offsetHeight);
  c.translate(-canvas.offsetLeft,-canvas.offsetTop);
  let enabled=false,visible=false,timer,frame;
  function clear() {
    c.save();
    c.resetTransform();
    c.clearRect(0,0,canvas.width,canvas.height);
    c.restore();
  }
  function stop() {
    clear();
    if(action.owner===canvas) action.owner=null;
    head?.reset();
  }
  function schedule(first) {
    const [delay,span,draw]=next(first);
    timer=setTimeout(function startAction(){
      // Wait for the other movement to finish. Ordinary blinks can overlap a turn.
      const exclusive=draw===glance || draw===turnPage;
      if(busy() || (exclusive && action.owner)) {
        timer=setTimeout(startAction,650);
        return;
      }
      if(exclusive) action.owner=canvas;
      const target=draw===glance && findFish ? findFish() : null;
      const start=performance.now();
      function step(now) {
        const t=(now-start)/span;
        // Don't snap back to the reading pose during the camera's zoom.
        if(t>=1 || (draw!==glance && busy())) {stop();schedule(false);return}
        clear();
        draw(c,Math.max(0,t),head,target);
        frame=requestAnimationFrame(step);
      }
      frame=requestAnimationFrame(step);
    },delay);
  }
  function update() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    stop();
    if(enabled && visible && !document.hidden) {head?.prepare();schedule(true)}
  }
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    update();
  }).observe(canvas);
  document.addEventListener('visibilitychange',update);
  return on=>{if(enabled!==on) {enabled=on;update()}};
}

export function reading(busy,findFish) {
  const action={owner:null};
  const paper=occasional(document.querySelector('#book-leaf'),busy,first=>[
    first?3500+Math.random()*2200:19000+Math.random()*23000,
    1550+Math.random()*400,turnPage
  ],action);
  const eyes=document.querySelector('#expression');
  const face=occasional(eyes,busy,expressions(),action,portrait(eyes),findFish);
  return on=>{paper(on);face(on)};
}
