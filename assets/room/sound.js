const $=s=>document.querySelector(s);
const pad=n=>String(n).padStart(2,'0');
const time=s=>[...(s>=3600?[Math.floor(s/3600)]:[]),Math.floor(s/60)%60,Math.floor(s%60)].map(pad).join(':');

export function clock({notice,get,set,onPhase}) {
  const values=get('durations',{cycles:1,focus:25,rest:2});
  const setup=$('.timer-setup'), mini=$('#ticking'), play=$('.timer-play');
  let mode='pomodoro', running=false, elapsed=0, started, lastPhase, interval;
  function draw() {
    const seconds=Math.floor((elapsed+(running?Date.now()-started:0))/1000);
    const watch=mode==='stopwatch', active=running||elapsed>0;
    const focus=values.focus*60, period=focus+values.rest*60;
    const cycle=Math.floor(seconds/period)+1, rest=seconds%period>=focus;
    if(!watch&&cycle>values.cycles) {notice('本次专注已完成'); reset(); return}
    const label=watch?'秒表':(rest?'休息':'专注')+'　'+cycle+' / '+values.cycles;
    if(lastPhase && lastPhase!==label) notice(label);
    lastPhase=label;
    onPhase(!running?'idle':watch||!rest?'focus':'break');
    const left=(rest?period:focus)-seconds%period;
    const output=time(watch?seconds:left);
    setup.hidden=watch||active;
    $('#phase').textContent=active&&!running?'已暂停':label;
    $('#remaining').textContent=output;
    $('#remaining').classList.toggle('long',output.length>5);
    // Both the brass hourglass on the desk and the timer use this SVG.
    const progress=watch?seconds%60/60:1-left/(rest?period-focus:focus);
    $('#sand-top').setAttribute('transform','translate(0 '+(558-52*Math.cbrt(1-progress))+')');
    $('#sand-base').setAttribute('transform','translate(0 '+(626-35*Math.sqrt(progress))+')');
    $('#falling').classList.toggle('pour',running);
    mini.hidden=!active;
    mini.textContent=active?output:'';
    mini.parentElement.classList.toggle('timing',active);
    mini.parentElement.setAttribute('aria-label',active?(running?label:'已暂停')+' '+output:'沙漏 · 番茄钟与秒表');
    play.textContent=running?'暂停':active?'继续':watch?'开始计时':'开始专注';
  }
  function reset() {
    clearInterval(interval);
    running=false; elapsed=0; lastPhase='';
    for(const key of Object.keys(values)) $('#'+key).value=values[key];
    for(const b of document.querySelectorAll('.timer-modes button')) b.setAttribute('aria-pressed',b.dataset.act===mode);
    draw();
  }
  function start() {
    if(running) {elapsed+=Date.now()-started; clearInterval(interval)}
    else {started=Date.now();interval=setInterval(draw,1000)}
    running=!running;
    draw();
  }
  function step(key,amount) {
    values[key]=Math.min(key==='cycles'?12:99,Math.max(1,values[key]+Number(amount)));
    set('durations',values);
    reset();
  }
  function select(next) {
    if(next===mode) return;
    mode=next;
    reset();
  }
  reset();
  return {reset,start,step,pomodoro:()=>select('pomodoro'),stopwatch:()=>select('stopwatch')};
}

