/* 画廊的数据与行为：检索、填空、复制、收藏、图片加载。界面在 index.html。 */
(() => {
  const items = window.PROMPTS.map((x, i) => {
    return { ...x, n: i + 1, r: x.w / x.h, url: window.IMG_BASE + x.k,
      shape: x.w / x.h < 0.9 ? 'tall' : x.w / x.h > 1.1 ? 'wide' : 'square',
      blanks: (x.p.match(/\{argument\s/g) || []).length,
      hay: (x.t + ' ' + x.p + ' ' + x.g.join(' ') + ' ' + x.m).toLowerCase() };
  });
  const byId = new Map(items.map(x => [x.id, x]));

  /* 检索 */
  const SORT = {
    default: null,
    hot: (a, b) => b.v - a.v,
    copied: (a, b) => b.c - a.c,
    newest: (a, b) => b.d.localeCompare(a.d),
  };
  function query({ q = '', model = '', shape = '', tag = '', fav = false, blanks = false, sort = 'default' } = {}) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const out = items.filter(x => (!model || x.m === model) && (!shape || x.shape === shape) && (!tag || x.g.includes(tag))
      && (!fav || favs.has(x.id)) && (!blanks || x.blanks) && words.every(w => x.hay.includes(w)));
    return SORT[sort] ? out.sort(SORT[sort]) : out;
  }
  const count = (list, f) => { const m = new Map(); list.forEach(x => [].concat(f(x)).forEach(k => k && m.set(k, (m.get(k) || 0) + 1))); return [...m].sort((a, b) => b[1] - a[1]); };

  /* 收藏：存在浏览器本地 */
  const KEY = 'prompt-gallery-favs';
  let favs = new Set();
  try { favs = new Set(JSON.parse(localStorage.getItem(KEY) || '[]').filter(id => byId.has(id))); } catch {}
  function toggleFav(id) {
    favs.has(id) ? favs.delete(id) : favs.add(id);
    try { localStorage.setItem(KEY, JSON.stringify([...favs])); } catch {}
    return favs.has(id);
  }

  /* 提示词：中英双语切换 + {argument name="" default=""} 变成可编辑的空 */
  const ARG = /\{argument\s+name=\\?["“]([^"”\\]*)\\?["”]\s+default=\\?["“]([^"”]*?)\\?["”]\s*\}/g;
  const memo = new Map();
  function state(x) {
    if (!memo.has(x.id)) {
      const m = x.p.match(/^\s*\[中文\]([\s\S]*?)\[English\]([\s\S]*)$/);
      memo.set(x.id, { lang: 'zh', text: m ? { zh: m[1].trim(), en: m[2].trim() } : { zh: x.p }, values: {} });
    }
    return memo.get(x.id);
  }
  const isBilingual = x => 'en' in state(x).text;
  function parts(x) {
    const s = state(x), src = s.text[s.lang], out = []; let last = 0;
    for (const m of src.matchAll(ARG)) {
      if (m.index > last) out.push({ text: src.slice(last, m.index) });
      out.push({ name: m[1], text: s.values[m[1]] ?? m[2], preset: m[2] }); last = m.index + m[0].length;
    }
    if (last < src.length) out.push({ text: src.slice(last) });
    return out;
  }
  const finalText = x => parts(x).map(p => p.text).join('');
  function renderPrompt(box, x) {
    box.replaceChildren(...(x.p ? parts(x) : [{ text: '原站没有提供这张图的提示词。' }]).map(p => {
      if (p.name === undefined) return document.createTextNode(p.text);
      const b = el('span', { class: 'blank', role: 'textbox', tabindex: '0', spellcheck: 'false', title: p.name, 'aria-label': p.name }, p.text);
      b.contentEditable = 'plaintext-only';
      if (b.contentEditable !== 'plaintext-only') b.contentEditable = 'true';
      b.dataset.name = p.name;
      b.addEventListener('input', () => {
        state(x).values[p.name] = b.textContent;
        box.querySelectorAll('.blank').forEach(o => { if (o !== b && o.dataset.name === p.name) o.textContent = b.textContent; });
      });
      b.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); b.blur(); } });
      return b;
    }));
  }
  async function copy(x) {
    const text = finalText(x);
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    const t = el('textarea', { style: 'position:fixed;opacity:0' }); t.value = text; document.body.append(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove(); return ok;
  }
  /* 按钮上的复制反馈；成功与失败都写在按钮自己身上 */
  async function copyFrom(btn, x) {
    const ok = x.p && await copy(x), old = btn.dataset.label || (btn.dataset.label = btn.textContent);
    btn.textContent = ok ? '已复制' : '没复制上，请手动选中'; btn.classList.toggle('done', !!ok);
    clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = old; btn.classList.remove('done'); }, 1600);
    return ok;
  }

  /* DOM 小工具：文本一律走 textContent，抓来的内容不会被当成 HTML */
  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k.startsWith('on') ? n.addEventListener(k.slice(2), v) : v !== false && v != null && n.setAttribute(k, v === true ? '' : v);
    n.append(...kids.flat().filter(k => k != null && k !== false)); return n;
  }
  function picture(x, eager) {
    const box = el('span', { class: 'pic loading' });
    const img = el('img', { alt: x.t, loading: eager ? 'eager' : 'lazy', decoding: 'async', width: x.w, height: x.h, referrerpolicy: 'no-referrer' });
    img.onload = () => box.classList.remove('loading', 'failed');
    img.onerror = () => { box.classList.remove('loading'); box.classList.add('failed'); };
    /* 失败的图：点一下重新加载，不触发打开详情 */
    box.addEventListener('click', e => { if (!box.classList.contains('failed')) return; e.stopPropagation(); box.classList.replace('failed', 'loading'); img.loading = 'eager'; img.src = ''; img.src = x.url; });
    img.src = x.url; box.append(img); return box;
  }
  window.G = { items, byId, query, count, favs: { has: id => favs.has(id), size: () => favs.size, toggle: toggleFav }, state, isBilingual, parts, finalText, renderPrompt, copy, copyFrom, el, picture };
})();
