// The paper date, digital clock and calendar all use the visitor's local day.
const $=selector=>document.querySelector(selector);
const pad=n=>String(n).padStart(2,'0');
const key=date=>[date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('-');
const weekday=date=>'周'+'日一二三四五六'[date.getDay()];

// Seven LED segments per digit, shared by the desk clock and the portrait view.
const segments=['M3 2h10','M15 4v10','M15 18v10','M3 30h10','M1 18v10','M1 4v10','M3 16h10'];
const numerals=['012345','12','01643','01623','5612','05623','056234','012','0123456','015623'];
function drawClock(now) {
  const value=pad(now.getHours())+':'+pad(now.getMinutes());
  const digits=value.replace(':','').split('');
  for(const face of document.querySelectorAll('time.digits')) {
    face.dateTime=value;
    face.setAttribute('aria-label',value);
    face.querySelectorAll('path').forEach((path,i)=>{
      const lit=numerals[digits[i]];
      path.setAttribute('d',[...lit].map(s=>segments[s]).join(''));
    });
  }
  const label=value+'，'+key(now)+' '+weekday(now)+'，查看日历';
  $('.clock').setAttribute('aria-label',label);
  $('.object[data-act=clock]').setAttribute('aria-label','电子钟 · '+label);
}

export function deskCalendar() {
  const sheet=$('#desk-date'), grid=$('#month-days'), notes=$('#calendar-notes');
  const byDay=new Map();
  for(const link of document.querySelectorAll('#shelf .article-row')) {
    const day=link.querySelector('time').textContent;
    if(!byDay.has(day)) byDay.set(day,new Map());
    byDay.get(day).set(link.href,link.querySelector('span').textContent);
  }
  let today,selected,wake;
  function paper(date) {
    sheet.dateTime=key(date);
    sheet.querySelector('span').textContent=(date.getMonth()+1)+' 月';
    sheet.querySelector('b').textContent=date.getDate();
    sheet.querySelector('small').textContent=weekday(date);
  }
  function render(date,focusDay=false) {
    selected=date;
    paper(date);
    const year=date.getFullYear(),month=date.getMonth();
    const count=new Date(year,month+1,0).getDate();
    $('#month-label').textContent=year+' 年 '+(month+1)+' 月';
    grid.replaceChildren();
    for(let n=1;n<=count;n++) {
      const day=new Date(year,month,n),id=key(day);
      const button=document.createElement('button');
      button.textContent=String(n);
      button.dataset.day=n;
      const total=byDay.get(id)?.size||0;
      button.setAttribute('aria-label',id+' '+weekday(day)+(total?'，'+total+' 篇笔记':''));
      button.setAttribute('aria-pressed',n===date.getDate());
      if(id===today) button.setAttribute('aria-current','date');
      if(total) button.className='with-notes';
      if(n===1) button.style.gridColumnStart=1+(day.getDay()+6)%7;
      button.tabIndex=n===date.getDate()?0:-1;
      grid.append(button);
    }
    if(focusDay) grid.children[date.getDate()-1].focus({preventScroll:true});
    const entries=byDay.get(key(selected));
    const summary=document.createElement('div');
    summary.textContent=(month+1)+' 月 '+date.getDate()+' 日　'+weekday(date);
    const meta=document.createElement('small');
    meta.textContent=entries?entries.size+' 篇笔记':'当天无笔记';
    summary.append(meta);
    notes.replaceChildren(summary);
    for(const [href,title] of entries||[]) {
      const link=document.createElement('a');
      link.href=href;
      link.textContent=title;
      notes.append(link);
    }
  }
  function displayTime() {
    clearTimeout(wake);
    const now=new Date();
    drawClock(now);
    if(today!==key(now)) {
      const followingToday=selected && key(selected)===today;
      today=key(now);
      paper(now);
      if($('#panel').open && !$('#calendar').hidden && selected)
        render(followingToday?now:selected,grid.contains(document.activeElement));
    }
    wake=setTimeout(displayTime,60000-now.getSeconds()*1000-now.getMilliseconds());
  }
  function shift(delta) {
    const y=selected.getFullYear(),m=selected.getMonth()+delta;
    const last=new Date(y,m+1,0).getDate();
    render(new Date(y,m,Math.min(selected.getDate(),last)));
  }
  grid.addEventListener('click',e=>{
    const n=e.target.dataset.day;
    if(n) render(new Date(selected.getFullYear(),selected.getMonth(),Number(n)),true);
  });
  grid.addEventListener('keydown',e=>{
    const move={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];
    if(!move||e.altKey||e.metaKey||e.ctrlKey) return;
    e.preventDefault();
    render(new Date(selected.getFullYear(),selected.getMonth(),selected.getDate()+move),true);
  });
  const showToday=()=>render(new Date());
  $('#month-prev').onclick=()=>shift(-1);
  $('#month-next').onclick=()=>shift(1);
  $('#today').onclick=showToday;
  $('#panel').addEventListener('close',()=>{if(!$('#calendar').hidden) paper(new Date())});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) displayTime()});
  displayTime();
  return showToday;
}
