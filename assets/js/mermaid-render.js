// Run during export or a plain Jekyll preview. Published pages already contain SVG.
(async () => {
  const root = document.querySelector('#write');
  for (const code of root.querySelectorAll('pre > code.language-mermaid, pre.language-mermaid > code')) {
    const panel = document.createElement('div');
    panel.className = 'md-diagram-panel';
    panel.dataset.mermaid = code.textContent.trim();
    const drawing = document.createElement('div');
    drawing.className = 'md-diagram-panel-preview mermaid';
    drawing.textContent = code.textContent;
    panel.append(drawing);
    code.parentNode.replaceWith(panel);
  }
  const diagrams = root.querySelectorAll('.mermaid:not([data-processed])');
  if (!diagrams.length) return;
  mermaid.initialize({
    startOnLoad:false, securityLevel:'strict', theme:'default', htmlLabels:false,
    fontFamily:getComputedStyle(root).fontFamily,
    flowchart:{
      htmlLabels:false, curve:'basis', nodeSpacing:28, rankSpacing:34, padding:12,
      subGraphTitleMargin:{top:4, bottom:9},
    },
  });
  await document.fonts.ready;
  await mermaid.run({ nodes:diagrams });
  for (const diagram of diagrams) {
    const svg = diagram.querySelector(':scope > svg');
    if (!svg?.viewBox.baseVal.width || svg.querySelector('.error-icon')) {
      throw new Error('Mermaid 图表未成功生成，请检查代码块。');
    }
    const label = svg.querySelector('title')?.textContent ||
      diagram.closest('.md-diagram-panel')?.previousElementSibling?.closest('h2,h3,h4')?.textContent ||
      'Mermaid 图表';
    svg.setAttribute('role','button');
    svg.setAttribute('tabindex','0');
    svg.setAttribute('aria-label','放大查看 ' + label);
  }
})()
