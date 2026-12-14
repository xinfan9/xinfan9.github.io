// The window is independent of the painted foreground and the camera.
export function aquarium(canvas) {
  const W = 1240, H = 640, tau = Math.PI * 2;
  const {sin, cos, random} = Math;
  const scale = Math.min(1.5, devicePixelRatio);
  canvas.width = W * scale;
  canvas.height = H * scale;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  const c = canvas.getContext('2d', {alpha:false});
  c.scale(scale, scale);
  const wrap = (x, period) => (x % period + period) % period;
  function shades(g, ...colors) {
    colors.forEach((col,i) => g.addColorStop(i/(colors.length-1), col));
    return g;
  }
  const gradient = (x,y,u,v,...colors) => shades(c.createLinearGradient(x,y,u,v), ...colors);
  function shape(path, fill, stroke, width=1) {
    const p = new Path2D(path);
    if (fill) {c.fillStyle=fill; c.fill(p)}
    if (stroke) {c.strokeStyle=stroke; c.lineWidth=width; c.stroke(p)}
    return p;
  }
  function oval(x,y,w,h,color) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,tau); c.fillStyle=color; c.fill();
  }
  const dust = Array.from({length:470}, () => [random()*W, random()*H, .32+random()**4*1.6, random()*tau]);
  const dots = Array.from({length:340}, () => [random()*810,random()*188,.4+random()*1.1]);
  const blue = gradient(170,0,370,540,'#087cdb','#0165b3','#0052a3');
  function water(t) {
    c.fillStyle=blue; c.fillRect(0,0,W,H);
    for(let i=0;i<10;i++){
      const x = i*130 + 55*sin(i*7 + t*.13);
      c.fillStyle = gradient(x,0,x,500,'#7fecff10','#6bd7ff00');
      c.beginPath(); c.moveTo(x,0); c.lineTo(x+45,0); c.lineTo(x-194,500); c.lineTo(x-260,500); c.fill();
    }
  }
  // Stroke phase travels down the peduncle to the flukes. The fins pitch separately.
  function whale(x,y,size,t) {
    c.save();
    c.translate(x,y+9*sin(t*.43)); c.rotate(.021*sin(.4*t)); c.scale(size,size);
    const phase = t*.76;
    const end = 126+48*sin(phase);
    const back = 106+22*sin(phase+.86);
    const tip = 107+64*sin(phase-.51);
    c.save();
    c.translate(246,106); c.rotate(.13*sin(phase+.6));
    shape('M0 0Q-54 89 -54 181Q-44 190 -32 178L61 7Z',gradient(-26,10,5,180,'#003e83','#0778bc'),'#70daee',1.4);
    c.restore();
    shape(`M762 ${end} C816 ${end-24} 844 ${tip-50} 910 ${tip-53} Q917 ${tip-52} 884 ${tip-29} L839 ${end+9} Q903 ${tip+11} 953 ${tip+75} Q957 ${tip+89} 922 ${tip+76} Q832 ${end+36} 762 ${end+18}Z`,
      gradient(860,tip-36,844,tip+69,'#7cd6ef','#136eb3','#013d82'),'#65c5ee',1.5);
    const outline = `M0 36 Q6 9 46 6 C188 -5 396 15 542 54 Q600 67 646 ${back-25} Q666 ${back-27} 676 ${back-36} Q669 ${back-20} 701 ${back-13} Q742 ${end-8} 810 ${end} L806 ${end+25} C736 ${end+28} 682 ${back+43} 594 ${back+59} C413 204 229 196 55 92 Q5 66 0 36Z`;
    const body = shape(outline,gradient(307,0,294,191,'#92e9fc','#3caee8','#065599','#074681','#0373bc'),'#72d3f5',1.6);
    c.save(); c.clip(body);
    shape(`M0 36 C27 4 206 26 365 49 Q610 ${back-23} 808 ${end+11} L858 -52H-10Z`, '#8eedff91');
    shape(`M-1 34Q6 8 203 30 C375 49 316 140 557 148 L914 ${end+13} V234 H-10Z`,gradient(100,18,80,156,'#073265','#055295','#0486c6'));
    for(let i=0;i<26;i++){
      const start=9+i*8;
      shape(`M${start} ${29-i*.16+sin(i*.4)*2} C${start-23} 57 ${192+i*6} ${175-i*2} ${327+i*8.4} ${194-i*1.4}`,null,'#6bdaff66',1.3);
    }
    for(const [u,v,r] of dots) if(v<24+.095*u || u>385) oval(u,v,r,r,'#b1f1ff50');
    shape('M0 36 Q23 8 204 29 Q290 38 340 76', null,'#99e6ff9c',2);
    c.restore();
    oval(254,43,5,3.5,'#063063'); oval(253,42,1.6,1,'#edffff');
    c.save(); c.translate(341,72); c.rotate(-.12+.19*sin(phase-.36));
    shape('M0 0Q23 -1 48 19 C83 59 82 132 137 223 Q143 243 121 229 C42 170 39 66 0 0Z',
      gradient(20,10,119,226,'#72d7f6','#238cc9','#49a5d9','#2068a9'),'#83dbff',1.7);
    shape('M6 8 C35 56 47 174 130 232 C50 132 71 64 6 8', '#b4f5ff52');
    c.restore(); c.restore();
  }
  const jellies = [[135,346,62,'#fafeb0'],[503,78,50,'#ffb1fb'],[231,503,44,'#b1aeff'],
    [1100,150,44,'#8ffff1'],[801,381,35,'#ffa1df'],[690,73,62,'#b8c9ff'],[964,558,58,'#fda9ff'],[581,484,26,'#c8b8ff']];
  function jelly([x,y,r,color],i,t) {
    const phase = t*1.9+i*2.4, pulse=sin(phase);
    c.save();
    c.translate(x+39*sin(.21*t+i*5),wrap(y+165-t*(5+i*.65)+3*cos(phase),880)-165);
    c.rotate(.28*sin(i+.4*t));
    c.scale(r/50,r/50);
    c.globalAlpha=.92;
    const glow = shades(c.createRadialGradient(0,0,0,0,0,84),color+'69',color+'00');
    oval(0,0,84,84,glow);
    for(let j=-3;j<=3;j++){
      const anchor=j*(11-.85*pulse), h=66-3*j*j;
      const sway=sin(phase*.8+j*.75)*10;
      shape(`M${anchor-4} 0 Q${anchor+sway-7} 21 ${anchor-sway-3} 36 Q${anchor-9} ${h-8} ${anchor+sway} ${h+6} Q${anchor-1} ${h-4} ${anchor-sway+5} 36 Q${anchor+sway+9} 21 ${anchor+4} 0Z`,gradient(anchor-6,0,anchor+6,0,color+'df',color+'70',color+'cf'));
    }
    c.scale(1-pulse*.092,1+pulse*.12);
    shape('M-50 2 C-51 -60 48 -62 50 1 Q47 14 35 8 Q27 17 17 9 Q1 18 -9 10 Q-25 17 -32 9 Q-46 16 -50 2Z',
      shades(c.createRadialGradient(-1,16,6,0,10,56),'#395298a1',color+'75',color),color,1.6);
    shape('M-45 4Q-16 -8 45 4M-40 -17Q-32 -34 -11 -38',null,'#ffffff80',1.6);
    c.restore();
  }
  function school(t,offset,direction) {
    for(let i=0;i<9;i++) {
      const x = wrap(offset+t*direction*54+i*53+34*sin(i*43+t*.63),1580)-170;
      const y = 178+105*sin(i*6.67+offset)+38*sin(t*.57+i)+.06*x;
      const color = ['#ffffb1','#a0ffff','#ffb8f1','#cad6ff'][i%4];
      const s = .46+(i%5)*.17;
      c.save(); c.translate(x,y); c.scale(-s*direction,s); c.rotate(.15*sin(t+i));
      oval(0,0,43,43,shades(c.createRadialGradient(0,0,1,0,0,41),color+'a1',color+'00'));
      shape('M-27 2L-24 -6L-15 -9L-15 -16L1 -14L9 -9L24 2L9 10L-6 12L-23 9Z',color);
      c.translate(17,2); c.scale(.74+.33*sin(6*t+i),1);
      shape('M-1 0L19 -11L16 0L19 11Z',color); c.restore();
    }
  }
  function paint(t) {
    water(t);
    school(t*.65,575,1);
    // A more distant pass during the gap between two close passes.
    const x=1240-wrap(t*19+1045,2350);
    if(wrap(t*19+1045-1665,2350)<1300) {
      c.save(); c.globalAlpha=.43;
      whale(1240-wrap(t*19+1045-1665,2350)*1.43,230,.57,t+2);
      c.restore();
    }
    whale(x,111,.96,t);
    for(const [u,v,r,k] of dust) {
      const x=u+12*sin(t*.24+k), y=wrap(v-t*r*5,H);
      c.globalAlpha=.45+.36*sin(t+k);
      oval(x,y,r,r,'#bcf2ff');
    }
    c.globalAlpha=1;
    jellies.forEach((j,i)=>jelly(j,i,t));
    school(t,1058,-1);
  }
  let id, elapsed=0, last=0, enabled;
  function frame(now) {
    if (now-last>=31) {
      elapsed+=Math.min(now-last,90)/1000;
      last=now; paint(elapsed);
    }
    id=requestAnimationFrame(frame);
  }
  function update() {
    cancelAnimationFrame(id);
    if(enabled && !document.hidden) {last=performance.now(); paint(elapsed); id=requestAnimationFrame(frame)}
  }
  document.addEventListener('visibilitychange',update);
  return on => {enabled = on; update()};
}
