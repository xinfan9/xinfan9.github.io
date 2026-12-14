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

function paint(c,t) {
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

// The existing eyes remain visible through the narrowing opening. Only the
// lids and lash lines are painted. The light on the glasses stays in front.
function blink(c,t) {
  const k=smooth(t/.32)*(1-smooth((t-.44)/.56));
  const draw=(path,color,width)=>{
    const p=new Path2D(path);
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
    else {c.fillStyle=color;c.fill(p)}
  };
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
  draw(`M1095 379.2Q1093.7 371.4 1098 370.3L1112 367.8Q1124 367 1133 365Q1131 369 1126.4 371${near}`,skin(1103,369,11.4));
  draw(`M1095 379.2C1104.5 ${383-k*2} 1118 ${375.6-k*.4} 1126.4 371Q1110 384 1095 380Z`,'#d58a89');
  draw(`M1126.4 371${near}C1103 ${374.1+k*8.7} 1119 ${370.8+k*7.0} 1129 ${366.8+k*2.5}Z`,'#321c30');
  draw(`M1097 373.5Q1107 ${368+k*4} 1118 368`,'#8c434b77',.6);
  draw('M1115 365.9Q1121.2 368 1124 374.5','#713949aa',1.65);
  draw('M1115 366.7Q1120 368.3 1122.4 373.5','#d8b1bcab',.85);

  const far=`C1050 ${382.8+k*9} 1059 ${382.7+k*8.6} 1063.6 388.2`;
  draw(`M1044.6 387.5L1044.3 383.3Q1058 380.6 1063.6 385.5V388.2C1059 ${382.7+k*8.6} 1050 ${382.8+k*9} 1044.6 387.5`,skin(1052,382,11));
  draw(`M1044.6 387.5C1049 ${394.2-k*2.6} 1059 ${392.6-k*1.4} 1063.6 388.2Q1053 395.4 1047 391Z`,'#c58984');
  draw(`M1044.6 387.5${far}C1058 ${384.9+k*8.3} 1050 ${385.1+k*8.9} 1044 387.9Z`,'#30182e');
  c.restore();
}

// Sleep between actions. The two small layers can enter and leave the
// viewport independently when the camera moves, especially in portrait.
function occasional(canvas,draw,busy,wait,duration) {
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
  function schedule(first) {
    timer=setTimeout(()=>{
      if(busy()) {schedule(true);return}
      const start=performance.now(),span=duration();
      function step(now) {
        clear();
        const t=(now-start)/span;
        if(t>=1 || busy()) {schedule(false);return}
        draw(c,Math.max(0,t));
        frame=requestAnimationFrame(step);
      }
      frame=requestAnimationFrame(step);
    },wait(first));
  }
  function update() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    clear();
    if(enabled && visible && !document.hidden) schedule(true);
  }
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    update();
  }).observe(canvas);
  document.addEventListener('visibilitychange',update);
  return on=>{if(enabled!==on) {enabled=on;update()}};
}

export function reading(busy) {
  const paper=occasional(document.querySelector('#book-leaf'),paint,busy,
    first=>first?3500+Math.random()*2200:19000+Math.random()*23000,
    ()=>1550+Math.random()*400);
  const lids=occasional(document.querySelector('#eyelids'),blink,busy,
    first=>first?1650+Math.random()*1500:3000+Math.random()*4800,
    ()=>235+Math.random()*60);
  return on=>{paper(on);lids(on)};
}
