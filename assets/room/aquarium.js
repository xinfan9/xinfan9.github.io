// All positions are in the reef illustration's coordinates. The window mask
// stays fixed to the furniture as the swimming layer moves with the camera.
export function aquarium(canvas) {
  const {sin,cos,PI,random,hypot}=Math, tau=PI*2;
  const W=1370,H=520,ratio=Math.min(1.5,devicePixelRatio);
  canvas.width=W*ratio;canvas.height=H*ratio;
  Object.assign(canvas.style,{position:'absolute',left:'145px',top:'-40px',width:W+'px',height:H+'px'});
  const c=canvas.getContext('2d');
  c.scale(ratio,ratio);c.translate(-145,40);
  c.lineCap=c.lineJoin='round';
  const wrap=(v,n)=>(v%n+n)%n;
  const clamp=(v,low,high)=>Math.min(high,Math.max(low,v));
  function brush(c) {
    function gradient(y1,y2,...colors) {
      const g=c.createLinearGradient(0,y1,0,y2);
      colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
      return g;
    }
    function shape(d,fill,stroke,w=1) {
      const path=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(path)}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(path)}
      return path;
    }
    function oval(x,y,w,h,color) {
      c.beginPath(); c.ellipse(x,y,w,h,0,0,tau); c.fillStyle=color; c.fill();
    }
    return {gradient,shape,oval};
  }
  const {gradient,shape,oval}=brush(c);
  // Draw artwork once at high resolution. Keep pose and tail beats independent.
  function sprite(x,y,w,h,paint) {
    const tile=document.createElement('canvas');
    tile.width=w*2;tile.height=h*2;
    const ctx=tile.getContext('2d');
    ctx.scale(2,2);ctx.translate(-x,-y);
    ctx.lineCap=ctx.lineJoin='round';
    paint(ctx,brush(ctx));
    return tile;
  }
  const glint=sprite(-11,-11,22,22,(ctx,{oval})=>{
    oval(0,0,10,10,'#b6ffff26');
    ctx.lineWidth=1.2;ctx.strokeStyle='#beffffa0';ctx.stroke();
    oval(-2.4,-5.5,3.2,1.8,'#f8ffffc9');
  });
  function bubble(x,y,r) {
    const size=1.1*r;
    c.drawImage(glint,x-size,y-size,2*size,2*size);
  }
  const shaft=gradient(-35,377,'#a2ffff23','#81fbff00');
  const dust=Array.from({length:175},()=>[170+random()*1300,random()*H,.45+random()**3*1.7,random()*tau]);
  function water(t) {
    for(let i=0;i<7;i++) {
      const x=190+210*i+32*sin(i*2+t*.17);
      c.fillStyle=shaft;
      c.beginPath(); c.moveTo(x,-35);c.lineTo(x+31,-35);c.lineTo(x-135,402);c.lineTo(x-209,402);c.fill();
    }
    for(const [u,v,r,k] of dust) {
      const x=u+17*sin(t*.37+k),y=wrap(v-t*r*6,H)-40;
      c.globalAlpha=.44+.39*sin(t+k);
      oval(x,y,r,r,'#ebffff');
    }
    c.globalAlpha=1;
    for(let i=0;i<32;i++) {
      const y=wrap(i*179-t*(22+9*sin(i*5)),H)-40;
      bubble([322,511,733,997,1306][i%5]+sin(i*7)*18+10*sin(y*.04+i),y,2.1+2.8*(1+cos(i*4)));
    }
  }

  const palettes=[
    ['#fff795','#ff9a2f','#f0443b','#922b64'],
    ['#aaffff','#27e4ed','#1e7de0','#30257f'],
    ['#fff099','#ffe035','#f57b21','#ac406b'],
    ['#ffd6f1','#ff83af','#a141cb','#4e369c']
  ];
  const sprites=palettes.map((tone,color)=>{
    const tail=sprite(-21,-15,28,30,(ctx,{gradient,shape})=>{
      const fin=gradient(-20,18,...tone);
      shape('M4 -2Q-11 -13 -19 -12Q-13 0 -18 13Q-7 10 3 3Z',fin,tone[3],1.1);
    });
    const fish=sprite(-22,-21,48,42,(c,{gradient,shape,oval})=>{
      const fin=gradient(-20,18,...tone);
      shape('M-15 -4Q-15 -21 2 -18L10 -9L-1 9Q-5 21 -15 16L-10 6Z',fin,tone[3]);
      const body=shape('M-19 -2Q-3 -23 18 -8Q29 1 13 9Q-3 18 -19 3Z',gradient(-14,13,...tone),tone[3],1.2);
      c.save();c.clip(body);
      shape('M-25 1Q2 14 26 0L18 12H-18Z','#fffbc9b5');
      if(color===0||color===1) {
        for(const dx of [-12,4]){
          c.save();c.translate(dx,0);
          shape('M0 -13Q-7 0 0 13',null,'#381d63',7);
          shape('M0 -13Q-7 0 0 13',null,'#fffcdb',4);
          c.restore();
        }
      } else shape('M-19 0Q-8 -4 3 -4L-4 0L3 2Q-7 4 -19 0','#fffce0af');
      c.restore();
      shape('M-10 -8Q-2 -15 11 -10',null,'#fffac9',1.6);
      oval(11,-3,5,5.5,'#fff7b1');oval(12,-3,3.9,4.2,'#271747');oval(13,-4,1.55,1.55,'#fff');
      shape('M16 3Q19 5 22 2',null,tone[3],1.2);
    });
    return {tail,fish};
  });
  function minnow(x,y,size,dir,color,phase,tilt=0) {
    const {tail,fish}=sprites[color];
    c.save();c.translate(x,y);c.scale(dir*size,size);c.rotate(tilt);
    const beat=.8+.28*sin(phase);
    c.drawImage(tail,-16-21*beat,-15,28*beat,30);
    c.drawImage(fish,-22,-21,48,42);
    c.restore();
  }

  // A speckled reef grouper. The dorsal spines, tail stroke, operculum and
  // lower jaw have separate motion. The lip is 78px ahead of its centre.
  function grouper(f,gape,swallow) {
    const wave=sin(f.beat);
    c.save();c.translate(f.x,f.y);c.scale(f.dir,1);c.rotate(f.pitch);
    const trim='#382566';
    const fin=gradient(-52,46,'#fffca6','#ff9e35','#eb3660','#9e226c','#ffac36');
    c.save();c.translate(-70,0);c.scale(.88+.2*wave,1);c.rotate(.12*sin(f.beat-.7));
    shape('M8 -9C-16 -16 -42 -47 -65 -37Q-49 -8 -61 35Q-45 44 -9 17 8 10Z',fin,trim,2.1);
    for(let i=-2;i<=2;i++)shape(`M-5 0L-51 ${i*13}`,null,'#ffdb8599',2.1);
    c.restore();
    shape('M-71 -6Q-71 -27 -51 -36L-55 -46L-32 -44L-38 -55L-11 -51L-19 -65Q21 -61 36 -35L-5 26Q-34 65 -59 53L-54 31L-69 26Z',fin,trim,2.4);
    shape('M-37 -47L-15 -35M-11 -58L6 -42M-45 47L-28 35',null,'#fff396',2.3);
    const lower=51+swallow*5;
    const face=shape(`M-80 -10C-39 -31 -20 -64 33 -44Q61 -36 77 ${-2-14*gape}Q82 3 72 9Q82 11 75 19C43 ${lower+13} -8 ${lower+3} -44 28L-80 10Z`,
      gradient(-49,lower,'#fff88b','#ffaa30','#ff6240','#f04759','#ad2665'),trim,2);
    c.save();c.clip(face);
    shape('M-85 -19C-17 -46 -18 -64 58 -34C-6 -50 -3 -22 -46 -11Z','#fffa9ea8');
    shape(`M-74 7C-18 28 3 13 25 16Q62 20 85 6L73 58H-31Z`,gradient(10,lower,'#fffed6','#ffcb79','#f28f71'));
    for(let i=0;i<24;i++){
      const x=-67+(i%7)*13+6*sin(i),y=-41+Math.floor(i/7)*14+5*sin(7*i);
      oval(x,y,4.6,3.9,'#b3385a87'); oval(x,y+1,3.7,2.7,'#772a6885');
    }
    shape('M17 -19Q5 -3 20 18',null,'#af3d5abf',2.7);
    c.restore();
    c.save();c.translate(-1,5);c.rotate(-.16+.25*sin(f.beat*.73));
    shape('M0 0C-15 -5 -37 0 -46 16Q-49 35 -25 33Q-5 26 0 0Z',fin,trim,1.7);
    shape('M-6 6L-39 20M-9 13L-32 28',null,'#ffdc82bf',2);
    c.restore();
    oval(42,-14,17,18,trim);oval(42,-15,15.2,16,'#fffdd9');
    oval(46,-15,11.7,13,'#4995be');oval(48,-15,9.5,11,'#201443');
    oval(51,-19,4.2,4.2,'white'); oval(45,-10,2.1,1.8,'#78dafa');
    shape('M25 -30Q36 -40 56 -33',null,'#af3760',3.4);
    shape('M-36 -29Q-9 -49 17 -45',null,'#fff8a7',3);
    oval(65,-12,2.6,1.7,'#ac3d43');
    const top=5-19*gape,bottom=9+21*gape;
    if(gape>.01) {
      shape(`M44 10Q66 12 76 ${top}L81 ${top+2}Q73 9 80 ${bottom-1}Q54 ${bottom} 44 10Z`,'#421437');
      shape(`M51 13Q59 ${12+11*gape} 73 ${bottom-2}L55 ${bottom-4}Z`,'#ef637e');
      shape(`M43 10Q61 ${bottom+1} 81 ${bottom-2}Q76 ${bottom+13} 50 ${bottom+9}L29 32Z`,'#ffd38b');
      shape(`M43 10Q56 ${bottom+3} 79 ${bottom-2}`,null,'#98264d',4);
    }
    shape(`M41 8Q54 17 78 ${top}`,null,trim,4);
    shape(`M55 9Q68 8 78 ${top-3}`,null,'#ffb553',3);
    c.restore();
  }

  let hunter,shoal,prey,burst,elapsed=0;
  function encounter(dir,first=false) {
    const portrait=innerWidth<innerHeight&&first;
    const lane=portrait?103:first?185:130+random()*110;
    const x=dir>0?(first?(portrait?503:245):63):1575;
    hunter={dir,x,y:lane+30,pitch:0,speed:78,beat:0,mode:'swim',age:0};
    canvas.dataset.hunt='swim';
    // Meet in the clear centre pane. On a portrait screen the visible pane
    // is further right until the visitor selects the reef close-up.
    const lead=first?273:dir>0?391:632;
    shoal=Array.from({length:7},(_,i)=>({
      x:x+dir*(lead+i*27), y:lane+(i%2?1:-1)*Math.min(i*20,72),size:i===0?.94:.51+random()*.27,
      color:i===0?1:(i+1)%4,speed:32,vy:0,seed:random()*tau
    }));
    prey=shoal[0];prey.flee=!first&&random()<.22;
    burst=null;
  }
  encounter(1,true);
  const mode=value=>{hunter.mode=value;hunter.age=0;canvas.dataset.hunt=value};
  function swim(dt,t) {
    const f=hunter,d=f.dir;
    f.age+=dt;
    if(f.mode==='swim'&&d*(prey.x-f.x)<196)mode('chase');
    const chasing=f.mode==='chase';
    const speed=chasing?218:f.mode==='gulp'?67:93;
    f.speed+=(speed-f.speed)*(1-Math.exp(-3.6*dt));
    f.beat+=dt*(3.6+f.speed*.022);
    for(const fish of shoal) {
      const close=chasing&&d*(fish.x-f.x)<337;
      const split=close&&fish!==prey;
      const flee=close&&fish.flee&&d*(fish.x-f.x)<124;
      const vx=flee?291:split?160:close?70:32;
      const vy=flee?-164:split?(fish.y>prey.y?103:-103):13*sin(t*2+fish.seed);
      fish.speed+=(vx-fish.speed)*(1-Math.exp(-8*dt));
      fish.vy+=(vy-fish.vy)*(1-Math.exp(-6*dt));
      fish.x+=fish.speed*d*dt;fish.y=clamp(fish.y+fish.vy*dt,23,388);
    }
    const dy=chasing?clamp((prey.y-f.y-7)*2.4,-104,104):22*sin(t*1.35);
    f.y+=dy*dt;f.x+=d*f.speed*dt;
    f.pitch+=(dy/f.speed*.47-f.pitch)*(1-Math.exp(-5*dt));
    const lipX=f.x+d*(78*cos(f.pitch)-7*sin(f.pitch)),lipY=f.y+78*sin(f.pitch)+7*cos(f.pitch);
    const distance=hypot(lipX-prey.x,lipY-prey.y);
    if(chasing&&distance<10) {
      // Only a physical mouth contact consumes a fish. The surrounding
      // school continues fleeing and the next group enters from upstream.
      burst={x:lipX,y:lipY,at:t};
      shoal=shoal.filter(fish=>fish!==prey);
      mode('gulp');
    } else if(chasing&&(f.age>2.5||d*(lipX-prey.x)>18))mode('miss');
    if(f.mode==='gulp'&&f.age>.58)mode('cruise');
    if(f.x>1605||f.x<50)encounter(-d);
  }
  function paint(t) {
    c.clearRect(145,-40,W,H);water(t);
    for(let i=0;i<18;i++) {
      const d=i<9?1:-1;
      const x=wrap(t*d*35+107*i+57*cos(3*i),1480)+110;
      const y=(d>0?84:281)+31*sin(.7*t+i*3)+24*sin(i);
      c.globalAlpha=.8;minnow(x,y,.36+(i%4)*.08,d,i%4,t*5+i,.1*cos(t+i));
    }
    c.globalAlpha=1;
    const f=hunter;
    for(const fish of shoal)minnow(fish.x,fish.y,fish.size,f.dir,fish.color,t*9+fish.seed,Math.atan2(fish.vy,fish.speed)*.67);
    const gulp=f.mode==='gulp';
    const gape=f.mode==='chase'?clamp((142-(prey.x-f.x)*f.dir)/43,0,1):gulp?clamp(1-f.age*6,0,1):0;
    grouper(f,gape,gulp?sin(f.age*PI/.58):0);
    if(gulp&&f.age<.14) {
      // The last part of the catch slides between the lips as the jaw closes.
      const size=prey.size*(1-f.age/.14);
      minnow(burst.x+f.dir*(4-12*f.age),burst.y,size,f.dir,prey.color,t*10);
    }
    if(burst) {
      const k=t-burst.at;
      if(k<1.4) {
        c.globalAlpha=1-k/1.4;
        for(let i=0;i<13;i++)bubble(burst.x+sin(i*19)*(6+k*56),burst.y-k*(42+i*6)+cos(i)*13,2+i%5);
        c.globalAlpha=1;
      }
    }
  }
  let id=null,last,enabled,visible=true;
  function frame(now) {
    if(now-last>=32) {
      const dt=Math.min(.09,(now-last)/1000);
      last=now;elapsed+=dt;swim(dt,elapsed);paint(elapsed);
    }
    id=requestAnimationFrame(frame);
  }
  function update() {
    if(enabled && visible && !document.hidden) {
      if(id!==null) return;
      last=performance.now();
      id=requestAnimationFrame(frame);
    } else if(id!==null) {
      cancelAnimationFrame(id);
      id=null;
    }
  }
  if('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      update();
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange',update);
  paint(0);
  return on=>{enabled=on;update()};
}