// Render a small original ambient piece locally, only after a playback gesture.
const music=[
  {name:'深海来信',root:50,bpm:64,notes:[0,7,14,16,19,14,7,4]},
  {name:'月光浮游',root:53,bpm:72,notes:[0,12,7,15,19,10,7,3]},
  {name:'蓝色时差',root:48,bpm:56,notes:[0,7,12,16,21,19,14,7]}
];
const recording=document.querySelector('#tracks').dataset.recording;
if(recording) music.unshift({name:'愿与愁 · 林俊杰',file:recording,duration:231.587});
const seconds=i=>music[i].duration || 96*60/music[i].bpm;
async function compose(i) {
  const {root,bpm,notes}=music[i], beat=60/bpm;
  const ctx=new OfflineAudioContext(1,Math.floor(seconds(i)*22050),22050);
  function tone(pitch,t,length,attack,level) {
    const osc=ctx.createOscillator(), vol=ctx.createGain();
    osc.frequency.value=440*2**((pitch-69)/12);
    vol.gain.setValueAtTime(0,t);
    vol.gain.linearRampToValueAtTime(level,t+attack);
    vol.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.connect(vol).connect(ctx.destination);
    osc.start(t); osc.stop(t+length);
  }
  for(let bar=0;bar<12;bar++) {
    const chord=root+[0,-5,-3,-7][bar%4], start=bar*8*beat;
    for(const n of [-12,0,7,14]) tone(chord+n,start,10*beat,1.9,.062);
    for(let j=0;j<8;j++) {
      if((j+bar)%5===4) continue;
      const pitch=chord+notes[(j+bar*3)%8]+12;
      const t=start+j*beat;
      tone(pitch,t,5.5*beat,.054,.105);
      tone(pitch+12,t,2.8*beat,.014,.024);
      tone(pitch,t+beat*.75,3.4*beat,.1,.032);
    }
  }
  const buffer=await ctx.startRendering();
  const samples=buffer.getChannelData(0);
  for(let j=0;j<44100;j++) samples[samples.length-1-j]*=j/44100;
  return buffer;
}
export function player({notice,get,set}) {
  let ctx,volume,src,index=0,playing=false,offset=0,started=0,shuffle=false,cache,version=0;
  const audio=new Audio();
  audio.preload='none';
  audio.onended=()=>next();
  let pending=0;
  const gain=$('#gain'), seek=$('#seek'), songs=$('#songs');
  gain.value=get('volume',38);
  music.forEach((song,i)=>{
    const el=document.createElement('button');
    const duration=document.createElement('small');
    el.textContent=pad(i+1)+'　'+song.name; duration.textContent=time(Math.floor(seconds(i)));
    el.append(duration);
    el.onclick=()=>{if(index===i) play(); else load(i)};
    songs.append(el);
  });
  function updateVolume() {
    audio.volume=+gain.value/100;
    if(volume) volume.gain.setTargetAtTime(gain.value/100,ctx.currentTime,.03);
    $('[data-act="volume"] use').setAttribute('href',+gain.value?'#volume':'#mute');
    if(+gain.value) set('volume',+gain.value);
  }
  function progress() {
    clearTimeout(pending);
    const s=playing&&music[index].file ? audio.currentTime : playing&&src ? offset+ctx.currentTime-started:offset;
    seek.value=s/seconds(index)*100;
    $('#now-playing').style.setProperty('--played',seek.value+'%');
    seek.setAttribute('aria-valuetext',time(Math.floor(s))+' / '+time(Math.floor(seconds(index))));
    if(playing && (src||music[index].file)) pending=setTimeout(progress,250);
  }
  function draw() {
    document.body.classList.toggle('playing',playing);
    const label=playing?'暂停':offset>0?'继续':'播放';
    const [title,artist='海底电台']=music[index].name.split(' · ');
    $('#track').textContent=title;
    $('#artist').textContent=artist;
    $('#station').setAttribute('aria-label','打开播放列表，当前曲目 '+music[index].name);
    for(const b of document.querySelectorAll('[data-act="play"]')) {
      b.querySelector('use').setAttribute('href',playing?'#pause':'#play');
      b.setAttribute('aria-label',label+' '+music[index].name);
    }
    [...songs.children].forEach((b,i)=>{
      b.setAttribute('aria-pressed',i===index&&playing);
      b.classList.toggle('chosen',index===i);
      b.querySelector('small').textContent=i===index?label:time(seconds(i));
    });
    progress();
  }
  function pause() {
    version++;
    if(music[index].file&&playing) {offset=audio.currentTime;audio.pause()}
    if(src) {
      offset+=ctx.currentTime-started;
      src.onended=null; src.stop(); src.disconnect(); src=null;
    }
    playing=false; draw();
  }
  async function load(i,position=0) {
    pause();
    const current=version;
    if(i!==index) cache=null;
    index=i; offset=position; playing=true;
    draw();
    try {
      if(music[index].file) {
        if(!audio.getAttribute('src')) audio.src=music[index].file;
        audio.currentTime=position;
        await audio.play();
        return;
      }
      if(!ctx) {
        ctx=new AudioContext();
        volume=ctx.createGain(); volume.connect(ctx.destination); updateVolume();
      }
      await ctx.resume();
      if(version!==current) return;
      const buffer=await (cache??=compose(index));
      if(version!==current) return;
      src=ctx.createBufferSource();
      src.buffer=buffer;
      src.connect(volume); src.onended=next;
      started=ctx.currentTime;
      src.start(0,offset);
      progress();
    } catch {
      if(version===current) {cache=null; pause(); notice('浏览器无法启动音频，请重试')}
    }
  }
  function play() {if(playing) pause(); else load(index,offset)}
  function next() {load((index+1+(shuffle?Math.floor(Math.random()*(music.length-1)):0))%music.length)}
  gain.oninput=updateVolume;
  seek.oninput=()=>{
    const position=seconds(index)*seek.value/100;
    if(playing&&music[index].file) audio.currentTime=position;
    else if(playing) load(index,position); else {offset=position; progress()}
  };
  updateVolume(); draw();
  return {play,next,prev:()=>load((index+music.length-1)%music.length),
    shuffle:()=>{$('[data-act="shuffle"]').setAttribute('aria-pressed',shuffle=!shuffle)},
    volume:()=>{gain.value=+gain.value?0:get('volume',38); updateVolume()}};
}
