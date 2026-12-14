// Use the HTML emitted by Jekyll as the single source of topics, titles and links.
export function library({get, set, notice, open}) {
  const $ = s => document.querySelector(s);
  const shelf = $('#shelf'), archive = $('#by-date'), spread = $('#spread');
  const filter = $('#library-search');
  const matches = $('#project-results');
  const projects = [...document.querySelectorAll('#projects .project')];
  const saved = new Set(get('bookmarks', []));
  const topics = [...shelf.children].map(section => ({
    id: section.id, name: section.querySelector('summary span').textContent,
    articles: [...section.querySelectorAll('.entry')]
  }));
  const key = entry => entry.querySelector('a').getAttribute('href');
  const articles = [...new Map(topics.flatMap(t => t.articles).map(e => [key(e),e])).values()];
  const date = e => e.querySelector('time').textContent;
  const node = (tag, cls, value) => {
    const el = document.createElement(tag);
    el.className = cls;
    if(value != null) el.textContent = value;
    return el;
  };
  const pad = n => String(n).padStart(2,'0');
  const sheets = [];
  function paginate(items, capacity, topic) {
    for (let i=0; i<items.length; i+=capacity)
      sheets.push({items:items.slice(i,i+capacity), start:i, topic});
  }
  paginate(topics,12);
  const totalContents=sheets.length;
  for (const topic of topics) paginate(topic.articles,14,topic);
  let current = 0, mode = 'search';
  function syncBookmarks() {
    for (const b of document.querySelectorAll('.entry .save')) {
      const entry = b.parentElement;
      const active = saved.has(key(entry));
      b.setAttribute('aria-pressed',active);
      b.setAttribute('aria-label',(active?'取消收藏 ':'收藏 ')+entry.querySelector('a span').textContent);
    }
  }
  function addChapter(list, topic, i) {
    const button = node('button','chapter');
    button.append(node('i','',pad(i+1)),node('span','',topic.name),node('small','',topic.articles.length+' 篇'));
    button.addEventListener('click',()=>turn(sheets.findIndex(s => s.topic === topic)));
    list.append(button);
  }
  function leaf(sheet, right) {
    const page=node('section','leaf '+(right?'right':'left'));
    const {items,topic,start}=sheet;
    const half=Math.ceil(items.length/2);
    const list=node('div','leaf-list');
    const subject=topic ? 'CHAPTER   '+pad(topics.indexOf(topic)+1) : 'XIN FANG';
    const title=topic ? topic.name : (right?'知识笔记':'目录');
    const sub=topic ? topic.articles.length+' 篇' : (right?articles.length+' 篇':'Contents');
    const heading=node('h3','',title);
    if(topic && right) heading.innerHTML='<svg class="engraving" aria-hidden="true"><use href="#whale-print"/></svg>';
    else heading.append(node('small','',sub));
    page.append(node('div','imprint',right?'S E C O N D    M I N D':subject),heading,list);
    const offset=right?half:0;
    items.slice(offset,offset+half).forEach((item,i) => {
      if (topic) {
        const entry=item.cloneNode(true);
        entry.hidden=false;
        list.append(entry);
      } else addChapter(list,item,start+offset+i);
    });
    if (!list.childElementCount) {
      const end=node('div','colophon');
      end.innerHTML='<svg aria-hidden="true"><use href="#book"/></svg>';
      end.append(node('span','',topic?'本章完':'目录完'));
      list.append(end);
    }
    page.append(node('div','folio','—　'+pad(current*2+1+Number(right))+'　—'));
    return page;
  }
  function turn(index, animate=true) {
    if (!sheets[index]) return;
    const old = current;
    const turning = spread.children[index>old?1:0];
    current=index;
    const sheet=sheets[index];
    spread.replaceChildren(leaf(sheet,false),leaf(sheet,true));
    spread.scrollTop=0;
    if (animate && index!==old && turning && !document.body.classList.contains('still') && innerWidth>700) {
      turning.classList.add('turn');
      turning.inert=true;
      spread.append(turning);
      turning.addEventListener('animationend',()=>turning.remove(),{once:true});
    }
    $('#folio').textContent=sheet.topic ? '第 '+(topics.indexOf(sheet.topic)+1)+' 章'
      : totalContents>1 ? '目录 '+(index+1)+' / '+totalContents : topics.length+' 个专题';
    $('[data-act="previous"]').disabled=index===0;
    $('[data-act="forward"]').disabled=index===sheets.length-1;
    syncBookmarks();
    if (animate) {
      const topic=sheet.topic?.id;
      history.replaceState(null,'',location.pathname+location.search+(topic?'#'+encodeURIComponent(topic):'#目录'+(index?'-'+(index+1):'')));
    }
  }
  function makeArchive() {
    if(archive.children.length) return;
    let month, section;
    for (const entry of [...articles].sort((a,b) => date(b).localeCompare(date(a)))) {
      const m = date(entry).slice(0,7);
      if(m!==month) {
        month=m;
        section = node('details','category-card');
        const heading=node('summary','');
        heading.append(node('span','',m.replace('-',' 年 ')+' 月'), node('small',''),$('summary svg').cloneNode(true));
        section.append(heading);
        archive.append(section);
      }
      section.append(entry.cloneNode(true));
    }
  }
  const activeShelf=()=>mode==='archive'?archive:shelf;
  const sections=()=>[...activeShelf().children].filter(s => !s.hidden);
  const expanded=()=>sections().every(s=>s.open);
  function expansion() {
    $('#expand-all-btn').textContent=expanded()?'收起全部':'展开全部';
    $('#expand-all-btn').disabled=!sections().length;
  }
  function refresh() {
    const q=filter.value.trim().toLowerCase();
    const visible=new Set();
    for (const group of activeShelf().children) {
      let n=0;
      for (const entry of group.querySelectorAll('.entry')) {
        const link=entry.querySelector('a');
        entry.hidden= (mode==='saved' && !saved.has(key(entry))) ||
          !(link.dataset.topic+' '+link.textContent).toLowerCase().includes(q);
        if (!entry.hidden) {n++; visible.add(key(entry))}
      }
      group.hidden=!n;
      group.querySelector('small').textContent=n+' 篇';
      group.open=!!q || mode==='saved' || group===activeShelf().firstElementChild;
    }
    const results=mode==='search' && q ? projects.filter(a=>a.textContent.toLowerCase().includes(q)) : [];
    matches.replaceChildren(...results.map(a=>a.cloneNode(true)));
    matches.hidden=!results.length;
    const counts=results.length ? results.length+' 个项目 · ' : '';
    $('#library-count').textContent=counts+visible.size+' 篇文章';
    $('.empty').hidden=visible.size+results.length>0;
    $('.empty').textContent=mode==='saved'&&!q?'轻点文章旁的书签，把喜欢的笔记收在这里。':'没有找到匹配项，换个关键词试试。';
    expansion();
  }
  function show(which, index=0) {
    if(which==='library') {
      turn(index,false);
      return;
    }
    mode=which;
    if(mode==='archive') makeArchive();
    for(const b of document.querySelectorAll('.filters button:not(#expand-all-btn)'))
      b.setAttribute('aria-pressed',b.dataset.act===mode);
    archive.hidden=mode!=='archive';
    shelf.hidden=mode==='archive';
    filter.value='';
    filter.placeholder=mode==='search'?'搜索项目、文章或专题':'搜索文章或专题';
    filter.setAttribute('aria-label',filter.placeholder);
    syncBookmarks();
    refresh();
  }
  $('#panel').addEventListener('click',e=>{
    const button=e.target.closest('.save');
    if(!button) return;
    const url=key(button.parentElement);
    if(saved.has(url)) saved.delete(url);
    else saved.add(url);
    if(!set('bookmarks',[...saved])) notice('浏览器未允许保存，仅在当前页面有效');
    syncBookmarks();
    if(mode==='saved') refresh();
  });
  filter.addEventListener('input',refresh);
  filter.addEventListener('keydown',e=>{
    if(e.key!=='Enter' || e.isComposing || !filter.value.trim()) return;
    const first=matches.querySelector('a') || activeShelf().querySelector('details:not([hidden]) .entry:not([hidden]) a');
    if(first) {e.preventDefault(); first.click()}
  });
  let touch;
  spread.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
  spread.addEventListener('touchend',e=>{
    if(!touch) return;
    const finger=e.changedTouches[0];
    const dx=finger.clientX-touch.clientX, dy=finger.clientY-touch.clientY;
    if(Math.abs(dx)>Math.max(62,Math.abs(dy)*2)) turn(current-Math.sign(dx));
    touch=null;
  },{passive:true});
  $('#catalog').addEventListener('toggle',expansion,true);
  function hashPage() {
    let hash;
    try {hash = decodeURIComponent(location.hash.slice(1))} catch {return}
    const toc=/^目录(?:-(\d+))?$/.exec(hash);
    const index=toc?Math.min(totalContents,Math.max(1,Number(toc[1]||1)))-1:sheets.findIndex(s=>s.topic?.id===hash);
    if(index>=0) open('library',index);
  }
  window.addEventListener('hashchange',hashPage);
  return {show,hashPage,turn,previous:()=>turn(current-1),forward:()=>turn(current+1),
    expand:()=>{const expand=!expanded(); sections().forEach(s => s.open=expand); expansion()}};
}
