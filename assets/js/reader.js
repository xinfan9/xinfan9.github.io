// The same reader runs in a standalone export and on the published site.
(() => {
  const root = document.querySelector('main#write');
  if (!root) return;
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const link = (text, href, cls) => {
    const a = el('a', cls, text);
    a.href = href;
    return a;
  };
  const button = (text, action) => {
    const btn = el('button', '', text);
    btn.type = 'button';
    btn.addEventListener('click', action);
    return btn;
  };
  function icon(path) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const stroke = document.createElementNS(ns,'path');
    stroke.setAttribute('d',path);
    svg.append(stroke);
    return svg;
  }
  const category = root.dataset.category || '阅读笔记';
  const site = root.dataset.site;
  const header = root.querySelector('.paper-header');
  const heading = header?.querySelector('h1') || root.querySelector(':scope > h1') || el('h1','',document.title);
  header?.remove();
  heading.remove();
  const intro = root.firstElementChild;
  const bar = el('header', 'read-bar');
  const row = el('div', 'read-row');
  const brand = link('', site || '#overview', 'read-brand');
  brand.append(el('span','','Second Mind'), el('small','',category));
  const actions = el('div','read-actions');
  actions.append(el('time','', (root.dataset.date || '').replaceAll('-','.')));
  if (!site) {
    try { document.documentElement.dataset.theme = localStorage.getItem('theme') || 'light'; } catch { /* file: */ }
  }
  const theme = button('', () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* file: */ }
  });
  theme.append(icon('M20.5 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z'),
    icon('M17 12a5 5 0 1 0-10 0a5 5 0 1 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5'));
  theme.title = '切换深浅色';
  theme.setAttribute('aria-label', theme.title);
  actions.append(theme);
  if (root.dataset.pdf) actions.append(link('阅读 PDF',root.dataset.pdf,'pdf-link'));
  const print = button(site ? '打印' : '打印 / PDF', () => window.print());
  print.prepend(icon('M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11.5h1'));
  actions.append(print);
  bar.append(row);

  const layout = el('div','read-layout');
  const side = el('aside','read-side');
  const nav = el('nav','read-toc');
  nav.setAttribute('aria-label','阅读目录');
  side.id = 'read-outline';
  side.append(el('div','read-label','大纲'),nav);
  if (site) side.append(link('← 返回专题', site + '#' + category,'read-home'));
  const compact = matchMedia('(max-width: 1000px)');
  const toggle = button('', () => setOutline(side.hidden));
  toggle.className = 'read-toggle';
  toggle.title = '切换大纲';
  toggle.setAttribute('aria-label',toggle.title);
  toggle.setAttribute('aria-controls',side.id);
  toggle.append(icon('M3 4h18v16H3zM9 4v16'));
  row.append(toggle, brand, actions);
  function setOutline(open) {
    side.hidden = !open;
    toggle.setAttribute('aria-expanded',String(open));
    if (open) nav.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
  }
  setOutline(!compact.matches);
  compact.addEventListener('change', () => setOutline(!compact.matches));
  side.addEventListener('click', e => {
    if (compact.matches && e.target.closest('a')) setOutline(false);
  });
  document.addEventListener('click', e => {
    if (compact.matches && !side.hidden && !side.contains(e.target) && !toggle.contains(e.target)) setOutline(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key==='Escape' && compact.matches && !side.hidden && !document.querySelector('dialog[open]')) {
      setOutline(false);
      toggle.focus();
    }
  });
  root.before(bar, layout);
  layout.append(side,root);

  const cover = el('div','read-cover');
  cover.id = 'overview';
  cover.append(heading);
  if (intro?.matches('p') && intro.textContent.trim() && !intro.querySelector('img')) {
    intro.classList.add('read-lead');
    cover.append(intro);
  }
  const chapters = [];
  for (const node of root.querySelectorAll(':scope > h1, :scope > h2')) {
    node.id ||= 'section-' + chapters.length;
    chapters.push({title:node.textContent.trim(),node});
  }
  root.prepend(cover);
  const anchors = [{ title:'文首', node:cover }, ...chapters].map(({title,node}) => {
    const a = link(title, '#' + node.id);
    nav.append(a);
    return { node, a };
  });
  let active, queued = false;
  function mark() {
    queued = false;
    const atEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    let current = anchors[0];
    for (const entry of anchors) {
      if (!atEnd && entry.node.getBoundingClientRect().top > 104) break;
      current = entry;
    }
    if (current === active) return;
    active?.a.removeAttribute('aria-current');
    current.a.setAttribute('aria-current','location');
    active = current;
    const rect = current.a.getBoundingClientRect(), bounds = nav.getBoundingClientRect();
    if (rect.bottom > bounds.bottom || rect.top < bounds.top) nav.scrollTop += rect.top - bounds.top - 16;
    if (rect.left < bounds.left || rect.right > bounds.right) nav.scrollLeft += rect.left - bounds.left - 12;
  }
  const refresh = () => { if (!queued) { queued = true; requestAnimationFrame(mark); } };
  window.addEventListener('scroll',refresh,{ passive:true });
  window.addEventListener('resize',refresh);
  if (window.ResizeObserver) new ResizeObserver(refresh).observe(root);
  refresh();

  // Ordinary scenario tables still work without a subject-specific renderer.
  const samples = [...root.querySelectorAll('table')].find(table => {
    if (!table.rows.length) return false;
    const cols = [...table.rows[0].cells].map(c => c.textContent.trim());
    return cols.length >= 5 && cols.length <= 9 && cols[0].startsWith('场景') &&
      cols[1] === '输入' && cols.at(-2) === '结果' && cols.at(-1) === '说明' && table.rows.length > 1;
  });
  if (samples) {
    const figure = window.renderArticleFigure?.(root, samples);
    (samples.closest('.scroll-table') || samples).classList.add('demo-source');
    if (figure) {
      anchors[0].a.textContent = figure.dataset.label;
      cover.append(figure);
    } else {
      cover.append(scenarioPanel());
    }
  }
  function scenarioPanel() {
    const panel = el('div','read-demo');
    const body = el('div','demo-body');
    const caption = el('div','demo-head');
    const tabs = el('div','demo-tabs');
    tabs.setAttribute('role','group');
    tabs.setAttribute('aria-label','切换场景');
    const content = el('div','demo-example');
    const flow = el('div','demo-flow');
    const result = el('div','demo-result');
    result.setAttribute('aria-live','polite');
    const choose = (label, render) => {
      const btn = button(label,() => {
        for (const tab of tabs.children) tab.setAttribute('aria-pressed',String(btn===tab));
        render();
      });
      tabs.append(btn);
    };
    const [cols,...data] = [...samples.rows].map(r => [...r.cells].map(c => c.textContent.trim()));
    caption.append(el('b','',cols[0].replace(/^场景[ ·：]*/,'') || '场景推演'),el('small','','交互示例'));
    anchors[0].a.textContent = '场景演示';
    data.forEach(cells => choose(cells[0],() => {
      content.replaceChildren(el('b','demo-icon','↳'),el('span','',cells[1]));
      flow.replaceChildren();
      cols.slice(2,-2).forEach((stage,i) => {
        const item = el('div','demo-stage');
        item.append(el('i','',i+1),el('b','',stage),el('span','',cells[i+2]));
        flow.append(item);
      });
      result.replaceChildren(el('b','',cells.at(-2)),el('span','',cells.at(-1)));
    }));
    tabs.firstChild.click();
    body.append(caption,tabs,content,flow);
    panel.append(body,result);
    return panel;
  }

  const dialog = el('dialog','read-lightbox');
  dialog.setAttribute('aria-label','放大图片');
  dialog.addEventListener('click',() => dialog.close());
  document.body.append(dialog);
  for (const img of root.querySelectorAll('img')) {
    img.tabIndex = 0;
    img.setAttribute('role','button');
    img.setAttribute('aria-label','放大查看 ' + (img.alt || '图表'));
    const zoom = () => {
      const copy = img.cloneNode(true);
      copy.removeAttribute('tabindex');
      dialog.replaceChildren(copy);
      dialog.showModal();
    };
    img.addEventListener('click',zoom);
    img.addEventListener('keydown',e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zoom(); }
    });
  }
  // Keep the original SVG and its IDs together, including arrows and clip paths.
  // Delegate events so charts rendered later in a plain Jekyll preview work too.
  function showDiagram(svg, event) {
    const box = svg.viewBox.baseVal;
    if (!box?.width || !box.height) return;
    const rect = svg.getBoundingClientRect();
    const tapped = event.type === 'click' && event.detail > 0;
    const x = tapped ? (event.clientX - rect.left) / rect.width : 0.5;
    const y = tapped ? (event.clientY - rect.top) / rect.height : 0;
    const viewer = el('dialog','diagram-view');
    viewer.setAttribute('aria-label','查看 Mermaid 图表');
    const toolbar = el('div','diagram-tools');
    const canvas = el('div','diagram-canvas');
    canvas.tabIndex = 0;
    const size = el('output');
    const less = button('−', () => resize(scale / 1.25));
    const more = button('+', () => resize(scale * 1.25));
    less.setAttribute('aria-label','缩小图表');
    more.setAttribute('aria-label','放大图表');
    const fit = () => Math.min(canvas.clientWidth / box.width, canvas.clientHeight / box.height);
    toolbar.append(less, size, more, button('适应窗口', () => resize(fit())), button('关闭', () => viewer.close()));
    const spacer = el('div');
    spacer.style.height = rect.height + 'px';
    svg.replaceWith(spacer);
    canvas.append(svg);
    viewer.append(toolbar, canvas);
    root.append(viewer);
    let scale = 1;
    function resize(next) {
      const x = (canvas.scrollLeft + canvas.clientWidth / 2) / canvas.scrollWidth;
      const y = (canvas.scrollTop + canvas.clientHeight / 2) / canvas.scrollHeight;
      scale = Math.min(4, Math.max(Math.min(fit(), 0.25), next));
      canvas.style.setProperty('--diagram-width', (box.width * scale) + 'px');
      size.textContent = Math.round(scale * 100) + '%';
      less.disabled = scale <= Math.min(fit(), 0.25);
      more.disabled = scale >= 4;
      canvas.scrollLeft = x * canvas.scrollWidth - canvas.clientWidth / 2;
      canvas.scrollTop = y * canvas.scrollHeight - canvas.clientHeight / 2;
    }
    function restore() {
      if (!viewer.isConnected) return;
      window.removeEventListener('beforeprint', restore);
      spacer.replaceWith(svg);
      viewer.remove();
      svg.focus({preventScroll:true});
    }
    viewer.addEventListener('close',restore);
    viewer.addEventListener('click',e => { if (e.target === viewer) viewer.close(); });
    window.addEventListener('beforeprint',restore);
    viewer.showModal();
    resize(1);
    canvas.scrollTo(x * canvas.scrollWidth - canvas.clientWidth / 2, y * canvas.scrollHeight - canvas.clientHeight / 2);
    canvas.focus();
  }
  function openChart(e) {
    const svg = e.target.closest('.mermaid > svg');
    if (!svg || e.target.closest('a')) return;
    e.preventDefault();
    showDiagram(svg,e);
  }
  root.addEventListener('click',openChart);
  root.addEventListener('keydown',e => {
    if (e.key === 'Enter' || e.key === ' ') openChart(e);
  });
  window.addEventListener('beforeprint', () => {
    for (const item of root.querySelectorAll('details:not([open])')) {
      item.dataset.printOpened = '1';
      item.open = true;
    }
  });
  window.addEventListener('afterprint', () => {
    for (const item of root.querySelectorAll('details[data-print-opened]')) {
      item.open = false;
      delete item.dataset.printOpened;
    }
  });

  const languages = { cpp: 'C++', 'c++': 'C++', javascript: 'JavaScript', typescript: 'TypeScript',
    ts: 'TypeScript', python: 'Python', bash: 'Bash', shell: 'Shell', text: '纯文本' };

  root.querySelectorAll('pre > code').forEach((code, index) => {
    const pre = code.parentElement;
    if (pre.closest('.code-frame') || code.matches('.language-mermaid, pre.language-mermaid > code')) return;
    const language = [...code.classList].find(c => c.startsWith('language-'))?.slice(9) || 'text';
    const frame = document.createElement('div');
    frame.className = 'code-frame';
    const bar = document.createElement('div');
    bar.className = 'code-tools';
    const label = document.createElement('span');
    label.textContent = Object.hasOwn(languages, language) ? languages[language] : language.toUpperCase();
    bar.append(label);
    pre.before(frame);
    frame.append(bar, pre);
    pre.id ||= 'code-' + (index + 1);
    const action = (name, handle) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = name;
      btn.setAttribute('aria-controls', pre.id);
      btn.addEventListener('click', () => handle(btn));
      bar.append(btn);
      return btn;
    };
    const wrap = action('换行', btn => {
      btn.setAttribute('aria-pressed', String(frame.classList.toggle('wrap')));
    });
    wrap.setAttribute('aria-pressed', 'false');
    const fold = action('折叠', btn => {
      pre.hidden = !pre.hidden;
      btn.textContent = pre.hidden ? '展开' : '折叠';
      btn.setAttribute('aria-expanded', String(!pre.hidden));
      wrap.disabled = pre.hidden;
    });
    fold.setAttribute('aria-expanded', 'true');
    let timer;
    const copy = action('复制', async btn => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(code.textContent);
        btn.textContent = '已复制';
      } catch {
        if (pre.hidden) fold.click();
        const selection = window.getSelection();
        selection.selectAllChildren(code);
        btn.textContent = '已选中，请手动复制';
      }
      timer = setTimeout(() => { btn.textContent = '复制'; }, 2400);
    });
    copy.setAttribute('aria-live', 'polite');
  });
})();
