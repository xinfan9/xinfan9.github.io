const $=s=>document.querySelector(s);
const pad=n=>String(n).padStart(2,'0');
const time=s=>[...(s>=3600?[Math.floor(s/3600)]:[]),Math.floor(s/60)%60,Math.floor(s%60)].map(pad).join(':');

export function clock({notice,get,set}) {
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

// One recording. Keep the controls in sync with the media element, including
// pauses from the OS and browsers that require a gesture for audible playback.
export function player({notice,get,set}) {
  const recording=$('#tracks').dataset.recording;
  const gain=$('#gain'), seek=$('#seek'), dock=$('#now-playing');
  const buttons=document.querySelectorAll('[data-act="play"]');
  const volumeButton=$('[data-act="volume"]');
  const elapsed=$('#elapsed'), length=$('#duration');
  const title=$('#track').textContent+' · '+$('#artist').textContent;
  if(!recording) {
    for(const control of [...buttons,volumeButton,gain,seek]) control.disabled=true;
    $('#artist').textContent='暂无录音';
    return {};
  }
  const audio=new Audio();
  audio.preload='none';
  audio.loop=true;
  audio.src=recording;
  gain.value=get('volume',38);
  function updateVolume() {
    const level=Number(gain.value);
    audio.muted=!level;
    audio.volume=level/100;
    volumeButton.querySelector('use').setAttribute('href',level?'#volume':'#mute');
    volumeButton.setAttribute('aria-label',level?'静音':'取消静音');
    if(level) set('volume',level);
  }
  function progress() {
    if(document.hidden) return;
    const duration=audio.duration;
    if(!Number.isFinite(duration) || !duration) return;
    const current=audio.currentTime;
    seek.value=current/duration*100;
    dock.style.setProperty('--played',seek.value+'%');
    const stamp=time(current);
    if(stamp!==elapsed.textContent || length.textContent!==time(duration)) {
      elapsed.textContent=stamp;
      length.textContent=time(duration);
      seek.setAttribute('aria-valuetext',stamp+' / '+length.textContent);
    }
  }
  function draw() {
    const active=!audio.paused;
    document.body.classList.toggle('playing',active);
    const label=active?'暂停':audio.currentTime>0?'继续':'播放';
    for(const b of buttons) {
      b.querySelector('use').setAttribute('href',active?'#pause':'#play');
      b.setAttribute('aria-label',label+' '+title);
    }
    progress();
  }
  function disarm() {
    document.removeEventListener('click',firstClick,true);
  }
  function firstClick(event) {
    if(!event.isTrusted || event.target.closest('[data-act="play"],[data-act="volume"],#gain,#seek')) return;
    disarm();
    if(audio.paused) start(false);
  }
  async function start(automatic) {
    try {
      await audio.play();
    } catch(error) {
      if(error.name==='AbortError') return;
      draw();
      if(automatic && error.name==='NotAllowedError') {
        document.addEventListener('click',firstClick,true);
      } else notice('音乐暂时无法播放，点播放重试');
    }
  }
  function play() {
    disarm();
    if(audio.paused) start(false);
    else audio.pause();
  }
  gain.oninput=updateVolume;
  seek.oninput=()=>{
    if(Number.isFinite(audio.duration)) audio.currentTime=audio.duration*seek.value/100;
  };
  audio.onloadedmetadata=audio.ontimeupdate=progress;
  audio.onplaying=audio.onpause=audio.onended=draw;
  document.addEventListener('visibilitychange',progress);
  updateVolume();
  draw();
  start(true);
  return {play,volume:()=>{gain.value=+gain.value?0:get('volume',38);updateVolume()}};
}
