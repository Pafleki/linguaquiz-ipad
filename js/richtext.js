// Safe Rich Text helper (bold, italic, underline, 4 highlight colors)

const ALLOWED_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'SPAN', 'MARK', 'BR']);

export function sanitizeRichHtml(html) {
  if (!html) return '';
  const tmp = document.createElement('div');
  tmp.innerHTML = html;

  function cleanNode(node) {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent || '');
    if (node.nodeType !== Node.ELEMENT_NODE) return document.createTextNode('');
    const tag = node.tagName.toUpperCase();
    if (!ALLOWED_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      for (const child of node.childNodes) frag.appendChild(cleanNode(child));
      return frag;
    }
    const el = document.createElement(tag.toLowerCase());
    if ((tag === 'SPAN' || tag === 'MARK') && node.style && node.style.color) {
      el.style.color = node.style.color;
    }
    if ((tag === 'SPAN' || tag === 'MARK') && node.style && node.style.backgroundColor) {
      el.style.backgroundColor = node.style.backgroundColor;
      el.style.borderRadius = '4px';
      el.style.padding = '0 3px';
    }
    for (const child of node.childNodes) el.appendChild(cleanNode(child));
    return el;
  }

  const out = document.createElement('div');
  for (const child of tmp.childNodes) out.appendChild(cleanNode(child));
  return out.innerHTML;
}

export function renderCardRichText(plainText, richHtml) {
  if (richHtml && richHtml.trim()) {
    return sanitizeRichHtml(richHtml);
  }
  return String(plainText || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function createRichToolbar(targetEditable) {
  const bar = document.createElement('div');
  bar.className = 'rt-toolbar';

  const actions = [
    { label: 'B', title: 'Negrita', cmd: 'bold' },
    { label: 'I', title: 'Cursiva', cmd: 'italic' },
    { label: 'U', title: 'Subrayado', cmd: 'underline' },
    { label: '🟡', title: 'Resaltar amarillo', cmd: 'hiliteColor', val: 'rgba(245,183,49,0.35)' },
    { label: '🟢', title: 'Resaltar verde', cmd: 'hiliteColor', val: 'rgba(24,201,143,0.3)' },
    { label: '🔵', title: 'Resaltar azul', cmd: 'hiliteColor', val: 'rgba(56,189,248,0.3)' },
    { label: '🔴', title: 'Resaltar rosa', cmd: 'hiliteColor', val: 'rgba(255,93,115,0.3)' },
    { label: '✕', title: 'Limpiar formato', cmd: 'removeFormat' },
  ];

  for (const act of actions) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rt-btn';
    btn.textContent = act.label;
    btn.title = act.title;
    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      targetEditable.focus();
      document.execCommand(act.cmd, false, act.val || null);
      targetEditable.dispatchEvent(new Event('input', { bubbles: true }));
    });
    bar.appendChild(btn);
  }
  return bar;
}
