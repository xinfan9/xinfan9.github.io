// Clarity 8.0 · Second Mind Studio Interactive Reader
// Zero external dependencies, CSP-safe (no untrusted innerHTML), O(log N) scroll-spy with zero scroll reflow.
(() => {
  const root = document.querySelector('main#write');
  if (!root) return;

  const NS = 'http://www.w3.org/2000/svg';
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
  const button = (text, action, cls) => {
    const btn = el('button', cls || '', text);
    btn.type = 'button';
    if (action) btn.addEventListener('click', action);
    return btn;
  };
  function icon(path) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const stroke = document.createElementNS(NS, 'path');
    stroke.setAttribute('d', path);
    svg.append(stroke);
    return svg;
  }
  const getPref = (k, fallback) => {
    try { return localStorage.getItem(k) ?? fallback; } catch { return fallback; }
  };
  const setPref = (k, v) => {
    try { localStorage.setItem(k, v); } catch { /* file: */ }
  };
  const docKey = (location.pathname + ':' + document.title).slice(0, 140);

  // === Toast Notification ===
  const toastEl = el('div', 'read-toast');
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('aria-live', 'polite');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  // === Extract Header & Document Metadata ===
  const category = root.dataset.category || '阅读笔记';
  const site = root.dataset.site;
  const header = root.querySelector('.paper-header');
  const heading = header?.querySelector('h1') || root.querySelector(':scope > h1') || el('h1', '', document.title);
  const docTitle = heading.textContent.trim() || document.title;
  header?.remove();
  heading.remove();
  const intro = root.firstElementChild;

  const plainText = root.textContent || '';
  const cjkCount = (plainText.match(/[\u4e00-\u9fff]/g) || []).length;
  const latinCount = (plainText.match(/[A-Za-z0-9_]+/g) || []).length;
  const totalWords = cjkCount + latinCount;
  const readMins = Math.max(1, Math.round(totalWords / 350));

  // Restore saved preferences
  if (!site) {
    const savedTheme = getPref('theme', '');
    if (savedTheme) document.documentElement.dataset.theme = savedTheme;
    else if (matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.dataset.theme = 'dark';
    else document.documentElement.dataset.theme = 'light';
  }
  let pageWidth = getPref('clarity-width', 'normal');
  let fontSize = getPref('clarity-font', 'md');
  let paperTone = getPref('clarity-paper', 'clean');
  let codeStyle = getPref('clarity-code', 'dark');
  if (!['normal', 'wide', 'full'].includes(pageWidth)) pageWidth = 'normal';
  if (!['sm', 'md', 'lg'].includes(fontSize)) fontSize = 'md';
  if (!['clean', 'warm'].includes(paperTone)) paperTone = 'clean';
  if (!['dark', 'light'].includes(codeStyle)) codeStyle = 'dark';
  document.body.dataset.width = pageWidth;
  document.body.dataset.font = fontSize;
  document.body.dataset.paper = paperTone;
  document.body.dataset.code = codeStyle;

  // Forward-declared scroll-spy state
  let offsets = [];
  let maxScrollCache = 1;
  let active = null;
  let queued = false;
  let measureQueued = false;
  let activeChapterNode = null;

  // === Top Sticky Header Bar ===
  const bar = el('header', 'read-bar');
  const row = el('div', 'read-row');
  const progressBar = el('div', 'read-progress');
  const brand = link('', site || '#overview', 'read-brand');
  const brandMark = el('span', 'brand-mark');
  brandMark.append(icon('M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm7 1v5h5M8.5 13h7M8.5 16.5h4.5'));
  brand.append(brandMark, el('span', '', 'Second Mind'), el('small', '', category));

  const crumb = button('', () => {
    if (activeChapterNode) {
      expandParentsOf(activeChapterNode);
      activeChapterNode.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, 'read-crumb');
  crumb.title = '返回当前章节顶部';

  const actions = el('div', 'read-actions');
  const dateText = (root.dataset.date || '').replaceAll('-', '.');
  if (dateText) actions.append(el('time', '', dateText));

  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
  const searchBtn = button('', () => openSearch(), 'read-search-btn');
  searchBtn.title = '文内搜索 (' + (isMac ? '⌘K' : 'Ctrl+K') + ')';
  searchBtn.setAttribute('aria-label', '文内搜索');
  searchBtn.append(
    icon('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5.2 12.2L20 20'),
    el('span', '', '搜索'),
    el('kbd', '', isMac ? '⌘K' : 'Ctrl K')
  );
  actions.append(searchBtn);

  const aaBtn = button('Aa', () => togglePopover(), 'read-aa-btn');
  aaBtn.title = '阅读排版设置';
  aaBtn.setAttribute('aria-label', '阅读排版设置');
  aaBtn.setAttribute('aria-expanded', 'false');
  actions.append(aaBtn);

  let syncThemeButtons = () => {};
  let syncWidthButtons = () => {};
  const toggleTheme = () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    setPref('theme', dark ? 'dark' : 'light');
    syncThemeButtons();
    toast(dark ? '已切换为深色模式' : '已切换为浅色模式');
  };
  const themeBtn = button('', toggleTheme, 'read-theme-btn');
  themeBtn.append(
    icon('M20.5 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z'),
    icon('M17 12a5 5 0 1 0-10 0a5 5 0 1 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5')
  );
  themeBtn.title = '切换深浅色 (T)';
  themeBtn.setAttribute('aria-label', '切换深浅色');
  actions.append(themeBtn);

  const printBtn = button('打印', () => window.print());
  printBtn.prepend(icon('M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11.5h1'));
  actions.append(printBtn);
  bar.append(row, progressBar);

  // === Feishu Appearance Popover ===
  const popover = el('div', 'read-popover');
  popover.hidden = true;
  popover.setAttribute('role', 'dialog');
  popover.setAttribute('aria-label', '阅读排版设置');

  function makeSegGroup(titleText, options, current, onSelect) {
    const group = el('div', 'pop-group');
    group.append(el('div', 'pop-title', titleText));
    const seg = el('div', 'pop-seg');
    const btns = options.map(([val, label]) => {
      const b = button(label, () => {
        btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        onSelect(val, label);
      });
      b.dataset.val = val;
      b.setAttribute('aria-pressed', String(val === current));
      seg.append(b);
      return b;
    });
    group.append(seg);
    return { group, btns };
  }

  const currentAppearance = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : paperTone;
  const themeSegBtns = [];
  const themeGroup = el('div', 'pop-group');
  themeGroup.append(el('div', 'pop-title', '阅读主题'));
  const themeSeg = el('div', 'pop-seg');
  for (const [val, label] of [['clean', '纯净白'], ['warm', '暖纸色'], ['dark', '深邃暗']]) {
    const b = button(label, () => {
      if (val === 'dark') {
        document.documentElement.dataset.theme = 'dark';
        setPref('theme', 'dark');
      } else {
        paperTone = val;
        document.documentElement.dataset.theme = 'light';
        document.body.dataset.paper = val;
        setPref('theme', 'light');
        setPref('clarity-paper', val);
      }
      syncThemeButtons();
      toast('已切换为' + label + '主题');
    });
    b.dataset.val = val;
    themeSegBtns.push(b);
    themeSeg.append(b);
  }
  syncThemeButtons = () => {
    const cur = currentAppearance();
    themeSegBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === cur)));
  };
  syncThemeButtons();
  themeGroup.append(themeSeg);

  const widthSeg = makeSegGroup('页面宽度', [['normal', '标准'], ['wide', '宽屏'], ['full', '全宽']], pageWidth, (val, label) => {
    pageWidth = val;
    document.body.dataset.width = val;
    setPref('clarity-width', val);
    scheduleMeasure();
    toast('页宽已切换为' + label);
  });
  syncWidthButtons = () => widthSeg.btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === pageWidth)));

  const fontSeg = makeSegGroup('正文字号', [['sm', '紧凑'], ['md', '标准'], ['lg', '舒适']], fontSize, (val, label) => {
    fontSize = val;
    document.body.dataset.font = val;
    setPref('clarity-font', val);
    scheduleMeasure();
    toast('字号已切换为' + label);
  });

  const codeGroup = el('div', 'pop-group');
  codeGroup.append(el('div', 'pop-title', '代码块风格'));
  const codeSeg = el('div', 'pop-seg two-col');
  const codeBtns = [['dark', '暗夜终端'], ['light', '清爽浅色']].map(([val, label]) => {
    const b = button(label, () => {
      codeStyle = val;
      document.body.dataset.code = val;
      setPref('clarity-code', val);
      codeBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      toast('代码块已切换为' + label);
    });
    b.setAttribute('aria-pressed', String(val === codeStyle));
    codeSeg.append(b);
    return b;
  });
  codeGroup.append(codeSeg);

  popover.append(themeGroup, widthSeg.group, fontSeg.group, codeGroup);

  let focusMode = false;
  let preFocusOutlineOpen = true;
  const focusExit = button('退出专注 (F)', () => setFocusMode(false), 'focus-exit');
  let focusPopBtn;
  function setFocusMode(on) {
    if (on === focusMode) return;
    focusMode = on;
    document.body.dataset.focus = on ? 'on' : 'off';
    if (on) {
      preFocusOutlineOpen = !side.hidden;
      setOutline(false);
      togglePopover(false);
      toast('已进入专注阅读模式，按 F 退出');
    } else {
      if (preFocusOutlineOpen && !compact.matches) setOutline(true);
      toast('已退出专注阅读模式');
    }
    if (focusPopBtn) focusPopBtn.setAttribute('aria-pressed', String(on));
  }

  let rulerMode = false;
  let rulerPopBtn;
  const rulerTop = el('div', 'read-ruler-top');
  const rulerBot = el('div', 'read-ruler-bot');
  rulerTop.hidden = true;
  rulerBot.hidden = true;
  rulerTop.setAttribute('aria-hidden', 'true');
  rulerBot.setAttribute('aria-hidden', 'true');
  let rulerY = Math.round(window.innerHeight * 0.42);
  let rulerRaf = false;
  function paintRuler() {
    rulerRaf = false;
    const band = 58;
    const vh = window.innerHeight;
    const topEnd = Math.max(0, rulerY - band);
    const botStart = Math.min(vh, rulerY + band);
    rulerTop.style.transform = `translateY(${topEnd - vh}px)`;
    rulerBot.style.transform = `translateY(${botStart}px)`;
  }
  const onRulerMove = e => {
    rulerY = e.clientY;
    if (!rulerRaf) { rulerRaf = true; requestAnimationFrame(paintRuler); }
  };
  function setRulerMode(on) {
    if (on === rulerMode) return;
    rulerMode = on;
    rulerTop.hidden = !on;
    rulerBot.hidden = !on;
    if (on) {
      paintRuler();
      window.addEventListener('pointermove', onRulerMove, { passive: true });
      togglePopover(false);
      toast('已开启聚光阅读标尺，按 R 或 Esc 关闭');
    } else {
      window.removeEventListener('pointermove', onRulerMove);
      toast('已关闭聚光阅读标尺');
    }
    if (rulerPopBtn) rulerPopBtn.setAttribute('aria-pressed', String(on));
  }

  const secGroup = el('div', 'pop-group');
  secGroup.append(el('div', 'pop-title', '阅读视图'));
  const secRow = el('div', 'pop-row');
  focusPopBtn = button('专注阅读 (F)', () => setFocusMode(!focusMode));
  focusPopBtn.setAttribute('aria-pressed', 'false');
  rulerPopBtn = button('聚光标尺 (R)', () => setRulerMode(!rulerMode));
  rulerPopBtn.setAttribute('aria-pressed', 'false');
  secRow.append(
    focusPopBtn,
    rulerPopBtn,
    button('折叠主章节', () => { toggleAllSections(true); toast('已折叠全部主章节'); }),
    button('展开全部章节', () => { toggleAllSections(false); toast('已展开全部章节'); })
  );
  secGroup.append(secRow);
  popover.append(secGroup);

  const keyGroup = el('div', 'pop-group');
  const keyTitle = el('div', 'pop-title', '快捷键');
  const openKeysBtn = button('全部 (?)', () => { togglePopover(false); openKeysModal(); });
  openKeysBtn.style.cssText = 'border:0;background:none;color:var(--primary);font-size:11.5px;padding:0;';
  keyTitle.append(openKeysBtn);
  keyGroup.append(keyTitle);
  const keys = el('div', 'pop-keys');
  for (const [label, shortcut] of [['文内快速搜索', isMac ? '⌘K / /' : 'Ctrl+K / /'], ['深浅色 / 页宽', 'T / W'], ['专注 / 聚光标尺', 'F / R']]) {
    const line = el('div');
    line.append(el('span', '', label), el('kbd', '', shortcut));
    keys.append(line);
  }
  keyGroup.append(keys);
  popover.append(keyGroup);

  function togglePopover(force) {
    const open = force ?? popover.hidden;
    popover.hidden = !open;
    aaBtn.setAttribute('aria-expanded', String(open));
  }

  // === Layout & Feishu Sidebar (Outline + Annotations Tabs) ===
  const layout = el('div', 'read-layout');
  const side = el('aside', 'read-side');
  side.id = 'read-outline';
  const sideHead = el('div', 'read-side-head');
  const sideTabs = el('div', 'side-tabs');
  sideTabs.setAttribute('role', 'tablist');
  const tocTabBtn = button('目录', () => switchSideTab('toc'));
  tocTabBtn.setAttribute('role', 'tab');
  tocTabBtn.setAttribute('aria-selected', 'true');
  const notesCountSpan = el('span', 'side-tab-count', '');
  const notesTabBtn = button('批注', () => switchSideTab('notes'));
  notesTabBtn.setAttribute('role', 'tab');
  notesTabBtn.setAttribute('aria-selected', 'false');
  notesTabBtn.append(notesCountSpan);
  sideTabs.append(tocTabBtn, notesTabBtn);

  const pctBadge = el('span', 'read-pct', '0%');
  sideHead.append(sideTabs, pctBadge);
  const remLabel = el('div', 'read-rem', '');
  const nav = el('nav', 'read-toc');
  nav.setAttribute('aria-label', '阅读目录');
  const notesPane = el('div', 'notes-pane');
  notesPane.hidden = true;
  side.append(sideHead, remLabel, nav, notesPane);
  if (site) side.append(link('← 返回专题', site + '#' + category, 'read-home'));

  let activeSideTab = 'toc';
  let filterInput = null;
  let foldAllBtn = null;
  function switchSideTab(tab) {
    activeSideTab = tab;
    const isToc = tab === 'toc';
    tocTabBtn.setAttribute('aria-selected', String(isToc));
    notesTabBtn.setAttribute('aria-selected', String(!isToc));
    nav.hidden = !isToc;
    if (filterInput) filterInput.hidden = !isToc;
    if (foldAllBtn) foldAllBtn.hidden = !isToc;
    remLabel.hidden = !isToc;
    notesPane.hidden = isToc;
  }

  const compact = matchMedia('(max-width: 1000px)');
  const toggle = button('', () => setOutline(side.hidden), 'read-toggle');
  toggle.title = '切换目录大纲 ([)';
  toggle.setAttribute('aria-label', '切换大纲');
  toggle.setAttribute('aria-controls', side.id);
  toggle.append(icon('M3 4h18v16H3zM9 4v16'));
  row.append(toggle, brand, crumb, actions);

  function setOutline(open) {
    side.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open && activeSideTab === 'toc') nav.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    scheduleMeasure();
  }
  setOutline(!compact.matches);
  compact.addEventListener('change', () => setOutline(!compact.matches));
  side.addEventListener('click', e => {
    const targetLink = e.target.closest('a');
    if (targetLink && !e.target.closest('.toc-caret')) {
      const hash = targetLink.getAttribute('href') || '';
      if (hash.startsWith('#')) {
        const dest = document.getElementById(hash.slice(1));
        if (dest) {
          recordJumpOrigin(dest);
          expandParentsOf(dest);
        }
      }
      if (compact.matches) setOutline(false);
    }
  });
  document.addEventListener('click', e => {
    if (compact.matches && !side.hidden && !side.contains(e.target) && !toggle.contains(e.target)) setOutline(false);
    if (!popover.hidden && !popover.contains(e.target) && !aaBtn.contains(e.target)) togglePopover(false);
  });

  root.before(bar, layout);
  layout.append(side, root);
  document.body.append(popover, focusExit, rulerTop, rulerBot, toastEl);

  // === Document Cover & Atmospheric Hero Card ===
  const cover = el('div', 'read-cover');
  cover.id = 'overview';
  const hero = el('div', 'read-hero');
  const tagsRow = el('div', 'read-cover-tags');
  tagsRow.append(el('span', 'read-badge', category));
  hero.append(tagsRow, heading);

  const headings = [...root.querySelectorAll(':scope > h1, :scope > h2, :scope > h3')];
  const h2Count = headings.filter(h => h.tagName === 'H2' || h.tagName === 'H1').length;
  const metaRow = el('div', 'read-meta');
  function addMeta(svgPath, text) {
    const item = el('span');
    item.append(icon(svgPath), document.createTextNode(text));
    metaRow.append(item);
  }
  if (dateText) addMeta('M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', dateText);
  const updateText = (root.dataset.update || '').slice(0, 10).replaceAll('-', '.');
  if (updateText && updateText !== dateText) addMeta('M4 12a8 8 0 0 1 13.7-5.6L20 9m0-5v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15m0 5v-5h5', '更新 ' + updateText);
  if (totalWords > 0) {
    addMeta('M4 6h16M4 12h16M4 18h10', '约 ' + totalWords.toLocaleString('zh-CN') + ' 字');
    addMeta('M12 6v6l4 2m6-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', '阅读约 ' + readMins + ' 分钟');
  }
  if (h2Count > 0) addMeta('M4 6h16M4 12h12M4 18h8', h2Count + ' 个章节');
  if (metaRow.childElementCount) hero.append(metaRow);

  if (intro?.matches('p') && intro.textContent.trim() && !intro.querySelector('img')) {
    intro.classList.add('read-lead');
    hero.append(intro);
  }
  cover.append(hero);
  root.prepend(cover);

  // === Build Hierarchical Multi-Level TOC (Direct <a> Children for Minimal DOM & Compat) ===
  const anchors = [];
  const topAnchor = link('文首', '#overview');
  topAnchor.dataset.level = '1';
  nav.append(topAnchor);
  anchors.push({ title: '文首', node: cover, level: 1, a: topAnchor, parentIdx: -1, groupId: '' });

  let currentParentIdx = -1;
  let currentGroupId = '';
  let groupSeq = 0;
  let hasH3 = false;
  const groupChildren = new Map();

  headings.forEach((node, i) => {
    node.id ||= 'section-' + i;
    const title = node.textContent.trim();
    const level = node.tagName === 'H3' ? 3 : 2;
    const a = link(title, '#' + node.id);
    a.dataset.level = String(level);
    let parentIdx = -1;
    let groupId = '';
    if (level === 2) {
      currentGroupId = 'g-' + (++groupSeq);
      groupId = currentGroupId;
      currentParentIdx = anchors.length;
      a.dataset.group = groupId;
      groupChildren.set(groupId, []);
    } else if (currentGroupId) {
      hasH3 = true;
      parentIdx = currentParentIdx;
      groupId = currentGroupId;
      a.dataset.parent = groupId;
      groupChildren.get(groupId).push(a);
    }
    nav.append(a);
    anchors.push({ title, node, level, a, parentIdx, groupId });
  });

  const parentEntries = [];
  for (const entry of anchors) {
    if (entry.level === 2 && entry.groupId) {
      const children = groupChildren.get(entry.groupId);
      if (children?.length) {
        parentEntries.push({ entry, children });
        const caret = el('span', 'toc-caret');
        caret.setAttribute('role', 'button');
        caret.setAttribute('aria-label', '折叠或展开子标题');
        caret.addEventListener('click', e => {
          e.preventDefault();
          e.stopPropagation();
          setTocGroup(entry, children, !entry.a.classList.contains('toc-collapsed'));
        });
        entry.a.prepend(caret);
      }
    }
  }
  function setTocGroup(entry, children, collapsed) {
    entry.a.classList.toggle('toc-collapsed', collapsed);
    for (const child of children) child.hidden = collapsed;
  }

  let allCollapsed = hasH3 && anchors.length > 25;
  let autoExpandedGroup = null;
  if (allCollapsed) {
    for (const { entry, children } of parentEntries) setTocGroup(entry, children, true);
  }
  if (hasH3) {
    foldAllBtn = button(allCollapsed ? '展开' : '收起', () => {
      allCollapsed = !allCollapsed;
      autoExpandedGroup = null;
      for (const { entry, children } of parentEntries) setTocGroup(entry, children, allCollapsed);
      foldAllBtn.textContent = allCollapsed ? '展开' : '收起';
    }, 'toc-fold-all');
    foldAllBtn.title = '展开或收起全部子级目录';
    sideHead.append(foldAllBtn);
  }

  if (anchors.length > 8) {
    filterInput = el('input', 'toc-filter');
    filterInput.type = 'search';
    filterInput.placeholder = '筛选目录…';
    filterInput.setAttribute('aria-label', '筛选目录');
    filterInput.addEventListener('input', () => {
      const q = filterInput.value.trim().toLowerCase();
      if (!q) {
        for (const item of anchors) item.a.hidden = false;
        for (const { entry, children } of parentEntries) {
          if (entry.a.classList.contains('toc-collapsed')) {
            for (const c of children) c.hidden = true;
          }
        }
        return;
      }
      const matchedParents = new Set();
      for (const item of anchors) {
        const hit = item.title.toLowerCase().includes(q);
        item.a.hidden = !hit;
        if (hit && item.parentIdx >= 0) matchedParents.add(item.parentIdx);
      }
      for (const idx of matchedParents) anchors[idx].a.hidden = false;
    });
    remLabel.after(filterInput);
  }

  // === Floating Back-to-Top Button with SVG Progress Ring ===
  const topBtn = button('', () => window.scrollTo({ top: 0, behavior: 'smooth' }), 'read-top');
  topBtn.title = '回到顶部';
  topBtn.setAttribute('aria-label', '回到顶部');
  const ringSvg = document.createElementNS(NS, 'svg');
  ringSvg.setAttribute('viewBox', '0 0 40 40');
  ringSvg.setAttribute('aria-hidden', 'true');
  const r = 17, circ = +(2 * Math.PI * r).toFixed(2);
  const track = document.createElementNS(NS, 'circle');
  track.setAttribute('class', 'ring-track');
  track.setAttribute('cx', '20'); track.setAttribute('cy', '20'); track.setAttribute('r', String(r));
  const fillRing = document.createElementNS(NS, 'circle');
  fillRing.setAttribute('class', 'ring-fill');
  fillRing.setAttribute('cx', '20'); fillRing.setAttribute('cy', '20'); fillRing.setAttribute('r', String(r));
  fillRing.setAttribute('stroke-dasharray', String(circ));
  fillRing.setAttribute('stroke-dashoffset', String(circ));
  const arrow = document.createElementNS(NS, 'path');
  arrow.setAttribute('class', 'ring-arrow');
  arrow.setAttribute('d', 'M14.5 22.5 20 17l5.5 5.5');
  ringSvg.append(track, fillRing, arrow);
  topBtn.append(ringSvg);
  document.body.append(topBtn);

  // === Long-Doc Reading Position Memory, Resume Pill & Smart Jump-Back Undo ===
  const posKey = 'clarity-pos:' + docKey;
  let savePosTimer;
  const resumePill = el('div', 'resume-pill');
  resumePill.hidden = true;
  document.body.append(resumePill);

  let jumpBackTimer;
  const jumpHistory = [];
  function showJumpBack(origin) {
    clearTimeout(jumpBackTimer);
    const label = origin.title && origin.title !== '文首'
      ? `已跳转 · 返回「${origin.title}」`
      : '已跳转 · 返回原阅读位置';
    const go = button('返回', () => {
      const prev = jumpHistory.pop() || origin;
      resumePill.hidden = true;
      window.scrollTo({ top: prev.y, behavior: 'smooth' });
    }, 'resume-go');
    const close = button('×', () => { resumePill.hidden = true; }, 'resume-close');
    close.setAttribute('aria-label', '关闭返回提示');
    resumePill.dataset.mode = 'jump';
    resumePill.replaceChildren(el('span', '', label), go, close);
    resumePill.hidden = false;
    jumpBackTimer = setTimeout(() => { resumePill.hidden = true; }, 8500);
  }
  function recordJumpOrigin(destNode) {
    const fromY = Math.round(window.scrollY);
    const destY = destNode ? Math.round(destNode.getBoundingClientRect().top + fromY) : fromY;
    if (Math.abs(destY - fromY) < 520) return;
    const origin = { y: fromY, title: active?.title || '文首' };
    jumpHistory.push(origin);
    if (jumpHistory.length > 8) jumpHistory.shift();
    setTimeout(() => showJumpBack(origin), 260);
  }
  root.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const dest = id && document.getElementById(id);
    if (dest) {
      recordJumpOrigin(dest);
      expandParentsOf(dest);
    }
  });

  function saveReadingPos() {
    if (maxScrollCache < 1400) return;
    const pct = Math.round((window.scrollY / maxScrollCache) * 100);
    if (pct < 8 || pct > 95) return;
    const secTitle = active?.title || '';
    setPref(posKey, JSON.stringify({ y: Math.round(window.scrollY), pct, title: secTitle }));
  }
  window.addEventListener('pagehide', saveReadingPos);

  function maybeShowResume() {
    if (window.scrollY > 120 || location.hash || maxScrollCache < 1400) return;
    let saved = null;
    try { saved = JSON.parse(getPref(posKey, 'null')); } catch { saved = null; }
    if (!saved || !saved.y || saved.pct < 8 || saved.pct > 94) return;
    const label = saved.title && saved.title !== '文首'
      ? `上次读到「${saved.title}」(${saved.pct}%)`
      : `上次读到 ${saved.pct}%`;
    const go = button('继续阅读', () => {
      resumePill.hidden = true;
      window.scrollTo({ top: saved.y, behavior: 'smooth' });
    }, 'resume-go');
    const close = button('×', () => { resumePill.hidden = true; }, 'resume-close');
    close.setAttribute('aria-label', '关闭续读提示');
    resumePill.dataset.mode = 'resume';
    resumePill.replaceChildren(el('span', '', label), go, close);
    resumePill.hidden = false;
    setTimeout(() => { if (resumePill.dataset.mode === 'resume') resumePill.hidden = true; }, 9000);
  }

  // === O(log N) Scroll-Spy + GPU Progress Bar (Zero Forced Reflow on Scroll) ===
  function measureOffsets() {
    measureQueued = false;
    const sy = window.scrollY;
    offsets = anchors.map(entry => {
      const hidden = entry.node.offsetParent === null && entry.node !== cover;
      return hidden ? Infinity : Math.round(entry.node.getBoundingClientRect().top + sy);
    });
    maxScrollCache = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    mark();
  }
  function scheduleMeasure() {
    if (!measureQueued) {
      measureQueued = true;
      requestAnimationFrame(measureOffsets);
    }
  }

  function mark() {
    queued = false;
    const sy = window.scrollY;
    bar.classList.toggle('scrolled', sy > 8);
    if (!resumePill.hidden && resumePill.dataset.mode === 'resume' && sy > 240) resumePill.hidden = true;
    const ratio = Math.min(1, Math.max(0, sy / maxScrollCache));
    progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    const pct = Math.round(ratio * 100);
    pctBadge.textContent = pct + '%';
    if (readMins >= 4) {
      const rem = Math.max(0, Math.ceil(readMins * (1 - ratio)));
      remLabel.textContent = rem > 0 ? `剩余约 ${rem} 分钟` : '已读至文末';
    }
    fillRing.setAttribute('stroke-dashoffset', (circ * (1 - ratio)).toFixed(2));
    topBtn.classList.toggle('visible', sy > 360);

    const atEnd = sy > 0 && sy >= maxScrollCache - 2;
    let current = anchors[0];
    if (atEnd) {
      for (let i = anchors.length - 1; i >= 0; i--) {
        if (offsets[i] !== Infinity) { current = anchors[i]; break; }
      }
    } else {
      const target = sy + 114;
      let lo = 0, hi = offsets.length - 1, best = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (offsets[mid] <= target) { best = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      current = anchors[best] || anchors[0];
    }

    if (current === active) return;
    active?.a.removeAttribute('aria-current');
    current.a.setAttribute('aria-current', 'location');
    active = current;
    if (h2Count >= 5) {
      const stopIdx = current.parentIdx >= 0 ? current.parentIdx : anchors.indexOf(current);
      for (let i = 1; i < stopIdx; i++) {
        if (anchors[i].level === 2 && offsets[i] !== Infinity) {
          anchors[i].a.dataset.read = '1';
        }
      }
    }

    const activeParent = current.parentIdx >= 0 ? anchors[current.parentIdx] : current.level === 2 ? current : null;
    if (allCollapsed && autoExpandedGroup && autoExpandedGroup !== activeParent) {
      const prevChildren = groupChildren.get(autoExpandedGroup.groupId);
      if (prevChildren) setTocGroup(autoExpandedGroup, prevChildren, true);
      autoExpandedGroup = null;
    }
    if (current.parentIdx >= 0 && activeParent && activeParent.a.classList.contains('toc-collapsed')) {
      const children = groupChildren.get(activeParent.groupId);
      if (children) {
        setTocGroup(activeParent, children, false);
        if (allCollapsed) autoExpandedGroup = activeParent;
      }
    }

    const chapterEntry = current.level === 3 && current.parentIdx >= 0 ? anchors[current.parentIdx] : current;
    const showCrumb = sy > 140 && chapterEntry !== anchors[0];
    activeChapterNode = showCrumb ? chapterEntry.node : null;
    crumb.textContent = showCrumb ? chapterEntry.title : '';
    crumb.classList.toggle('visible', showCrumb);

    if (!side.hidden && activeSideTab === 'toc' && !current.a.hidden) {
      current.a.scrollIntoView({ block: 'nearest' });
    }
  }

  const onScroll = () => {
    if (!queued) { queued = true; requestAnimationFrame(mark); }
    clearTimeout(savePosTimer);
    savePosTimer = setTimeout(saveReadingPos, 1200);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', scheduleMeasure, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(scheduleMeasure).observe(root);

  // === Interactive Figures & Scenario Panels (Run BEFORE general table enhancement!) ===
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
    const panel = el('div', 'read-demo');
    const body = el('div', 'demo-body');
    const caption = el('div', 'demo-head');
    const tabs = el('div', 'demo-tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', '切换场景');
    const content = el('div', 'demo-example');
    const flow = el('div', 'demo-flow');
    const result = el('div', 'demo-result');
    result.setAttribute('aria-live', 'polite');
    const choose = (label, render) => {
      const btn = button(label, () => {
        for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(btn === tab));
        render();
      });
      tabs.append(btn);
    };
    const [cols, ...data] = [...samples.rows].map(r => [...r.cells].map(c => c.textContent.trim()));
    caption.append(el('b', '', cols[0].replace(/^场景[ ·：]*/, '') || '场景推演'), el('small', '', '交互示例'));
    anchors[0].a.textContent = '场景演示';
    data.forEach(cells => choose(cells[0], () => {
      content.replaceChildren(el('b', 'demo-icon', '↳'), el('span', '', cells[1]));
      flow.replaceChildren();
      cols.slice(2, -2).forEach((stage, i) => {
        const item = el('div', 'demo-stage');
        item.append(el('i', '', i + 1), el('b', '', stage), el('span', '', cells[i + 2]));
        flow.append(item);
      });
      result.replaceChildren(el('b', '', cells.at(-2)), el('span', '', cells.at(-1)));
    }));
    tabs.firstChild.click();
    body.append(caption, tabs, content, flow);
    panel.append(body, result);
    return panel;
  }

  // === Feishu Heading Hover Controls (Anchor Copy + Collapsible Sections) ===
  const sectionFolders = [];
  const headingRank = tag => Number(tag.slice(1));

  for (const h of root.querySelectorAll(':scope > h2, :scope > h3, :scope > h4')) {
    const level = headingRank(h.tagName);
    const tools = el('span', 'heading-tools');

    if (level === 2 || level === 3) {
      const members = [];
      let sib = h.nextElementSibling;
      while (sib && !sib.classList.contains('more-posts')) {
        if (/^H[1-6]$/.test(sib.tagName) && headingRank(sib.tagName) <= level) break;
        members.push(sib);
        sib = sib.nextElementSibling;
      }
      if (members.length) {
        let folded = false;
        let pill = null;
        const foldBtn = button('', () => setFolded(!folded), 'sec-fold-btn');
        foldBtn.title = '折叠 / 展开本节';
        foldBtn.setAttribute('aria-label', '折叠本节');
        foldBtn.setAttribute('aria-expanded', 'true');
        foldBtn.append(icon('M6 9l6 6 6-6'));
        tools.append(foldBtn);

        function setFolded(next) {
          if (next === folded) return;
          folded = next;
          h.classList.toggle('is-folded', folded);
          foldBtn.setAttribute('aria-expanded', String(!folded));
          foldBtn.setAttribute('aria-label', folded ? '展开本节' : '折叠本节');
          if (folded) {
            for (const m of members) {
              if (!m.dataset.foldedBy) m.dataset.foldedBy = h.id;
            }
            pill = button(`已折叠 ${members.length} 项 · 点击展开`, () => setFolded(false), 'section-folded-pill');
            h.after(pill);
          } else {
            for (const m of members) {
              if (m.dataset.foldedBy === h.id) delete m.dataset.foldedBy;
            }
            pill?.remove();
            pill = null;
          }
          scheduleMeasure();
        }
        sectionFolders.push({ level, setFolded, isFolded: () => folded, members, heading: h });
      }
    }

    const copyBtn = button('', async () => {
      const url = location.protocol === 'file:'
        ? '#' + h.id
        : location.origin + location.pathname + '#' + h.id;
      try { history.replaceState(null, '', '#' + h.id); } catch { /* file: */ }
      try {
        await navigator.clipboard.writeText(url);
        toast('已复制章节链接');
      } catch {
        toast('已定位到章节 #' + h.id);
      }
    }, 'sec-link-btn');
    copyBtn.title = '复制章节链接';
    copyBtn.setAttribute('aria-label', '复制章节链接');
    copyBtn.append(icon('M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 1 0 7.07 7.07L13 19.07'));
    tools.append(copyBtn);
    h.append(tools);
  }

  function toggleAllSections(collapse) {
    for (const s of sectionFolders) {
      if (collapse ? s.level === 2 : true) s.setFolded(collapse);
    }
  }
  function expandParentsOf(target) {
    for (const s of sectionFolders) {
      if (s.isFolded() && (s.members.includes(target) || s.members.some(m => m.contains(target)))) {
        s.setFolded(false);
      }
    }
    let det = target.closest('details:not([open])');
    while (det) { det.open = true; det = det.parentElement?.closest('details:not([open])'); }
    const hiddenPanel = target.closest('.md-tab-panel[hidden]');
    if (hiddenPanel) {
      const group = hiddenPanel.closest('.md-tabs');
      const lbl = hiddenPanel.dataset.tabLabel;
      if (group && lbl) selectTabInGroup(group, lbl, false);
    }
  }

  // === Interactive Multi-Tab Switcher (:::tabs) with Cross-Page Label Sync ===
  const allTabGroups = [...root.querySelectorAll('.md-tabs[data-tabs]')];
  function selectTabInGroup(group, label, syncOthers) {
    const btns = [...group.querySelectorAll(':scope > .md-tabs-bar > [role="tab"]')];
    const panels = [...group.querySelectorAll(':scope > .md-tab-panel')];
    if (!btns.some(b => b.dataset.tabLabel === label)) return;
    const prevTop = syncOthers ? group.getBoundingClientRect().top : null;
    btns.forEach(b => b.setAttribute('aria-selected', String(b.dataset.tabLabel === label)));
    panels.forEach(p => { p.hidden = p.dataset.tabLabel !== label; });
    if (syncOthers) {
      for (const other of allTabGroups) {
        if (other !== group) selectTabInGroup(other, label, false);
      }
      const nextTop = group.getBoundingClientRect().top;
      if (Math.abs(nextTop - prevTop) > 1) window.scrollBy(0, nextTop - prevTop);
      scheduleMeasure();
    }
  }
  for (const group of allTabGroups) {
    const barTabs = group.querySelector(':scope > .md-tabs-bar');
    if (!barTabs) continue;
    const btns = [...barTabs.querySelectorAll(':scope > [role="tab"]')];
    btns.forEach((btn, idx) => {
      btn.addEventListener('click', () => selectTabInGroup(group, btn.dataset.tabLabel, true));
      btn.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
          e.preventDefault();
          const next = e.key === 'Home' ? 0
            : e.key === 'End' ? btns.length - 1
            : (idx + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length;
          btns[next].focus();
          selectTabInGroup(group, btns[next].dataset.tabLabel, true);
        }
      });
    });
  }

  // === Click / Keyboard to Reveal Spoilers (||...|| / .spoiler) ===
  root.addEventListener('click', e => {
    const sp = e.target.closest('.spoiler');
    if (sp) sp.classList.toggle('revealed');
  });
  root.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const sp = e.target.closest('.spoiler');
    if (sp) { e.preventDefault(); sp.classList.toggle('revealed'); }
  });

  // === Feishu Interactive Tables (Copy TSV, Copy Markdown, Filter, Column Sort, Wide Modal) ===
  function openWideTable(box) {
    const modal = el('dialog', 'table-modal');
    modal.tabIndex = -1;
    modal.setAttribute('aria-label', '宽屏查看表格');
    const mhead = el('div', 'modal-head');
    mhead.append(el('span', '', '宽屏表格视图'), el('span', 'modal-hint', 'ESC 关闭'), button('关闭', () => modal.close(), 'modal-close'));
    const mbody = el('div', 'modal-body');
    const placeholder = el('div');
    box.replaceWith(placeholder);
    mbody.append(box);
    modal.append(mhead, mbody);
    root.append(modal);
    const restore = () => {
      if (!modal.isConnected) return;
      window.removeEventListener('beforeprint', restore);
      placeholder.replaceWith(box);
      modal.remove();
    };
    modal.addEventListener('close', restore);
    modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
    window.addEventListener('beforeprint', restore);
    modal.showModal();
    modal.focus({ preventScroll: true });
  }

  for (const scrollBox of root.querySelectorAll('.scroll-table:not(.demo-source)')) {
    const table = scrollBox.querySelector('table');
    if (!table || !table.rows.length) continue;
    const thead = table.tHead;
    const tbody = table.tBodies[0];
    const bodyRows = tbody ? [...tbody.rows] : [...table.rows].slice(1);
    const colCount = table.rows[0].cells.length;
    const box = el('div', 'table-box');
    scrollBox.before(box);
    box.append(scrollBox);

    const tbar = el('div', 'table-tools');
    if (bodyRows.length >= 4) {
      tbar.append(el('span', 'table-meta', `${bodyRows.length} 行 × ${colCount} 列`));
    }
    if (bodyRows.length >= 5) {
      const filter = el('input');
      filter.type = 'search';
      filter.placeholder = '筛选表格行…';
      filter.setAttribute('aria-label', '筛选表格内容');
      let emptyRow = null;
      filter.addEventListener('input', () => {
        const q = filter.value.trim().toLowerCase();
        let shown = 0;
        for (const r of bodyRows) {
          const hit = !q || r.textContent.toLowerCase().includes(q);
          if (hit) { delete r.dataset.filterHidden; shown++; }
          else r.dataset.filterHidden = '1';
        }
        if (tbody) {
          if (q && shown === 0) {
            if (!emptyRow) {
              emptyRow = el('tr', 'table-empty-row');
              const td = el('td');
              td.colSpan = colCount;
              emptyRow.append(td);
            }
            const td = emptyRow.firstChild;
            td.replaceChildren(
              document.createTextNode(`没有匹配「${filter.value.trim()}」的行`),
              button('清空筛选', () => { filter.value = ''; filter.dispatchEvent(new Event('input')); filter.focus(); })
            );
            if (!emptyRow.isConnected) tbody.append(emptyRow);
          } else {
            emptyRow?.remove();
          }
        }
        const meta = tbar.querySelector('.table-meta');
        if (meta) meta.textContent = q ? `匹配 ${shown} / ${bodyRows.length} 行` : `${bodyRows.length} 行 × ${colCount} 列`;
      });
      tbar.append(filter);
    }
    table.addEventListener('dblclick', async e => {
      const td = e.target.closest('td');
      if (!td || e.target.closest('a, button, code, .table-empty-row')) return;
      const val = td.textContent.replace(/\s+/g, ' ').trim();
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        toast('已复制单元格：' + (val.length > 24 ? val.slice(0, 24) + '…' : val));
      } catch { /* ignore */ }
    });

    if (colCount >= 5) {
      const wideBtn = button('宽屏', () => openWideTable(box));
      wideBtn.dataset.tableAction = 'wide';
      wideBtn.title = '宽屏查看完整表格';
      tbar.append(wideBtn);
    }

    const copyMd = button('Markdown', async () => {
      const rows = [...table.rows].filter(r => !r.dataset.filterHidden && !r.classList.contains('table-empty-row'));
      const mdLines = rows.map(r => '| ' + [...r.cells].map(c => c.textContent.trim().replace(/\|/g, '\\|').replace(/\s+/g, ' ')).join(' | ') + ' |');
      if (mdLines.length) mdLines.splice(1, 0, '| ' + Array(colCount).fill('---').join(' | ') + ' |');
      try {
        await navigator.clipboard.writeText(mdLines.join('\n'));
        toast('已复制为 Markdown 表格');
      } catch { toast('浏览器未授权剪贴板'); }
    });
    copyMd.title = '复制为 Markdown 表格源码';
    tbar.append(copyMd);

    const copyTbl = button('复制表格', async () => {
      const lines = [...table.rows]
        .filter(r => !r.dataset.filterHidden && !r.classList.contains('table-empty-row'))
        .map(r => [...r.cells].map(c => c.textContent.trim().replace(/\s+/g, ' ')).join('\t'));
      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        toast('已复制表格（可直接粘贴到飞书表格 / Excel）');
      } catch { toast('浏览器未授权剪贴板，请手动选中复制'); }
    });
    copyTbl.prepend(icon('M8 8h11v12H8zM5 16H4V4h11v1'));
    tbar.append(copyTbl);
    box.prepend(tbar);

    const hasSpans = table.querySelector('[colspan],[rowspan]');
    if (thead && tbody && bodyRows.length >= 3 && !hasSpans) {
      const originalOrder = [...bodyRows];
      const headers = [...thead.rows[0].cells];
      headers.forEach((th, colIdx) => {
        th.dataset.sortable = '1';
        th.tabIndex = 0;
        const doSort = () => {
          const cur = th.getAttribute('aria-sort');
          const next = cur === 'ascending' ? 'descending' : cur === 'descending' ? 'none' : 'ascending';
          headers.forEach(h => h.removeAttribute('aria-sort'));
          if (next === 'none') {
            originalOrder.forEach(r => tbody.append(r));
            return;
          }
          th.setAttribute('aria-sort', next);
          const dir = next === 'ascending' ? 1 : -1;
          const sorted = [...bodyRows].sort((a, b) => {
            const ta = a.cells[colIdx]?.textContent.trim() || '';
            const tb = b.cells[colIdx]?.textContent.trim() || '';
            const na = Number(ta.replace(/[,%¥$]/g, ''));
            const nb = Number(tb.replace(/[,%¥$]/g, ''));
            if (ta !== '' && tb !== '' && !Number.isNaN(na) && !Number.isNaN(nb)) return (na - nb) * dir;
            return ta.localeCompare(tb, 'zh-CN', { numeric: true }) * dir;
          });
          sorted.forEach(r => tbody.append(r));
        };
        th.addEventListener('click', doSort);
        th.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doSort(); }
        });
      });
    }
  }

  // === Interactive Task Lists with Live Progress ===
  const taskStorageKey = 'clarity-tasks:' + docKey;
  let savedTasks = {};
  try { savedTasks = JSON.parse(getPref(taskStorageKey, '{}')) || {}; } catch { savedTasks = {}; }
  let taskIdx = 0;

  for (const list of root.querySelectorAll('ul.contains-task-list, ul:has(> li.task-list-item)')) {
    const boxes = [...list.querySelectorAll(':scope > li.task-list-item > input.task-list-item-checkbox')];
    if (!boxes.length) continue;
    let progressText, progressFill;
    if (boxes.length >= 2) {
      const strip = el('div', 'task-progress');
      progressText = el('span', '', '');
      const barWrap = el('div', 'task-progress-bar');
      progressFill = el('div', 'task-progress-fill');
      barWrap.append(progressFill);
      strip.append(progressText, barWrap);
      list.before(strip);
    }
    const updateProgress = () => {
      if (!progressText) return;
      const done = boxes.filter(b => b.checked).length;
      progressText.textContent = `已完成 ${done} / ${boxes.length}`;
      progressFill.style.transform = `scaleX(${(done / boxes.length).toFixed(3)})`;
    };
    boxes.forEach(cb => {
      const id = String(taskIdx++);
      cb.disabled = false;
      if (Object.hasOwn(savedTasks, id)) cb.checked = Boolean(savedTasks[id]);
      cb.addEventListener('change', () => {
        savedTasks[id] = cb.checked;
        setPref(taskStorageKey, JSON.stringify(savedTasks));
        updateProgress();
      });
    });
    updateProgress();
  }

  // === Feishu Image Gallery Lightbox Pro (Zoom, Pan, 1:1, Download, Prev/Next) ===
  const galleryImgs = [...root.querySelectorAll('img')].filter(img => !img.closest('.paper-figure'));
  const lightbox = el('dialog', 'read-lightbox');
  lightbox.setAttribute('aria-label', '图片画廊查看器');
  const lbTools = el('div', 'lb-tools');
  const lbStage = el('div', 'lb-stage');
  lbStage.tabIndex = 0;
  const lbCap = el('div', 'lb-caption');
  const lbZoomOut = button('−', () => setLbScale(lbScale / 1.25));
  lbZoomOut.setAttribute('aria-label', '缩小图片');
  const lbOut = el('output', '', '100%');
  const lbZoomIn = button('+', () => setLbScale(lbScale * 1.25));
  lbZoomIn.setAttribute('aria-label', '放大图片');
  const lbFitBtn = button('适应', () => setLbScale(lbFitScale()));
  const lbOneBtn = button('1:1', () => setLbScale(1));
  const lbPrev = button('←', () => showGalleryIdx(lbIdx - 1));
  lbPrev.setAttribute('aria-label', '上一张图片');
  const lbCounter = el('output', '', '');
  const lbNext = button('→', () => showGalleryIdx(lbIdx + 1));
  lbNext.setAttribute('aria-label', '下一张图片');
  const lbDownload = button('下载', () => {
    const cur = galleryImgs[lbIdx];
    if (!cur?.src) return;
    const a = document.createElement('a');
    a.href = cur.src;
    a.download = (cur.alt || `image-${lbIdx + 1}`).replace(/[\\/:*?"<>|]+/g, '_') + '.png';
    a.click();
    toast('已开始下载图片');
  });
  const lbSepNav = el('span', 'lb-sep');
  const lbSepAct = el('span', 'lb-sep');
  const lbClose = button('关闭', () => lightbox.close(), 'lb-close');
  lbTools.append(lbPrev, lbCounter, lbNext, lbSepNav, lbZoomOut, lbOut, lbZoomIn, lbFitBtn, lbOneBtn, lbSepAct, lbDownload, lbClose);
  lightbox.append(lbTools, lbStage, lbCap);
  document.body.append(lightbox);

  let lbIdx = 0;
  let lbScale = 1;
  let lbNaturalW = 600;
  let lbNaturalH = 400;

  function lbFitScale() {
    const w = Math.max(120, lbStage.clientWidth - 44);
    const h = Math.max(120, lbStage.clientHeight - 44);
    return Math.min(1, w / Math.max(1, lbNaturalW), h / Math.max(1, lbNaturalH));
  }
  function setLbScale(next) {
    const minS = Math.min(lbFitScale(), 0.25);
    lbScale = Math.min(4, Math.max(minS, next));
    lbStage.style.setProperty('--lb-w', Math.round(lbNaturalW * lbScale) + 'px');
    lbOut.textContent = Math.round(lbScale * 100) + '%';
    lbZoomOut.disabled = lbScale <= minS + 0.001;
    lbZoomIn.disabled = lbScale >= 4;
  }
  function showGalleryIdx(idx) {
    if (!galleryImgs.length) return;
    lbIdx = (idx + galleryImgs.length) % galleryImgs.length;
    const srcImg = galleryImgs[lbIdx];
    const copy = srcImg.cloneNode(true);
    copy.removeAttribute('tabindex');
    copy.removeAttribute('role');
    lbStage.replaceChildren(copy);
    lbNaturalW = srcImg.naturalWidth || srcImg.clientWidth || 800;
    lbNaturalH = srcImg.naturalHeight || srcImg.clientHeight || 600;
    const multi = galleryImgs.length > 1;
    lbPrev.hidden = !multi;
    lbNext.hidden = !multi;
    lbCounter.hidden = !multi;
    lbSepNav.hidden = !multi;
    lbCounter.textContent = `${lbIdx + 1} / ${galleryImgs.length}`;
    lbCap.textContent = srcImg.alt && !srcImg.alt.startsWith('[') ? srcImg.alt : '';
    requestAnimationFrame(() => setLbScale(lbFitScale()));
  }

  let lbDrag = null;
  lbStage.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    lbDrag = { x: e.clientX, y: e.clientY, left: lbStage.scrollLeft, top: lbStage.scrollTop };
    lbStage.classList.add('dragging');
    lbStage.setPointerCapture(e.pointerId);
  });
  lbStage.addEventListener('pointermove', e => {
    if (!lbDrag) return;
    lbStage.scrollLeft = lbDrag.left - (e.clientX - lbDrag.x);
    lbStage.scrollTop = lbDrag.top - (e.clientY - lbDrag.y);
  });
  const endLbDrag = () => { lbDrag = null; lbStage.classList.remove('dragging'); };
  lbStage.addEventListener('pointerup', endLbDrag);
  lbStage.addEventListener('pointercancel', endLbDrag);
  lbStage.addEventListener('wheel', e => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    setLbScale(lbScale * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
  }, { passive: false });
  lbStage.addEventListener('dblclick', () => {
    const f = lbFitScale();
    setLbScale(Math.abs(lbScale - f) < 0.04 ? Math.max(1, f * 1.5) : f);
  });
  lightbox.addEventListener('click', e => { if (e.target === lightbox) lightbox.close(); });
  lightbox.addEventListener('keydown', e => {
    if (galleryImgs.length > 1) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); showGalleryIdx(lbIdx - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); showGalleryIdx(lbIdx + 1); }
    }
  });

  galleryImgs.forEach((img, idx) => {
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', '放大查看 ' + (img.alt || '图表'));
    const alt = (img.alt || '').trim();
    if (alt && !alt.startsWith('[') && !/^(?:image[-_]|img[-_]|screenshot|pasted|[0-9a-f-]{12,})/i.test(alt) &&
        img.parentElement?.tagName === 'P' && img.parentElement.childNodes.length === 1) {
      img.after(el('span', 'img-caption', alt));
    }
    const open = () => {
      lightbox.showModal();
      showGalleryIdx(idx);
      lbStage.focus();
    };
    img.addEventListener('click', open);
    img.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
  });

  // === Enhanced Mermaid Diagram Viewer (Drag-to-Pan, Ctrl+Wheel, Copy Source, SVG & 2x PNG Export) ===
  function showDiagram(svg, event) {
    const box = svg.viewBox.baseVal;
    if (!box?.width || !box.height) return;
    const panel = svg.closest('.md-diagram-panel');
    const rawSource = panel?.dataset.mermaid || '';
    const rect = svg.getBoundingClientRect();
    const tapped = event.type === 'click' && event.detail > 0;
    const x = tapped ? (event.clientX - rect.left) / rect.width : 0.5;
    const y = tapped ? (event.clientY - rect.top) / rect.height : 0;
    const viewer = el('dialog', 'diagram-view');
    viewer.setAttribute('aria-label', '查看 Mermaid 图表');
    const toolbar = el('div', 'diagram-tools');
    const canvas = el('div', 'diagram-canvas');
    canvas.tabIndex = 0;
    const size = el('output');
    const less = button('−', () => resize(scale / 1.25));
    const more = button('+', () => resize(scale * 1.25));
    less.setAttribute('aria-label', '缩小图表');
    more.setAttribute('aria-label', '放大图表');
    const fit = () => Math.min((canvas.clientWidth - 40) / box.width, (canvas.clientHeight - 40) / box.height);

    const copySrcBtn = rawSource ? button('复制源码', async () => {
      try {
        await navigator.clipboard.writeText(rawSource);
        toast('已复制 Mermaid 源码');
      } catch { toast('浏览器未授权剪贴板'); }
    }) : null;

    const dlSvg = button('SVG', () => {
      const xml = new XMLSerializer().serializeToString(svg);
      const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = docTitle + '-diagram.svg';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('已导出矢量图 SVG');
    });
    dlSvg.title = '下载 SVG 矢量图';

    const dlPng = button('PNG', () => {
      const clone = svg.cloneNode(true);
      clone.setAttribute('width', String(Math.ceil(box.width)));
      clone.setAttribute('height', String(Math.ceil(box.height)));
      const xml = new XMLSerializer().serializeToString(clone);
      const dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
      const img = new Image();
      img.onload = () => {
        const dpr = 2;
        const pad = 24;
        const c = document.createElement('canvas');
        c.width = Math.ceil((box.width + pad * 2) * dpr);
        c.height = Math.ceil((box.height + pad * 2) * dpr);
        const ctx = c.getContext('2d');
        ctx.scale(dpr, dpr);
        ctx.fillStyle = getComputedStyle(canvas).backgroundColor || '#ffffff';
        ctx.fillRect(0, 0, box.width + pad * 2, box.height + pad * 2);
        ctx.drawImage(img, pad, pad, box.width, box.height);
        c.toBlob(blob => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = docTitle + '-diagram@2x.png';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          toast('已导出 2× 高清 PNG');
        });
      };
      img.onerror = () => toast('当前环境无法转出 PNG，请改用 SVG');
      img.src = dataUrl;
    });
    dlPng.title = '导出 2× 高清 PNG 图片';

    // Preserve 适应窗口 at nth-last-child(2) and 关闭 at last-child!
    toolbar.append(less, size, more, el('span', 'lb-sep'));
    if (copySrcBtn) toolbar.append(copySrcBtn);
    toolbar.append(dlSvg, dlPng, el('span', 'lb-sep'), button('适应窗口', () => resize(fit())), button('关闭', () => viewer.close()));

    const spacer = el('div');
    spacer.style.height = rect.height + 'px';
    svg.replaceWith(spacer);
    canvas.append(svg);
    viewer.append(toolbar, canvas);
    root.append(viewer);

    let scale = 1;
    function resize(next) {
      const cx = (canvas.scrollLeft + canvas.clientWidth / 2) / Math.max(1, canvas.scrollWidth);
      const cy = (canvas.scrollTop + canvas.clientHeight / 2) / Math.max(1, canvas.scrollHeight);
      const minScale = Math.min(fit(), 0.25);
      scale = Math.min(4, Math.max(minScale, next));
      canvas.style.setProperty('--diagram-width', (box.width * scale) + 'px');
      size.textContent = Math.round(scale * 100) + '%';
      less.disabled = scale <= minScale + 0.001;
      more.disabled = scale >= 4;
      canvas.scrollLeft = cx * canvas.scrollWidth - canvas.clientWidth / 2;
      canvas.scrollTop = cy * canvas.scrollHeight - canvas.clientHeight / 2;
    }

    let drag = null;
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, left: canvas.scrollLeft, top: canvas.scrollTop };
      canvas.classList.add('dragging');
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      canvas.scrollLeft = drag.left - (e.clientX - drag.x);
      canvas.scrollTop = drag.top - (e.clientY - drag.y);
    });
    const endDrag = () => { drag = null; canvas.classList.remove('dragging'); };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('wheel', e => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      resize(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
    }, { passive: false });
    canvas.addEventListener('dblclick', () => {
      const f = fit();
      resize(Math.abs(scale - 1) < 0.04 ? f : 1);
    });

    function restore() {
      if (!viewer.isConnected) return;
      window.removeEventListener('beforeprint', restore);
      spacer.replaceWith(svg);
      viewer.remove();
      svg.focus({ preventScroll: true });
    }
    viewer.addEventListener('close', restore);
    viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
    window.addEventListener('beforeprint', restore);
    viewer.showModal();
    resize(1);
    canvas.scrollTo(x * canvas.scrollWidth - canvas.clientWidth / 2, y * canvas.scrollHeight - canvas.clientHeight / 2);
    canvas.focus();
  }
  function openChart(e) {
    const svg = e.target.closest('.mermaid > svg');
    if (!svg || e.target.closest('a')) return;
    e.preventDefault();
    showDiagram(svg, e);
  }
  root.addEventListener('click', openChart);
  root.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') openChart(e);
  });

  // === Feishu Selection Floating Toolbar + Persistent Local Highlights & Annotations ===
  const hlKey = 'clarity-hl:' + docKey;
  let highlights = [];
  try { highlights = JSON.parse(getPref(hlKey, '[]')) || []; } catch { highlights = []; }

  function saveHighlights() {
    setPref(hlKey, JSON.stringify(highlights));
    renderNotesPane();
  }

  function contentTextNodes() {
    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p || p.closest('.read-cover, .paper-figure, .read-demo, .demo-source, .print-scenarios, .heading-tools, .code-tools, .code-lines, .code-fold-hint, .table-tools, .task-progress, .math-copy, .img-caption, .more-posts, pre, svg, script, style, dialog')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let cur;
    while ((cur = walker.nextNode())) nodes.push(cur);
    return nodes;
  }

  function rangeOffsets(range) {
    const nodes = contentTextNodes();
    let offset = 0, start = Infinity, end = -1, raw = '';
    const nr = document.createRange();
    for (const n of nodes) {
      const len = n.nodeValue.length;
      nr.selectNodeContents(n);
      if (range.compareBoundaryPoints(Range.START_TO_END, nr) <= 0) break;
      if (range.compareBoundaryPoints(Range.END_TO_START, nr) < 0) {
        const s = range.startContainer === n ? range.startOffset : 0;
        const e = range.endContainer === n ? range.endOffset : len;
        if (e > s) {
          if (start === Infinity) start = offset + s;
          end = offset + e;
          raw += n.nodeValue.slice(s, e);
        }
      }
      offset += len;
    }
    if (start === Infinity || end <= start || !raw.trim()) return null;
    return { start, end, raw };
  }

  function applyHighlightRange(hl) {
    const nodes = contentTextNodes();
    let offset = 0;
    const segments = [];
    let matchedText = '';
    for (const n of nodes) {
      const len = n.nodeValue.length;
      const nStart = offset;
      const nEnd = offset + len;
      if (nEnd > hl.start && nStart < hl.end) {
        const s = Math.max(0, hl.start - nStart);
        const e = Math.min(len, hl.end - nStart);
        matchedText += n.nodeValue.slice(s, e);
        segments.push({ node: n, start: s, end: e });
      }
      offset = nEnd;
      if (offset >= hl.end) break;
    }
    const norm = s => (s || '').replace(/\s+/g, ' ').trim();
    if (!segments.length || norm(matchedText) !== norm(hl.quote)) return null;
    let firstMark = null;
    for (let i = segments.length - 1; i >= 0; i--) {
      const { node, start, end } = segments[i];
      let target = node;
      if (end < target.nodeValue.length) target.splitText(end);
      if (start > 0) target = target.splitText(start);
      const mk = el('mark', 'user-hl');
      mk.dataset.hlId = hl.id;
      mk.dataset.hlColor = hl.color;
      if (hl.note && i === segments.length - 1) mk.dataset.hasNote = '1';
      target.parentNode.insertBefore(mk, target);
      mk.append(target);
      firstMark = mk;
    }
    return firstMark;
  }

  function unwrapHighlight(id) {
    const marks = [...root.querySelectorAll(`mark.user-hl[data-hl-id="${CSS.escape(id)}"]`)];
    for (const mk of marks) {
      const parent = mk.parentNode;
      while (mk.firstChild) parent.insertBefore(mk.firstChild, mk);
      mk.remove();
      parent.normalize();
    }
  }

  function updateHighlightMarks(hl) {
    const marks = [...root.querySelectorAll(`mark.user-hl[data-hl-id="${CSS.escape(hl.id)}"]`)];
    marks.forEach((mk, idx) => {
      mk.dataset.hlColor = hl.color;
      if (hl.note && idx === marks.length - 1) mk.dataset.hasNote = '1';
      else delete mk.dataset.hasNote;
      mk.removeAttribute('title');
    });
  }

  // Restore saved highlights cleanly
  const validHighlights = [];
  for (const hl of highlights) {
    if (applyHighlightRange(hl)) validHighlights.push(hl);
  }
  highlights = validHighlights;

  // Floating Selection Toolbar
  const selBar = el('div', 'sel-bar');
  selBar.hidden = true;
  selBar.setAttribute('role', 'toolbar');
  selBar.setAttribute('aria-label', '划词快捷工具');
  let pendingRange = null;
  let pendingQuote = '';

  function nearestHeadingTitle(node) {
    let cur = node?.nodeType === 1 ? node : node?.parentElement;
    while (cur && cur.parentElement !== root) cur = cur.parentElement;
    let prev = cur?.previousElementSibling;
    while (prev) {
      if (/^H[1-3]$/.test(prev.tagName)) return prev.textContent.trim();
      prev = prev.previousElementSibling;
    }
    return active?.title || '文首';
  }

  function createHighlight(color, openNoteAfter) {
    if (!pendingRange || !pendingQuote) return;
    const pos = rangeOffsets(pendingRange);
    const secName = nearestHeadingTitle(pendingRange.startContainer);
    selBar.hidden = true;
    window.getSelection()?.removeAllRanges();
    if (!pos) { toast('该选区暂不支持跨代码块标注'); return; }
    const hl = {
      id: 'hl-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      start: pos.start,
      end: pos.end,
      quote: pos.raw.replace(/\s+/g, ' ').trim(),
      color,
      note: '',
      section: secName,
    };
    const mk = applyHighlightRange(hl);
    if (!mk) { toast('未能应用标注，请重新划词'); return; }
    highlights.push(hl);
    saveHighlights();
    if (openNoteAfter) openNoteEditor(hl, mk);
    else toast('已添加高亮标注');
  }

  for (const color of ['yellow', 'blue', 'green', 'pink']) {
    const dot = button('', () => createHighlight(color, false), 'sel-dot');
    dot.dataset.color = color;
    dot.title = '高亮标注';
    dot.setAttribute('aria-label', '高亮标注 ' + color);
    selBar.append(dot);
  }
  selBar.append(el('span', 'sel-sep'));
  selBar.append(
    button('批注', () => createHighlight('yellow', true), 'sel-btn'),
    button('引用', async () => {
      const secName = pendingRange ? nearestHeadingTitle(pendingRange.startContainer) : (active?.title || '文首');
      const sec = secName && secName !== '文首' ? ` · ${secName}` : '';
      const formatted = `> ${pendingQuote.replace(/\n+/g, '\n> ')}\n> ——《${docTitle}${sec}》`;
      selBar.hidden = true;
      try { await navigator.clipboard.writeText(formatted); toast('已复制带出处的引用'); }
      catch { toast('浏览器未授权剪贴板'); }
    }, 'sel-btn'),
    button('搜此词', () => {
      const q = pendingQuote.slice(0, 40);
      selBar.hidden = true;
      openSearch(q);
    }, 'sel-btn')
  );
  selBar.addEventListener('mousedown', e => e.preventDefault());
  document.body.append(selBar);

  // Inline Note Editor Popover
  const noteEditor = el('div', 'note-editor');
  noteEditor.hidden = true;
  noteEditor.setAttribute('role', 'dialog');
  noteEditor.setAttribute('aria-label', '编辑批注');
  const neHead = el('div', 'note-editor-head');
  const neTitle = el('span', '', '添加批注');
  neHead.append(neTitle);
  const neColorWrap = el('span');
  neColorWrap.style.cssText = 'display:inline-flex;gap:5px;margin-left:auto;';
  let editingHl = null;
  const neDots = [];
  for (const color of ['yellow', 'blue', 'green', 'pink']) {
    const d = button('', () => {
      if (!editingHl) return;
      editingHl.color = color;
      neDots.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.color === color)));
      updateHighlightMarks(editingHl);
      saveHighlights();
    }, 'sel-dot');
    d.dataset.color = color;
    d.setAttribute('aria-pressed', 'false');
    d.style.cssText = 'width:18px;height:18px;';
    neDots.push(d);
    neColorWrap.append(d);
  }
  neHead.append(neColorWrap);
  const neText = el('textarea');
  neText.placeholder = '写下你的思考、疑问或要点（支持 ⌘/Ctrl + Enter 保存）…';
  const neFoot = el('div', 'note-editor-foot');
  const neDel = button('移除标注', () => {
    if (!editingHl) return;
    unwrapHighlight(editingHl.id);
    highlights = highlights.filter(h => h.id !== editingHl.id);
    saveHighlights();
    noteEditor.hidden = true;
    toast('已移除高亮标注');
  }, 'btn-danger');
  const neCancel = button('取消', () => { noteEditor.hidden = true; });
  const neSave = button('保存', () => {
    if (!editingHl) return;
    editingHl.note = neText.value.trim();
    updateHighlightMarks(editingHl);
    saveHighlights();
    noteEditor.hidden = true;
    toast(editingHl.note ? '批注已保存' : '已更新标注');
  }, 'btn-primary');
  neText.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); neSave.click(); }
    else if (e.key === 'Escape') { e.preventDefault(); noteEditor.hidden = true; }
  });
  neFoot.append(neDel, neCancel, neSave);
  noteEditor.append(neHead, neText, neFoot);
  document.body.append(noteEditor);

  function openNoteEditor(hl, anchorEl) {
    editingHl = hl;
    neTitle.textContent = hl.note ? '编辑批注' : '添加批注';
    neText.value = hl.note || '';
    neDots.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.color === hl.color)));
    fnPop.hidden = true;
    const r = anchorEl.getBoundingClientRect();
    const left = Math.min(window.innerWidth - 336, Math.max(16, r.left + r.width / 2 - 160));
    const top = r.bottom + 180 < window.innerHeight ? r.bottom + 10 : Math.max(64, r.top - 178);
    noteEditor.style.left = left + 'px';
    noteEditor.style.top = top + 'px';
    noteEditor.hidden = false;
    neText.focus();
  }

  function renderNotesPane() {
    notesCountSpan.textContent = highlights.length ? String(highlights.length) : '';
    notesPane.replaceChildren();
    if (!highlights.length) {
      notesPane.append(el('div', 'notes-empty', '划选正文任意文字，即可添加飞书风格高亮标注与个人批注，刷新页面也会自动保留。'));
      return;
    }
    for (const hl of highlights) {
      const card = el('div', 'note-card');
      card.dataset.hlColor = hl.color;
      card.append(el('div', 'note-quote', hl.quote));
      if (hl.note) card.append(el('div', 'note-comment', hl.note));
      const foot = el('div', 'note-foot');
      foot.append(el('span', '', hl.section || '文首'));
      const editBtn = button('编辑', e => {
        e.stopPropagation();
        const mk = root.querySelector(`mark.user-hl[data-hl-id="${CSS.escape(hl.id)}"]`);
        if (mk) {
          expandParentsOf(mk);
          mk.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(() => openNoteEditor(hl, mk), 260);
        }
      });
      const delBtn = button('删除', e => {
        e.stopPropagation();
        unwrapHighlight(hl.id);
        highlights = highlights.filter(x => x.id !== hl.id);
        saveHighlights();
        toast('已移除标注');
      });
      foot.append(editBtn, delBtn);
      card.append(foot);
      card.addEventListener('click', () => {
        const mk = root.querySelector(`mark.user-hl[data-hl-id="${CSS.escape(hl.id)}"]`);
        if (!mk) return;
        expandParentsOf(mk);
        mk.scrollIntoView({ behavior: 'smooth', block: 'center' });
        mk.classList.add('search-flash');
        setTimeout(() => mk.classList.remove('search-flash'), 1100);
        if (compact.matches) setOutline(false);
      });
      notesPane.append(card);
    }
    const barAct = el('div', 'notes-actions');
    barAct.append(
      button('导出 Markdown', async () => {
        const lines = [`# 《${docTitle}》阅读笔记`, ''];
        for (const hl of highlights) {
          lines.push(`> ${hl.quote}`);
          if (hl.note) lines.push(`- 批注：${hl.note}`);
          lines.push(`- 出处：${hl.section || '文首'}`, '');
        }
        try { await navigator.clipboard.writeText(lines.join('\n')); toast('已复制全部标注为 Markdown'); }
        catch { toast('浏览器未授权剪贴板'); }
      }),
      button('清空', () => {
        for (const hl of highlights) unwrapHighlight(hl.id);
        highlights = [];
        saveHighlights();
        toast('已清空本页所有标注');
      })
    );
    notesPane.append(barAct);
  }
  renderNotesPane();

  let selTimer;
  function checkSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) { selBar.hidden = true; return; }
    const range = sel.getRangeAt(0);
    const anc = range.commonAncestorContainer;
    const host = anc.nodeType === 1 ? anc : anc.parentElement;
    if (!host || !root.contains(host) || host.closest('.read-cover, .paper-figure, .read-demo, pre, .code-frame, .heading-tools, .table-tools, dialog')) {
      selBar.hidden = true;
      return;
    }
    const text = sel.toString().trim();
    if (text.length < 2 || text.length > 600) { selBar.hidden = true; return; }
    const r = range.getBoundingClientRect();
    if (!r.width && !r.height) { selBar.hidden = true; return; }
    pendingRange = range.cloneRange();
    pendingQuote = sel.toString();
    const left = Math.min(window.innerWidth - 150, Math.max(150, r.left + r.width / 2));
    const top = Math.min(window.innerHeight - 16, Math.max(66, r.top - 10));
    selBar.style.left = left + 'px';
    selBar.style.top = top + 'px';
    selBar.hidden = false;
  }
  root.addEventListener('mouseup', () => { clearTimeout(selTimer); selTimer = setTimeout(checkSelection, 35); });
  root.addEventListener('keyup', () => { clearTimeout(selTimer); selTimer = setTimeout(checkSelection, 50); });
  root.addEventListener('click', e => {
    const mk = e.target.closest('mark.user-hl');
    if (mk && window.getSelection()?.isCollapsed) {
      const hl = highlights.find(h => h.id === mk.dataset.hlId);
      if (hl) { e.stopPropagation(); openNoteEditor(hl, mk); }
    }
  });
  document.addEventListener('mousedown', e => {
    if (!selBar.hidden && !selBar.contains(e.target)) selBar.hidden = true;
    if (!noteEditor.hidden && !noteEditor.contains(e.target) && !e.target.closest('mark.user-hl')) noteEditor.hidden = true;
  });

  // === Inline Code Double-Click to Copy ===
  root.addEventListener('dblclick', async e => {
    const code = e.target.closest(':not(pre) > code');
    if (!code || code.closest('.paper-figure')) return;
    const text = code.textContent.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast('已复制 ' + (text.length > 26 ? text.slice(0, 26) + '…' : text));
    } catch { /* ignore */ }
  });

  // === Footnote In-Place Hover Popover ===
  const fnPop = el('div', 'fn-popover');
  fnPop.hidden = true;
  document.body.append(fnPop);
  let fnHideTimer;
  function showFootnote(anchor) {
    const id = (anchor.getAttribute('href') || '').slice(1);
    const target = id && document.getElementById(id);
    if (!target) return;
    clearTimeout(fnHideTimer);
    const text = target.textContent.replace(/\s*↩[\ufe0e\ufe0f]?\s*$/g, '').trim();
    if (!text) return;
    fnPop.replaceChildren(el('div', 'fn-popover-title', '脚注 ' + anchor.textContent.trim()), el('div', '', text));
    const r = anchor.getBoundingClientRect();
    fnPop.style.left = Math.min(window.innerWidth - 200, Math.max(200, r.left + r.width / 2)) + 'px';
    fnPop.style.top = Math.max(66, r.top - 10) + 'px';
    fnPop.hidden = false;
  }
  const scheduleHideFn = () => { fnHideTimer = setTimeout(() => { fnPop.hidden = true; }, 160); };
  fnPop.addEventListener('mouseenter', () => clearTimeout(fnHideTimer));
  fnPop.addEventListener('mouseleave', scheduleHideFn);
  for (const fnLink of root.querySelectorAll('sup.footnote-ref a[href^="#"], a.footnote[href^="#"]')) {
    fnLink.addEventListener('mouseenter', () => showFootnote(fnLink));
    fnLink.addEventListener('focus', () => showFootnote(fnLink));
    fnLink.addEventListener('mouseleave', scheduleHideFn);
    fnLink.addEventListener('blur', scheduleHideFn);
  }

  // In-place Hover Preview for Highlights with Notes
  root.addEventListener('mouseover', e => {
    const mk = e.target.closest('mark.user-hl');
    if (!mk || !noteEditor.hidden) return;
    const hl = highlights.find(h => h.id === mk.dataset.hlId);
    if (!hl?.note) return;
    clearTimeout(fnHideTimer);
    fnPop.replaceChildren(
      el('div', 'fn-popover-title', '个人批注'),
      el('div', '', hl.note),
      el('div', 'fn-popover-hint', '点击高亮可编辑或修改颜色')
    );
    const r = mk.getBoundingClientRect();
    fnPop.style.left = Math.min(window.innerWidth - 200, Math.max(200, r.left + r.width / 2)) + 'px';
    fnPop.style.top = Math.max(66, r.top - 10) + 'px';
    fnPop.hidden = false;
  });
  root.addEventListener('mouseout', e => {
    if (e.target.closest('mark.user-hl')) scheduleHideFn();
  });

  // === Feishu Quick Search Command Palette (⌘K / Ctrl+K / /) with Category Tabs ===
  const searchDialog = el('dialog', 'read-search');
  searchDialog.setAttribute('aria-label', '文内快速搜索');
  const searchHead = el('div', 'search-head');
  const searchInput = el('input');
  searchInput.type = 'text';
  searchInput.autocomplete = 'off';
  searchInput.placeholder = '搜索章节标题、正文、代码或表格…';
  searchInput.setAttribute('aria-label', '搜索关键词');
  searchHead.append(icon('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5.2 12.2L20 20'), searchInput, el('kbd', '', 'ESC'));

  let searchCat = '全部';
  const searchTabsBar = el('div', 'search-tabs');
  const searchTabBtns = ['全部', '章节', '正文', '代码', '表格', '提示', '批注'].map(cat => {
    const b = button(cat, () => {
      searchCat = cat;
      searchTabBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      renderSearch(searchInput.value);
      searchInput.focus();
    });
    b.setAttribute('aria-pressed', String(cat === '全部'));
    searchTabsBar.append(b);
    return b;
  });

  const searchList = el('div', 'search-list');
  searchList.setAttribute('role', 'listbox');
  const searchFoot = el('div', 'search-foot');
  searchFoot.append(el('span', '', '↑↓ 选择 · Enter 跳转'), el('span', 'search-stat', ''));
  searchDialog.append(searchHead, searchTabsBar, searchList, searchFoot);
  document.body.append(searchDialog);

  let searchPool = null;
  let searchResults = [];
  let selectedIdx = 0;
  let searchTimer;

  function buildSearchPool() {
    if (searchPool) return searchPool;
    searchPool = [];
    for (const a of anchors.slice(1)) {
      searchPool.push({ kind: '章节', title: a.title, text: a.title, lower: a.title.toLowerCase(), node: a.node });
    }
    const blocks = root.querySelectorAll('p, li, blockquote, .callout, pre code, td');
    for (const node of blocks) {
      if (node.closest('.demo-source, .print-scenarios, .read-cover, .paper-figure')) continue;
      if (node.tagName === 'P' && node.closest('blockquote, .callout')) continue;
      if (node.classList.contains('md-alert-text')) continue;
      const raw = node.textContent.replace(/\s+/g, ' ').trim();
      if (raw.length < 4) continue;
      const kind = node.tagName === 'CODE' ? '代码'
        : node.tagName === 'TD' ? '表格'
        : node.classList.contains('md-alert') || node.classList.contains('callout') ? '提示'
        : node.tagName === 'BLOCKQUOTE' ? '引用' : '正文';
      searchPool.push({ kind, title: '', text: raw, lower: raw.toLowerCase(), node });
    }
    return searchPool;
  }

  function highlightText(parent, text, query) {
    const lower = text.toLowerCase();
    const pos = lower.indexOf(query);
    if (pos < 0) { parent.textContent = text; return; }
    const start = Math.max(0, pos - 28);
    const end = Math.min(text.length, pos + query.length + 56);
    const prefix = (start > 0 ? '…' : '') + text.slice(start, pos);
    const match = text.slice(pos, pos + query.length);
    const suffix = text.slice(pos + query.length, end) + (end < text.length ? '…' : '');
    parent.append(document.createTextNode(prefix), el('mark', '', match), document.createTextNode(suffix));
  }

  function renderSearch(query) {
    const q = query.trim().toLowerCase();
    const noteItems = highlights.map(hl => {
      const mk = root.querySelector(`mark.user-hl[data-hl-id="${CSS.escape(hl.id)}"]`);
      const combined = hl.note ? `${hl.note} — 「${hl.quote}」` : hl.quote;
      return mk ? { kind: '批注', title: '', text: combined, lower: combined.toLowerCase(), node: mk } : null;
    }).filter(Boolean);
    const pool = [...noteItems, ...buildSearchPool()];
    const catMatch = item => searchCat === '全部' || item.kind === searchCat || (searchCat === '正文' && item.kind === '引用');
    searchResults = [];
    if (!q) {
      const base = searchCat === '全部' ? pool.filter(x => x.kind === '章节') : pool.filter(catMatch);
      searchResults = base.slice(0, 24);
    } else {
      for (const item of pool) {
        if (catMatch(item) && item.lower.includes(q)) {
          searchResults.push(item);
          if (searchResults.length >= 36) break;
        }
      }
    }
    selectedIdx = 0;
    searchList.replaceChildren();
    searchFoot.querySelector('.search-stat').textContent = q
      ? `找到 ${searchResults.length} 条结果`
      : `共 ${anchors.length - 1} 个章节`;
    if (!searchResults.length) {
      searchList.append(el('div', 'search-empty', '没有找到匹配内容'));
      return;
    }
    searchResults.forEach((item, idx) => {
      const btn = button('', () => jumpToResult(item), 'search-item');
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(idx === 0));
      const titleRow = el('div', 'search-item-title');
      titleRow.append(el('span', 'search-item-tag', item.kind));
      const titleSpan = el('span');
      if (item.kind === '章节') {
        if (q) highlightText(titleSpan, item.title, q);
        else titleSpan.textContent = item.title;
        titleRow.append(titleSpan);
        btn.append(titleRow);
      } else {
        const snippet = el('div', 'search-item-snippet');
        highlightText(snippet, item.text, q);
        btn.append(titleRow, snippet);
      }
      searchList.append(btn);
    });
  }

  function updateSearchSelection(next) {
    if (!searchResults.length) return;
    selectedIdx = (next + searchResults.length) % searchResults.length;
    [...searchList.children].forEach((node, i) => {
      const sel = i === selectedIdx;
      node.setAttribute('aria-selected', String(sel));
      if (sel) node.scrollIntoView({ block: 'nearest' });
    });
  }

  function jumpToResult(item) {
    searchDialog.close();
    recordJumpOrigin(item.node);
    expandParentsOf(item.node);
    const frame = item.node.closest('.code-frame');
    if (frame) {
      const pre = frame.querySelector('pre');
      if (pre?.hidden) frame.querySelectorAll('.code-tools button')[1]?.click();
    }
    item.node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    item.node.classList.add('search-flash');
    setTimeout(() => item.node.classList.remove('search-flash'), 1200);
  }

  function openSearch(prefill = '') {
    togglePopover(false);
    if (searchDialog.open && !prefill) { searchDialog.close(); return; }
    searchInput.value = prefill;
    renderSearch(prefill);
    if (!searchDialog.open) searchDialog.showModal();
    searchInput.focus();
    searchInput.select();
  }
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderSearch(searchInput.value), 60);
  });
  searchInput.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); searchDialog.close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); updateSearchSelection(selectedIdx + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); updateSearchSelection(selectedIdx - 1); }
    else if (e.key === 'Enter' && searchResults[selectedIdx]) { e.preventDefault(); jumpToResult(searchResults[selectedIdx]); }
  });
  searchDialog.addEventListener('click', e => { if (e.target === searchDialog) searchDialog.close(); });

  // === Keyboard Shortcuts Cheat Sheet Modal (?) ===
  let keysModal = null;
  function openKeysModal() {
    if (!keysModal) {
      keysModal = el('dialog', 'keys-modal');
      keysModal.tabIndex = -1;
      keysModal.setAttribute('aria-label', '快捷键一览');
      const mh = el('div', 'modal-head');
      mh.append(el('span', '', '键盘快捷键一览'), button('关闭', () => keysModal.close(), 'modal-close'));
      const mb = el('div', 'modal-body');
      const grid = el('div', 'keys-grid');
      for (const [desc, k] of [
        ['文内快速搜索', isMac ? '⌘K / /' : 'Ctrl+K / /'],
        ['切换目录大纲', '['],
        ['切换专注阅读模式', 'F'],
        ['切换聚光阅读标尺', 'R'],
        ['切换深色 / 浅色模式', 'T'],
        ['循环切换页宽（标准 / 宽屏 / 全宽）', 'W'],
        ['画廊模式切换上/下一张图片', '← / →'],
        ['双击图片 / 图表切换适应或原比例', '双击'],
        ['查看本快捷键面板', '?'],
        ['关闭当前浮层或退出专注', 'Esc'],
      ]) {
        const r = el('div');
        r.append(el('span', '', desc), el('kbd', '', k));
        grid.append(r);
      }
      mb.append(grid);
      keysModal.append(mh, mb);
      keysModal.addEventListener('click', e => { if (e.target === keysModal) keysModal.close(); });
      document.body.append(keysModal);
    }
    if (keysModal.open) keysModal.close();
    else {
      keysModal.showModal();
      keysModal.focus({ preventScroll: true });
    }
  }

  // Global keyboard shortcuts
  document.addEventListener('keydown', e => {
    const typing = e.target?.matches?.('input, textarea, [contenteditable="true"]');
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
      return;
    }
    if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector('dialog[open]')) {
      if (e.key === '/') { e.preventDefault(); openSearch(); return; }
      if (e.key === '[') { e.preventDefault(); setOutline(side.hidden); return; }
      if (e.key.toLowerCase() === 'f') { e.preventDefault(); setFocusMode(!focusMode); return; }
      if (e.key.toLowerCase() === 'r') { e.preventDefault(); setRulerMode(!rulerMode); return; }
      if (e.key.toLowerCase() === 't') { e.preventDefault(); toggleTheme(); return; }
      if (e.key.toLowerCase() === 'w') {
        e.preventDefault();
        const order = ['normal', 'wide', 'full'];
        const labels = { normal: '标准', wide: '宽屏', full: '全宽' };
        pageWidth = order[(order.indexOf(pageWidth) + 1) % order.length];
        document.body.dataset.width = pageWidth;
        setPref('clarity-width', pageWidth);
        syncWidthButtons();
        scheduleMeasure();
        toast('页宽已切换为' + labels[pageWidth]);
        return;
      }
      if (e.key === '?') { e.preventDefault(); openKeysModal(); return; }
    }
    if (e.key === 'Escape') {
      if (!noteEditor.hidden) { noteEditor.hidden = true; return; }
      if (!selBar.hidden) { selBar.hidden = true; return; }
      if (!popover.hidden) { togglePopover(false); aaBtn.focus(); return; }
      if (rulerMode && !document.querySelector('dialog[open]')) { setRulerMode(false); return; }
      if (focusMode && !document.querySelector('dialog[open]')) { setFocusMode(false); return; }
      if (compact.matches && !side.hidden && !document.querySelector('dialog[open]')) {
        setOutline(false);
        toggle.focus();
      }
    }
  });

  // === Feishu Enhanced Code Blocks (macOS Dots, Language Badge, Wrap, Fold, Line Numbers, Fullscreen Modal, Copy) ===
  function openCodeModal(frame) {
    const modal = el('dialog', 'code-modal');
    modal.tabIndex = -1;
    modal.setAttribute('aria-label', '宽屏查看代码');
    const mh = el('div', 'modal-head');
    let fs = 14;
    const setFs = next => {
      fs = Math.min(20, Math.max(12, next));
      frame.style.setProperty('--cf-fs', fs + 'px');
    };
    const zoomWrap = el('span', 'code-zoom');
    const minus = button('A−', () => setFs(fs - 1));
    minus.title = '缩小代码字号';
    const plus = button('A+', () => setFs(fs + 1));
    plus.title = '放大代码字号';
    zoomWrap.append(minus, plus);
    mh.append(el('span', '', '宽屏代码检视'), zoomWrap, el('span', 'modal-hint', 'ESC 关闭'), button('关闭', () => modal.close(), 'modal-close'));
    const mb = el('div', 'modal-body');
    const placeholder = el('div');
    frame.replaceWith(placeholder);
    mb.append(frame);
    modal.append(mh, mb);
    root.append(modal);
    const restore = () => {
      if (!modal.isConnected) return;
      window.removeEventListener('beforeprint', restore);
      frame.style.removeProperty('--cf-fs');
      placeholder.replaceWith(frame);
      modal.remove();
    };
    modal.addEventListener('close', restore);
    modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
    window.addEventListener('beforeprint', restore);
    modal.showModal();
    modal.focus({ preventScroll: true });
  }

  const languages = {
    cpp: 'C++', 'c++': 'C++', c: 'C', javascript: 'JavaScript', js: 'JavaScript', jsx: 'JSX',
    typescript: 'TypeScript', ts: 'TypeScript', tsx: 'TSX', python: 'Python', py: 'Python',
    rust: 'Rust', rs: 'Rust', go: 'Go', java: 'Java', kotlin: 'Kotlin', swift: 'Swift',
    bash: 'Bash', sh: 'Shell', shell: 'Shell', zsh: 'Zsh', sql: 'SQL', sqlite: 'SQL',
    json: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML', xml: 'XML', html: 'HTML',
    css: 'CSS', scss: 'SCSS', markdown: 'Markdown', md: 'Markdown', diff: 'Diff',
    dockerfile: 'Dockerfile', nginx: 'Nginx', graphql: 'GraphQL', ruby: 'Ruby', text: '纯文本',
  };

  root.querySelectorAll('pre > code').forEach((code, index) => {
    const pre = code.parentElement;
    if (pre.closest('.code-frame') || code.matches('.language-mermaid, pre.language-mermaid > code')) return;
    const language = [...code.classList].find(c => c.startsWith('language-'))?.slice(9) || 'text';
    const langLabel = Object.hasOwn(languages, language) ? languages[language] : language.toUpperCase();
    const rawLines = code.textContent.replace(/\n$/, '').split('\n');
    const lineCount = rawLines.length;

    const frame = el('div', lineCount >= 18 ? 'code-frame tall' : 'code-frame');
    const barEl = el('div', 'code-tools');
    const dots = el('span', 'code-dots');
    dots.setAttribute('aria-hidden', 'true');
    dots.append(el('i'), el('i'), el('i'));
    const codeTitle = (pre.dataset.title || '').trim();
    const hlSet = new Set();
    if (pre.dataset.hlLines) {
      for (const part of pre.dataset.hlLines.split(',')) {
        const seg = part.split('-').map(n => Number(n.trim()));
        if (seg.length === 1 && seg[0] > 0) hlSet.add(seg[0]);
        else if (seg.length === 2 && seg[0] > 0 && seg[1] >= seg[0]) {
          for (let k = seg[0]; k <= Math.min(seg[1], lineCount); k++) hlSet.add(k);
        }
      }
    }
    barEl.append(dots);
    if (codeTitle) barEl.append(el('span', 'code-title', codeTitle));
    barEl.append(el('span', 'code-lang', langLabel));
    if (lineCount > 1) barEl.append(el('span', 'code-count', lineCount + ' 行'));

    const bodyWrap = el('div', 'code-body');
    const foldHint = el('div', 'code-fold-hint', `代码已折叠 · 共 ${lineCount} 行，点击展开`);
    foldHint.hidden = true;

    pre.before(frame);
    if (hlSet.size) {
      const hlLayer = el('div', 'code-hl-layer');
      hlLayer.setAttribute('aria-hidden', 'true');
      for (const ln of hlSet) {
        if (ln > lineCount) continue;
        const band = el('div', 'code-hl-band');
        band.style.setProperty('--hl-idx', String(ln - 1));
        hlLayer.append(band);
      }
      bodyWrap.append(hlLayer);
    }
    bodyWrap.append(pre);
    frame.append(barEl, bodyWrap, foldHint);
    pre.id ||= 'code-' + (index + 1);

    const action = (name, handle) => {
      const btn = button(name, () => handle(btn));
      btn.setAttribute('aria-controls', pre.id);
      barEl.append(btn);
      return btn;
    };

    // Keep controls[0] = wrap, controls[1] = fold, controls[2] = line numbers!
    let linesGutter = null;
    const wrap = action('换行', btn => {
      const wrapped = frame.classList.toggle('wrap');
      btn.setAttribute('aria-pressed', String(wrapped));
      if (numBtn) numBtn.disabled = wrapped || pre.hidden;
    });
    wrap.setAttribute('aria-pressed', 'false');

    const toggleFold = () => {
      pre.hidden = !pre.hidden;
      bodyWrap.hidden = pre.hidden;
      foldHint.hidden = !pre.hidden;
      fold.textContent = pre.hidden ? '展开' : '折叠';
      fold.setAttribute('aria-expanded', String(!pre.hidden));
      wrap.disabled = pre.hidden;
      if (numBtn) numBtn.disabled = pre.hidden || frame.classList.contains('wrap');
      scheduleMeasure();
    };
    const fold = action('折叠', toggleFold);
    fold.dataset.codeAction = 'fold';
    fold.setAttribute('aria-expanded', 'true');
    foldHint.addEventListener('click', toggleFold);

    let numBtn = null;
    if (lineCount >= 3) {
      numBtn = action('行号', btn => {
        if (!linesGutter) {
          linesGutter = el('div', 'code-lines');
          linesGutter.setAttribute('aria-hidden', 'true');
          const frag = document.createDocumentFragment();
          for (let i = 1; i <= lineCount; i++) {
            const lnEl = el('span', hlSet.has(i) ? 'code-ln is-hl' : 'code-ln', String(i));
            frag.append(lnEl);
          }
          linesGutter.append(frag);
          bodyWrap.prepend(linesGutter);
        }
        const on = frame.classList.toggle('numbered');
        btn.setAttribute('aria-pressed', String(on));
      });
      numBtn.setAttribute('aria-pressed', 'false');
    }

    if (lineCount >= 4) {
      const expandBtn = action('放大', () => {
        if (pre.hidden) toggleFold();
        openCodeModal(frame);
      });
      expandBtn.dataset.codeAction = 'expand';
    }

    let timer;
    const copy = action('复制', async btn => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(code.textContent);
        btn.textContent = '已复制';
        btn.classList.add('copied');
        toast('已复制代码');
      } catch {
        if (pre.hidden) toggleFold();
        const selection = window.getSelection();
        selection.selectAllChildren(code);
        btn.textContent = '已选中';
        toast('已选中代码，请按快捷键复制');
      }
      timer = setTimeout(() => { btn.textContent = '复制'; btn.classList.remove('copied'); }, 2200);
    });
    copy.setAttribute('aria-live', 'polite');
  });

  // === Block Formula 1-Click LaTeX Copy ===
  for (const mathBlock of root.querySelectorAll('.md-math-block[data-tex]')) {
    const tex = mathBlock.dataset.tex;
    if (!tex) continue;
    const copyTex = button('LaTeX', async () => {
      try {
        await navigator.clipboard.writeText(tex);
        copyTex.textContent = '已复制';
        toast('已复制 LaTeX 公式');
      } catch {
        toast('剪贴板未授权');
      }
      setTimeout(() => { copyTex.textContent = 'LaTeX'; }, 1800);
    }, 'math-copy');
    copyTex.title = '复制 LaTeX 公式源码';
    copyTex.setAttribute('aria-label', '复制 LaTeX 公式源码');
    mathBlock.append(copyTex);
  }

  // === Print Lifecycle Hygiene ===
  let printRestores = [];
  window.addEventListener('beforeprint', () => {
    printRestores = [];
    for (const item of root.querySelectorAll('details:not([open])')) {
      item.dataset.printOpened = '1';
      item.open = true;
    }
    for (const s of sectionFolders) {
      if (s.isFolded()) {
        s.setFolded(false);
        printRestores.push(() => s.setFolded(true));
      }
    }
  });
  window.addEventListener('afterprint', () => {
    for (const item of root.querySelectorAll('details[data-print-opened]')) {
      item.open = false;
      delete item.dataset.printOpened;
    }
    for (const fn of printRestores) fn();
    printRestores = [];
  });

  // Initial offset measurement & long-doc reading resume check
  scheduleMeasure();
  setTimeout(maybeShowResume, 450);
})();
