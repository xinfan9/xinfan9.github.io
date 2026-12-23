// These diagrams consume text from the article. No Markdown is run as code.
// The exporter validates the data. The reader builds the interactive diagram.
(() => {
  const node = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const rows = table => [...table.rows].slice(1).map(r => [...r.cells].map(c => c.textContent.trim()));
  const paths = {
    book: 'M3 5Q7 3 12 6Q17 3 21 5V19Q17 17 12 20Q7 17 3 19ZM12 6V20',
    ask: 'M6 4H18Q21 4 21 7V15Q21 18 18 18H10L5 22V18Q3 18 3 15V7Q3 4 6 4ZM8 9H16M8 13H13',
    data: 'M4 6a8 3 0 1 0 16 0a8 3 0 1 0 -16 0M4 6V18a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
    check: 'M5 12L10 17L20 6', warn: 'M12 3L22 20H2ZM12 9V13M12 16V16.3',
    search: 'M18 10.5a7.5 7.5 0 1 0-15 0a7.5 7.5 0 1 0 15 0M16 16L21 21',
    chip: 'M5 5H19V19H5ZM9 9H15V15H9ZM9 2V5M15 2V5M9 19V22M15 19V22M2 9H5M2 15H5M19 9H22M19 15H22',
    chart: 'M3 3V21H22M6 6Q13 28 21 4',
    link: 'M10 13Q12 16 15 13L20 8Q23 2 16 3L12 7M14 11Q12 8 9 11L4 16Q1 22 8 21L12 17',
  };
  function svg(name, attrs, parent, text) {
    const s = document.createElementNS('http://www.w3.org/2000/svg',name);
    for (const [key,v] of Object.entries(attrs)) s.setAttribute(key, v);
    if (text != null) s.textContent = text;
    parent.append(s);
    return s;
  }
  function icon(name) {
    const holder = node('span','fig-icon');
    holder.setAttribute('aria-hidden','true');
    const s = svg('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linejoin':'round','stroke-linecap':'round'},holder);
    svg('path',{d:paths[name]},s);
    return holder;
  }
  function button(text, action, cls) {
    const b = node('button',cls,text);
    b.type = 'button';
    b.addEventListener('click', action);
    return b;
  }
  function options(box, labels, action, group) {
    box.setAttribute('role','group');
    box.setAttribute('aria-label',group);
    labels.forEach((name, i) => box.append(button(name,() => action(i))));
    return index => [...box.children].forEach((b,i) => b.setAttribute('aria-pressed',String(i===index)));
  }
  function frame(label, name, symbol, klass) {
    const box = node('div','paper-figure fig-'+klass);
    box.dataset.label = label;
    box.setAttribute('role','group');
    box.setAttribute('aria-label', name);
    const head = node('div','fig-header');
    const title = node('strong','fig-title',name);
    title.prepend(icon(symbol));
    const tools = node('div','fig-tools');
    const body = node('div','fig-body');
    const foot = node('div','fig-footer');
    foot.setAttribute('aria-live','polite');
    const note = node('span');
    const tag = node('strong');
    foot.append(tag,note);
    head.append(title,tools);
    box.append(head,body,foot);
    const say = (a,b) => { tag.textContent = a; note.textContent = b; };
    return { box, tools, body, foot, say };
  }

  // Two independent inputs meet at the evidence gate. Disabled records
  // remain visible so that readers can see precisely why an answer changed.
  function rag(root, cases) {
    const table = [...root.querySelectorAll('table')].find(t => t.rows[0]?.cells[0]?.textContent.trim()==='馆藏记录');
    if (!table || cases.length!==4) return;
    const docs = rows(table).map(([name,time,version]) => ({name,time,version,enabled:true}));
    const {box,tools,body,foot,say} = frame('证据路径','从资料到回答','link','rag');
    let active = 0;
    const mark = options(tools,cases.map(c=>c[0]),i=>{ active=i; draw(); },'切换读者问题');
    body.innerHTML = `
      <div class="rag-lanes">
        <div class="rag-branch">
          <div class="rag-label"><strong>建库 · 开放时间表</strong><small class="fig-help">点选资料可移出或放回</small></div>
          <div class="rag-records"></div>
          <div class="rag-lines"></div><div class="rag-index"></div>
        </div>
        <div class="rag-branch rag-blue">
          <div class="rag-label"><strong>提问 · 读者</strong><small>模拟问答</small></div>
          <div class="rag-question"></div>
          <div class="rag-lines"></div><div class="rag-filters"></div>
        </div>
      </div>
      <div class="rag-join"></div>
      <div class="rag-evidence"><strong>检索结果</strong><span></span></div>
      <div class="rag-down"></div>
      <div class="rag-decision"><strong>核对证据</strong><span></span></div>
      <div class="rag-split"></div><div class="rag-answers"></div>`;
    const get = sel => body.querySelector(sel);
    get('.rag-label strong').prepend(icon('book'));
    get('.rag-blue strong').prepend(icon('ask'));
    get('.rag-evidence strong').prepend(icon('search'));
    get('.rag-decision strong').prepend(icon('data'));
    const keys = docs.map(d=>{
      const b = button('',()=>{ d.enabled=!d.enabled; draw(); });
      b.append(node('strong','',d.name+' · '+d.version),node('span','',d.time));
      get('.rag-records').append(b);
      const line = node('i');
      get('.rag-lines').append(line);
      return { b,line };
    });
    const outcomes = ['引用原文','追问馆名','暂不作答'].map((text,i)=>{
      const n = node('div','',text);
      n.prepend(icon(['check','ask','warn'][i]));
      get('.rag-answers').append(n);
      return n;
    });
    const reset = button('恢复全部资料',()=>{ docs.forEach(d=>d.enabled=true); draw(); },'fig-link');
    foot.append(reset);
    function draw() {
      mark(active);
      const [,question,filter] = cases[active];
      const candidates = docs.filter(d=>d.enabled && (active===1 || d.name==='总馆'));
      const valid = candidates.filter(d=>d.version==='现行');
      const chosen = valid[0];
      const holiday = active===2, ambiguous = active===1, close = active===3;
      const route = !candidates.length || holiday || !chosen ? 2 : ambiguous ? 1 : 0;
      const size = docs.filter(d=>d.enabled).length;
      docs.forEach((d,i)=>{
        const {b,line} = keys[i];
        b.setAttribute('aria-pressed',String(d.enabled));
        const hit = candidates.includes(d);
        b.dataset.match = hit && !holiday ? d.version==='现行'?'yes':'old':'no';
        line.classList.toggle('on',hit);
      });
      reset.disabled = size===docs.length;
      get('.rag-index').textContent = '可检索片段　'+size+' / '+docs.length;
      get('.rag-question').textContent = question;
      get('.rag-filters').textContent = filter+' · '+(close?'闭馆':holiday?'开放安排':'开馆');
      get('.rag-evidence > span').textContent = candidates.length ? candidates.map(d=>d.name+' '+d.time+'（'+d.version+'）').join('　') : '未找到相关片段';
      let reason = '只采用现行时间表';
      let answer = '无法确认';
      let detail = '调整上方资料，观察证据变化。';
      if (!candidates.length) {
        reason = '缺少相关记录';
        detail = '没有召回符合条件的时间表，请先补充资料。';
      } else if (holiday) {
        reason = '常规时间表未覆盖元旦';
        detail = cases[active].at(-1);
      } else if (!chosen) {
        reason = '只找到已失效的版本';
        detail = '旧时间表只能说明过去的安排，无法推断当前开放时间。';
      } else if (ambiguous) {
        reason = '提问中没有指定场馆';
        answer = '请问是哪座馆？';
        detail = valid.length>1 ? cases[active].at(-1) : '目前只查到一座馆的现行记录，仍需确认读者的目的地。';
      } else {
        const value = chosen.time.split('–')[Number(close)];
        answer = chosen.name+'周六 '+value+(close?' 闭馆':' 开馆');
        if (candidates.length>valid.length && close) reason = '排除旧版的闭馆时间，采用现行记录';
        detail = close && candidates.length>valid.length ? cases[active].at(-1) : '依据为'+chosen.name+'现行开放时间表中的周六一行。';
      }
      get('.rag-decision > span').textContent = reason;
      get('.rag-split').dataset.route = route;
      outcomes.forEach((n,i)=>n.classList.toggle('on',route===i));
      say(answer,detail);
    }
    draw();
    return box;
  }

  // Capacity is constant. A write modifies one slot. Changing the logical
  // length alone must not clear the underlying integer after deletion.
  function array(root,cases) {
    const types = ['读取','修改','插入','删除','查找'];
    const examples=types.map(type=>{
      const source=cases.find(c=>c[0]===type)?.[1]||'';
      return {
        seq:source.match(/\[([\d, ]+)\]/)?.[1].split(',').map(Number),
        index:Number(source.match(/下标 (\d+)/)?.[1]||0),
        value:Number(source.match(/(?:改成|插入|查找值) (\d+)/)?.[1]||0)
      };
    });
    const capacity=examples[0].seq?.length;
    if (capacity!==5 || examples.some((e,i)=>e.seq?.length!==capacity-Number(i===2))) return;
    const {box,tools,body,say} = frame('下标与地址','从下标到内存地址','chip','array');
    body.innerHTML = `
      <div class="mem-context"><div><strong>int nums[5]</strong><span>假设每个 int 占 4 字节</span></div>
        <div><button type="button" class="mem-full fig-help">模拟已满</button>
        <label><span>插入值</span><input type="number" min="-99" max="99" step="1"></label></div>
      </div>
      <div class="mem-board">
        <div class="mem-cap"><strong></strong><span class="fig-help"></span></div>
        <div class="mem-grid mem-source"></div>
        <div class="mem-address"></div>
        <div class="mem-change">
          <div class="mem-arcs"></div>
          <div class="mem-grid mem-output"></div>
          <div class="mem-cap"><strong></strong><span></span></div>
        </div>
      </div>
      <div class="mem-track"><div class="mem-steps"></div><div class="mem-controls fig-help"></div></div>`;
    const get = s=>body.querySelector(s);
    const input = get('input'), fullButton=get('.mem-full');
    const paths = svg('svg',{viewBox:'0 0 500 78',preserveAspectRatio:'none','aria-hidden':'true'},get('.mem-arcs'));
    const address = i=>'0x'+(4096+4*i).toString(16).toUpperCase();
    const titles = ['从下标到内存地址','修改一个位置的值','保留所有元素，向右腾出一格','向左补位，缩短有效长度','从左到右查找一个值'];
    let op, at, cursor, steps, timer, full, seq, length;
    const mark = options(tools,types,select,'数组操作');
    const slots = examples[0].seq.map((_,i)=>{
      const btn = button('',()=>{
        if (op===4) input.value=seq[i];
        at=i;
        plan();
      });
      get('.mem-source').append(btn);
      const out = node('div');
      get('.mem-output').append(out);
      return {btn,out};
    });
    const replay = button('逐步播放',()=>{
      if (timer) return stop();
      if (cursor===steps.length) cursor=0;
      draw();
      replay.textContent='暂停';
      timer=setInterval(()=>{
        cursor++;
        draw();
        if (cursor>=steps.length) stop();
      },800);
    },'fig-primary');
    const prev = button('上一步',()=>{ stop(); cursor--; draw(); });
    const next = button('下一步',()=>{ stop(); cursor++; draw(); });
    get('.mem-controls').append(prev,next,replay);
    function stop() {
      clearInterval(timer);
      timer=null;
      replay.textContent = '逐步播放';
    }
    function select(i) {
      op=i;
      mark(op);
      full=false;
      at=examples[i].index;
      input.value=examples[i].value;
      get('label').hidden=![1,2,4].includes(op);
      get('label span').textContent=['','写入值','插入值','','查找值'][op];
      fullButton.hidden=op!==2;
      get('.mem-cap span').textContent=op===4?'点击格子选取查找值':'点击格子选择下标';
      get('.mem-address').hidden=op!==0;
      get('.mem-change').hidden=op===0;
      box.querySelector('.fig-title').replaceChildren(icon('chip'),titles[op]);
      plan();
    }
    fullButton.addEventListener('click',()=>{ full=!full; plan(); });
    input.addEventListener('input',()=>{
      if (!input.validity.valid || !input.value) { stop(); say('数值范围','请输入 −99 到 99 之间的整数。'); return; }
      plan();
    });
    input.addEventListener('change',()=>{ if (!input.validity.valid || !input.value) input.value=examples[op].value; plan(); });
    function plan() {
      stop();
      const val=Number(input.value);
      seq=examples[full?0:op].seq.slice();
      length=seq.length;
      while (seq.length<capacity) seq.push(0);
      fullButton.setAttribute('aria-pressed',String(full));
      fullButton.textContent=full?'恢复空位':'模拟已满';
      get('.mem-cap strong').textContent=(op===0?'':'操作前 · ')+'有效长度 '+length+' / '+capacity;
      steps=[];
      const push = (text,from,to,value) => steps.push({text,from,to,value});
      if (op===1) push('写入 '+val,null,at,val);
      if (op===2 && !full) {
        for (let i=length;i>at;i--) push('右移 '+seq[i-1],i-1,i,seq[i-1]);
        push('插入 '+val,null,at,val);
      }
      if (op===3) {
        for (let i=at+1;i<length;i++) push('左移 '+seq[i],i,i-1,seq[i]);
        push('长度减 1');
      }
      if (op===4) {
        for (let i=0;i<length;i++) {
          push(seq[i]===val?'找到 '+val:seq[i]+' ≠ '+val,i,i,seq[i]);
          if (seq[i]===val) break;
        }
      }
      get('.mem-track').hidden=steps.length<2;
      get('.mem-steps').replaceChildren(...steps.map(({text},i)=>
        button((i+1)+'　'+text,()=>{ stop();cursor=i+1;draw(); })));
      cursor=steps.length;
      draw();
    }
    function draw() {
      const visible=steps.slice(0,cursor);
      const now=visible.at(-1), done=cursor===steps.length;
      const final=seq.slice();
      const origins=seq.map((_,i)=>i);
      for (const {from,to,value} of visible) {
        if (to==null) continue;
        final[to]=value;
        origins[to]=from;
      }
      const size=length+(done&&!full ? Number(op===2)-Number(op===3) : 0);
      paths.replaceChildren();
      const index=op===4 ? (now?.to??-1) : at;
      slots.forEach(({btn,out},i)=>{
        const from=origins[i], moved=from!==null && from!==i;
        const focus=op===4 && visible.some(s=>s.to===i);
        btn.setAttribute('aria-pressed',String(i===index));
        btn.className=i>=length?'mem-spare':'';
        btn.replaceChildren(node('span','', 'nums['+i+']'),node('strong','',seq[i]),
          node('small','',i>=length?'空位':op===0?'+'+(4*i)+' B':address(i)));
        if (op===0) {
          btn.append(node('small','mem-loc',address(i)));
          return;
        }
        const inactive=i>=size;
        out.className=inactive?'mem-empty':moved?'mem-shift':from==null||focus?'mem-picked':'';
        const label=inactive?(op===3?'无效尾项':cursor?'暂存':'空位'):moved?'来自 ['+from+']':from==null?'新值':focus?(seq[i]===Number(input.value)?'命中':'跳过'):'['+i+']';
        out.replaceChildren(node('strong','',final[i]),node('small','',label));
        if (from==null) {
          svg('path',{d:'M'+(50+100*i)+' 38v36m-3 -8l3 8l3 -8',class:'mem-add'},paths);
          return;
        }
        const x=50+100*from, y=50+100*i;
        svg('path',{d:'M'+x+' 1 C'+x+' 41 '+y+' 36 '+y+' 74m-3 -8l3 8l3 -8',class:moved?'mem-move':focus?'mem-add':'mem-stay'},paths);
      });
      if (op===0) {
        const calc=get('.mem-address');
        calc.replaceChildren();
        for (const [name,value] of [['首地址',address(0)],['字节偏移',at+' × 4 = '+4*at+' B'],['元素地址',address(at)],['读取结果',seq[at]]]) {
          const item=node('div');
          item.append(node('span','',name),node('strong','',value));
          calc.append(item);
        }
        return say('nums['+at+'] = '+seq[at],'从下标 0 开始计数。第 '+(at+1)+' 项距首地址 '+(4*at)+' 字节，直接定位，无需逐项查找。');
      }
      get('.mem-change .mem-cap strong').textContent=done?'操作后':'第 '+cursor+' 步';
      get('.mem-change .mem-cap span').textContent='有效长度 '+size+' / '+capacity;
      [...get('.mem-steps').children].forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(i===cursor-1));
        b.classList.toggle('complete',i<cursor);
      });
      prev.disabled=!cursor;
      next.disabled=done;
      if (!done) {
        const hint=op===4?'已比较 '+cursor+' 次。':now?'nums['+now.to+'] = nums['+now.from+']。':'尚未移动元素。';
        return say(now?.text||'初始状态',hint+'下一步将'+steps[cursor].text+'。');
      }
      if (op===1) say(now.text,'直接写入 '+address(at)+'，其他位置不变。');
      if (op===2 && full) return say('插入失败','5 个位置都已占用，原数组保持不变。需要扩容或先删除一个元素。');
      if (op===2) say('插入成功','向右移动 '+(steps.length-1)+' 项，在下标 '+at+' 写入 '+now.value+'。原有 4 项全部保留。');
      if (op===3) say('删除 '+seq[at],'向左移动 '+(steps.length-1)+' 项。末格仍存着 '+final.at(-1)+'，已不计入有效长度。');
      if (op===4) {
        const found=seq.indexOf(Number(input.value));
        say(found<0?'没有找到':'命中下标 '+found,'从左到右比较了 '+steps.length+' 次，返回 '+found+'。');
      }
    }
    select(0);
    return box;
  }


  function descent(root,cases) {
    const rates=cases.map(c=>Number(c[1].match(/学习率 ([\d.]+)/)?.[1]));
    if (rates.some(v=>!(v>0 && v<=1.25))) return;
    const {box,tools,body,say} = frame('学习率实验','沿着抛物线走一步','chart','descent');
    body.innerHTML=`
      <div class="gd-plot">
        <div class="gd-legend"><strong>f(x) = x²</strong><span>上一步</span><span>当前位置</span></div>
        <div class="gd-graph"></div>
        <div class="gd-tip fig-help">在曲线上点选或拖动，改变起点</div>
      </div>
      <div class="gd-panel">
        <label>学习率 η <output></output><input type="range" min="0.05" max="1.25" step="0.01" value="0.1"></label>
        <label>初始位置 x₀ <output></output><input type="range" min="-4" max="4" step="0.1" value="3"></label>
        <div class="gd-math"><span></span><strong></strong><div></div></div>
        <div class="gd-controls fig-help"></div>
      </div>`;
    const [rate,start]=body.querySelectorAll('input');
    const [eta,x0]=body.querySelectorAll('output');
    const plot=svg('svg',{viewBox:'0 0 520 300',role:'img'},body.querySelector('.gd-graph'));
    const math=body.querySelector('.gd-math');
    let history=[],timer,limit,dragLimit;
    const play=button('连续迭代',()=>{ if(timer) return stop(); play.textContent='暂停'; timer=setInterval(step,580); },'fig-primary');
    const single=button('下一步',step);
    const reset=button('回到起点',()=>restart(0));
    body.querySelector('.gd-controls').append(play,single,reset);
    function stop() {
      clearInterval(timer);
      timer=null;
      play.textContent='连续迭代';
    }
    const fmt = n => Number(n.toFixed(4)).toString().replace('-','−');
    const mark=options(tools,cases.map(c=>c[0]),i=>{rate.value=rates[i]; restart(1);},'学习率预设');
    function restart(count) {
      stop();
      history=[Number(start.value)];
      if (count) step();
      else draw();
    }
    function step() {
      const last=history.at(-1);
      history.push(last - Number(rate.value)*2*last);
      draw();
    }
    function draw() {
      const r=Number(rate.value);
      mark(rates.indexOf(r));
      eta.value=r.toFixed(2);
      x0.value=fmt(history[0]);
      const n=history.length-1, current=history[n], prev=history[n-1]??current;
      limit=Math.max(4,Math.ceil(Math.max(...history.map(Math.abs))*1.1));
      const X=v=>260+220*v/limit, Y=v=>264-234*v/(limit*limit);
      const xy=v=>[X(v),Y(v*v)];
      plot.replaceChildren();
      plot.setAttribute('aria-label','第 '+n+' 步，x 为 '+fmt(current)+'，函数值为 '+fmt(current*current));
      const line=(x1,y1,x2,y2,cls)=>svg('line',{x1,y1,x2,y2,class:cls},plot);
      const text=(x,y,value,align='middle',cls='')=>svg('text',{x,y,'text-anchor':align,class:cls},plot,value);
      for (let j=0;j<=4;j++) {
        const y=Y(j*limit*limit/4);
        line(40,y,480,y,j?'gd-grid':'gd-axis');
        text(31,y+5,fmt(j*limit*limit/4),'end');
        const x=X((j-2)*limit/2);
        line(x,23,x,264,j===2?'gd-axis':'gd-grid');
        text(x,286,fmt((j-2)*limit/2));
      }
      text(502,269,'x');
      const parabola='M40 30 Q260 498 480 30';
      svg('path',{d:parabola+' V264 H40Z',class:'gd-area'},plot);
      svg('path',{d:parabola,class:'gd-curve'},plot);
      const [a,b]=xy(prev),[c,d]=xy(current);
      if (n) {
        svg('polyline',{points:history.map(x=>xy(x).join(',')).join(' '),class:'gd-trace'},plot);
        history.slice(0,-2).forEach(h=>svg('circle',{cx:X(h),cy:Y(h*h),r:3.4,class:'gd-history'},plot));
        line(a,b,a,264,'gd-guide');
        if (Math.hypot(a-c,b-d)>22) {
          const angle=Math.atan2(d-b,c-a)*180/Math.PI;
          svg('path',{d:'M-17 -5L-8 0L-17 5',transform:'translate('+c+' '+d+') rotate('+angle+')',class:'gd-arrow'},plot);
        }
        svg('circle',{cx:a,cy:b,r:6,class:'gd-last'},plot);
        if (Math.hypot(a-c,b-d)>35) text(a+(prev<0?12:-12),b-12,'x = '+fmt(prev),prev<0?'start':'end','gd-old-label');
      }
      line(c,d,c,264,'gd-guide gd-current');
      svg('circle',{cx:c,cy:d,r:13,class:'gd-halo'},plot);
      svg('circle',{cx:c,cy:d,r:7,class:'gd-point'},plot);
      text(c+(current<0?17:-17),Math.abs(b-d)<19?d-13:d+5,'x = '+fmt(current),current<0?'start':'end','gd-new-label');
      math.children[0].textContent='第 '+n+' 步　·　f(x) = '+fmt(current*current);
      math.children[1].textContent='x = '+fmt(current);
      math.children[2].textContent=n ? fmt(prev)+(prev<0?' + ':' − ')+fmt(r)+' × '+fmt(Math.abs(2*prev))+' = '+fmt(current) : 'xₜ₊₁ = xₜ − η · 2xₜ';
      const reached=Math.abs(current)<0.00005;
      const capped=n>=24||Math.abs(current)>30;
      if (capped||reached) stop();
      single.disabled=play.disabled=capped||reached;
      if (reached) return say(current===0?'到达最低点':'接近最低点','当前 x '+(current===0?'为零，梯度也为零。':'的绝对值小于 0.00005，迭代已暂停。'));
      const state=r<0.5?'逐步靠近':r===0.5?'一步到达':r<1?'振荡收敛':r===1?'等幅振荡':'逐渐发散';
      const mult=fmt(1-2*r);
      say(state,'每次更新把 x 乘以 '+mult+'。'+(r>1?'跨过原点后，离最低点越来越远。':r===1?'方向反转，函数值不变。':r===0.5?'下一步直接回到原点。':'到原点的距离缩小到上一步的 '+Math.round(Math.abs(1-2*r)*100)+'%。')+(capped?'已到演示上限，回到起点后可重试。':''));
    }
    for (const slider of [rate,start]) slider.addEventListener('input',()=>restart(1));
    function point(e) {
      const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(plot.getScreenCTM().inverse());
      start.value=Math.round((p.x-260)*dragLimit/22)/10;
      restart(1);
    }
    plot.addEventListener('pointerdown',e=>{
      dragLimit=limit;
      plot.setPointerCapture(e.pointerId);
      point(e);
    });
    plot.addEventListener('pointermove',e=>{ if(plot.hasPointerCapture(e.pointerId)) point(e); });
    restart(1);
    return box;
  }


  // A small, explicit subset for the English words in the article. Both
  // the preset queries and the corpus are read from the Markdown source.
  function fts5(root,cases) {
    const source=root.querySelector('pre code.language-sql')?.textContent;
    const records=[...(source||'').matchAll(/\('([^']+)',\s*'([^']+)',\s*'([^']+)'\)/g)]
      .map(([,sender,subject,text])=>[sender,subject,text].map(part=>part.split(/\s+/)));
    const presets=cases.map(row=>row[1].match(/^MATCH '(.+)'$/)?.[1]);
    if (!records.length || presets.some(x=>!x)) return;
    const {box,tools,body,say} = frame('词位对照','邮件全文检索','search','fts');
    tools.className='fts-count';
    body.innerHTML=`
      <div class="fts-editor"><span>MATCH</span><input aria-label="搜索表达式" spellcheck="false" autocomplete="off" maxlength="80"><button type="button" class="fig-help">重置</button></div>
      <div class="fts-picks fig-tools"></div>
      <div class="fts-list"></div>
      <div class="fts-hint fig-help">在本地模拟英文查询。试试去掉双引号，或点选邮件中的词。词位在每个字段内从 0 开始。</div>`;
    const field=body.querySelector('input');
    const mail=body.querySelector('.fts-list');
    const mark=options(body.querySelector('.fts-picks'),cases.map(row=>row[0]),i=>choose(presets[i]),'查询示例');
    function choose(text) {
      field.value=text;
      draw();
    }
    function parse(text) {
      const q=text.trim().replace(/[“”]/g,'"').replace(/\s+/g,' ');
      const near=q.match(/^NEAR\(([A-Za-z0-9]+) ([A-Za-z0-9]+), ?(\d{1,2})\)$/);
      if (near && near[1].toLowerCase()!==near[2].toLowerCase()) return {kind:'near',words:near.slice(1,3),gap:Number(near[3])};
      if (/^"[A-Za-z0-9]+(?: [A-Za-z0-9]+)*"$/.test(q)) return {kind:'phrase',words:q.slice(1,-1).split(' ')};
      if (/^[A-Za-z0-9]+\*$/.test(q)) return {kind:'prefix',words:[q.slice(0,-1)]};
      if (/^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/.test(q) && !/\b(?:AND|NOT|OR)\b/.test(q)) return {kind:'all',words:q.split(' ')};
    }
    function evaluate(record,query) {
      if (!query) return {match:false,hit:()=>false,why:'等待输入'};
      const {kind,words,gap}=query;
      const terms=words.map(w=>w.toLowerCase());
      const fields=record.map(col=>col.map(w=>w.toLowerCase()));
      const hit=t=>kind==='prefix'?t.toLowerCase().startsWith(terms[0]):terms.includes(t.toLowerCase());
      if (kind==='prefix') {
        const match=fields.flat().some(hit);
        return {hit,match,why:match?'词项前缀相同':'前缀不符'};
      }
      if (!terms.every(term=>fields.flat().includes(term))) return {hit,match:false,why:'缺少查询词'};
      if (kind==='all') return {hit,match:true,why:terms.length===1?'包含查询词':'包含全部词项'};
      for (const col of fields) {
        if (kind==='phrase' && col.some((_,i)=>terms.every((word,j)=>col[i+j]===word))) {
          return {hit,match:true,why:terms.length===1?'单词吻合':'按顺序紧邻'};
        }
        if (kind==='near' && col.some((t,i)=>t===terms[0] && col.some((v,j)=>v===terms[1] && Math.abs(i-j)-1<=gap))) {
          return {hit,match:true,why:'间隔不超过 '+gap+' 词'};
        }
      }
      const together=fields.find(col=>terms.every(t=>col.includes(t)));
      let why='词项分属不同列';
      if (together) {
        const dist=together.indexOf(terms[1])-together.indexOf(terms[0]);
        why=terms.length!==2?'未组成完整短语':kind==='phrase' && dist<=0?'词序不符':'间隔 '+(Math.abs(dist)-1)+' 词';
      }
      return {hit,match:false,why};
    }
    function draw() {
      const query=parse(field.value);
      const index=presets.indexOf(field.value);
      mark(index);
      let count=0;
      mail.replaceChildren();
      field.setAttribute('aria-invalid',String(!query));
      for (const record of records) {
        const {match,hit,why}=evaluate(record,query);
        if (match) count++;
        const row=node('div','fts-mail');
        row.dataset.match=match?'yes':'no';
        const sender=node('div','fts-sender');
        sender.append(node('span','fts-avatar',record[0][0][0]));
        const info=node('div','fts-info');
        for (const [i,label] of ['发件人','主题'].entries()) {
          const value=record[i].join(' ');
          const btn=button(value,()=>choose(value),record[i].some(hit)?'fts-lit':'');
          btn.setAttribute('aria-label',label+' '+value+'，搜索此词');
          info.append(btn);
        }
        sender.append(info);
        const strip=node('div','fts-words');
        record[2].forEach((word,i)=>{
          const token=button('',()=>choose(word),hit(word)?'fts-lit':'');
          token.append(node('small','','位置 '+i),node('strong','',word));
          strip.append(token);
        });
        const result=node('div','fts-verdict');
        const status=node('strong','',query?(match?'命中':'未命中'):'未查询');
        if(match) status.prepend(icon('check'));
        result.append(status,node('span','',why));
        row.append(sender,strip,result);
        mail.append(row);
      }
      tools.textContent=query?'命中 '+count+' / '+records.length+' 封':'检查表达式';
      if (index>=0) return say(cases[index][0],cases[index].at(-1));
      if (!query) return say('示例语法','支持英文单词、空格共现、双引号短语、单词前缀和两个不同词的 NEAR 查询。');
      const descriptions={all:'每个词都要出现，可以在不同字段。',phrase:'词项必须在同一列中按指定顺序连续出现。',prefix:'检查每个词项的开头。',near:'两个词必须在同一列，顺序不限。'};
      say('本地匹配',descriptions[query.kind]);
    }
    field.addEventListener('input',draw);
    body.querySelector('.fts-editor button').addEventListener('click',()=>choose(presets[0]));
    choose(presets[0]);
    return box;
  }

  window.renderArticleFigure = (root, table) => {
    const figures = {rag, fts5, descent, array};
    const kind = root.dataset.figure;
    if (Object.hasOwn(figures, kind)) return figures[kind](root, rows(table));
  };
})();
