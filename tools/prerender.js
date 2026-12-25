#!/usr/bin/env node
/* 속 화면 정적 소개 쪽 만들기 (2026-12-24)
 *
 * 왜: 통합사이트의 속 화면은 #/axc 같은 해시 주소라 검색으로 들어올 길이 없다.
 *     SPA 는 그대로 두고, 각 화면을 실제로 그려 그 글을 뽑아 /axc/index.html 같은 「제 주소」 쪽을 만든다.
 * 무엇을: 로컬에서 index.html 을 띄워 Playwright 로 각 해시 화면을 연 뒤, 화면에 보이는 제목·본문 글만 뽑는다.
 *     - 글·값은 SPA 가 그린 그대로다. 이 스크립트는 문구를 짓지 않는다(쪽 머리의 「이 화면 열기」 안내 한 줄만 예외).
 *     - 입력 칸·단추·그림·아이콘은 뺀다. 단추 가운데 갈 곳이 분명한 것만 고리로 바꾼다(아래 PAGES 의 links).
 *     - 서버(/api)가 채우는 칸은 뺀다. 로컬에는 /api 가 없어 「불러오지 못했습니다」류가 그려지는데,
 *       그런 글이 든 덩어리는 버리고, 그래도 남아 있으면 만들기를 멈춘다(BAD).
 *     - 자동 넘김(redirect)은 넣지 않는다 — 검색 로봇이 본문을 읽어야 한다. 사람은 「이 화면 열기」 단추로 간다.
 * 쓰는 법:
 *     node tools/prerender.js            쪽을 다시 만들고 sitemap.xml 을 맞춘다
 *     node tools/prerender.js --check    만들어 보기만 하고, 지금 파일과 다르면 종료 코드 1 (고치지 않음)
 *   Playwright 가 필요하다: `npm i -g playwright && npx playwright install chromium`
 *   (전역에 깔았으면 NODE_PATH=$(npm root -g) 를 앞에 붙인다.)
 * 화면 문구를 고쳤으면(index.html 의 axcDraw·renderCamp·askDraw·joinDraw·둘러보기) 이 스크립트를 다시 돌려 같이 커밋한다.
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'https://sakyowon.co.kr';
const CHECK = process.argv.includes('--check');

/* dir: 만들 폴더(=제 주소) · hash: SPA 주소 · root: 그 화면의 본문 상자
   drop: 뽑기 전에 버릴 것(입력 틀·서버 값 칸) · links: 단추 → 고리(선택자: 주소를 만드는 함수 글) */
const PAGES = [
  { dir: 'axc', hash: '#/axc', root: '#axBody', drop: ['#axForm'],
    links: { 'button[data-xt]': "b => '/#/axc?t=' + b.dataset.xt" } },
  { dir: 'map', hash: '#/map', root: '#vMap', drop: ['.mapbar', '#mapNone', '.ord'] },
  { dir: 'ask', hash: '#/ask', root: '#askBody', drop: ['.notice', '.pwait'] },
  { dir: 'join', hash: '#/join', root: '#joinBody', drop: ['.notice', '.pwait'], form: true },
];
/* 12-25: 쪽 머리의 단추 글과 개념 그림(점과 선 — 생성 그림, 사실을 보이는 그림이 아니다) */
const GO = { axc: '컨설팅 의뢰·견적 화면 열기', join: '회원가입 화면 열기', ask: '문의 화면 열기', map: '둘러보기 화면 열기' };
const ART = { axc: '흩어진 마을 지붕들이 선으로 이어진 그림', join: '한 줄기 선이 세 갈래로 나뉘어 서비스로 이어지는 그림' };
const BAD = /불러오지 못했|확인하는 중|불러오는 중|보내는 중|undefined|NaN|\[object /;

function loadPlaywright() {
  for (const p of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { return require(p); } catch (_) {} }
  console.error('Playwright 를 찾지 못했습니다. `npm i -g playwright && npx playwright install chromium` 뒤 NODE_PATH=$(npm root -g) 를 붙여 다시 돌리세요.');
  process.exit(2);
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
function serve() {   // 저장소 뿌리를 그대로 내주는 작은 서버. /api 는 없다(404) — 그래서 서버 값 칸은 비거나 실패 글이 된다
  return new Promise(res => {
    const s = http.createServer((q, a) => {
      let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || p.startsWith('/api/') || !fs.existsSync(f) || !fs.statSync(f).isFile()) { a.writeHead(404, { 'content-type': 'application/json' }); return a.end('{"ok":false}'); }
      a.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a);
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

/* ── 브라우저 안에서 도는 부분: 보이는 글만 간추린 HTML 로 ── */
function extract(cfg) {
  const root = document.querySelector(cfg.root); if (!root) return null;
  const BADRX = new RegExp(cfg.bad);
  const shown = e => { if (e.hidden) return false; const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden'; };
  const dropSel = cfg.drop.join(',');
  const links = Object.entries(cfg.links || {}).map(([sel, fn]) => [sel, (0, eval)('(' + fn + ')')]);
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const attr = s => esc(s).replace(/"/g, '&quot;');
  const href = h => {
    if (!h) return '';
    if (/^(https?:|tel:|mailto:)/.test(h)) return h;
    if (h === '#login') return '/#/login';
    if (h.startsWith('#/')) return '/' + h;                 // SPA 안 화면 → 통합사이트의 그 화면
    if (h.startsWith('#')) return '';
    return h.startsWith('/') ? h : '/' + h;                // 뿌리 기준 상대 주소
  };
  const plain = h => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const INL = { B: 'b', STRONG: 'b', SMALL: 'small' };                       // 글 안에 남기는 것
  const LEAF = { H2: 'h2', H3: 'h3', H4: 'h4', P: 'p', SUMMARY: 'h4' };      // 글만 담는 덩어리
  const BOX = { UL: 'ul', OL: 'ol', TABLE: 'table', THEAD: 'thead', TBODY: 'tbody', TR: 'tr' };   // 덩어리만 담는 것
  const CELL = { LI: 'li', TD: 'td', TH: 'th' };
  const SKIP = new Set(['SCRIPT', 'STYLE', 'svg', 'IMG', 'PICTURE', 'INPUT', 'SELECT', 'TEXTAREA', 'NAV', 'TEMPLATE', 'IFRAME', 'CANVAS', 'VIDEO']);
  if (!cfg.form) SKIP.add('FORM');
  const I = h => ({ b: false, h }), B = h => ({ b: true, h });
  const inl = xs => xs.map(x => x.h).join('').replace(/\s+/g, ' ');           // 덩어리 표시를 풀어 한 줄로
  const group = xs => {   // 이어진 글 조각은 문단 하나로, 덩어리는 그대로
    let out = '', run = '';
    const flush = () => { const t = run.replace(/\s+/g, ' ').trim(); if (t) out += `<p>${t}</p>`; run = ''; };
    xs.forEach(x => { if (x.b) { flush(); out += x.h; } else run += x.h; }); flush(); return out;
  };
  // 서버 값이 못 온 자리의 글은 그 덩어리째 버린다
  const ok = h => !BADRX.test(plain(h));
  function walk(n) {
    if (n.nodeType === 3) return [I(esc(n.nodeValue.replace(/\s+/g, ' ')))];
    if (n.nodeType !== 1) return [];
    const tag = n.tagName;
    if (SKIP.has(tag) || !shown(n) || (dropSel && n.matches(dropSel)) || n.getAttribute('aria-hidden') === 'true') return [];
    if (tag === 'BR') return [I('<br>')];
    if (tag === 'BUTTON') {
      const hit = links.find(([sel]) => n.matches(sel)); if (!hit) return [];
      return [I(`<a href="${attr(hit[1](n))}">${esc(n.textContent.replace(/\s+/g, ' ').trim())}</a> `)];
    }
    if (tag === 'LABEL') { const t = plain(inl(Array.from(n.childNodes).flatMap(walk))).replace(/\s*\*$/, ''); return t ? [B(`<li>${t}</li>`)] : []; }
    const kids = Array.from(n.childNodes).flatMap(walk);
    if (tag === 'A') { const h = href(n.getAttribute('href')), t = inl(kids).trim(); if (!t) return []; return [I(h ? `<a href="${attr(h)}"${/^https?:/.test(h) ? ' rel="noopener"' : ''}>${t}</a> ` : t)]; }
    if (INL[tag]) { const t = inl(kids).trim(); return t ? [I(` <${INL[tag]}>${t}</${INL[tag]}> `)] : []; }
    if (LEAF[tag]) { const t = inl(kids).trim(); return t && ok(t) ? [B(`<${LEAF[tag]}>${t}</${LEAF[tag]}>`)] : []; }
    if (BOX[tag]) { const t = kids.filter(x => x.b).map(x => x.h).join(''); if (!t) return [];
      if (tag === 'OL' && n.classList.contains('steps')) return [B(`<ul class="steps">${t}</ul>`)];   // 「1걸음 …」처럼 글에 번호가 이미 있는 차례
      return [B(`<${BOX[tag]}>${t}</${BOX[tag]}>`)]; }
    if (CELL[tag]) {
      const k = CELL[tag], t = (kids.some(x => x.b) ? kids.map(x => x.h).join('') : inl(kids)).trim();
      if (k === 'li' && (!t || !ok(t))) return [];
      const span = k === 'li' ? '' : ['rowspan', 'colspan', 'scope'].map(a => n.getAttribute(a) ? ` ${a}="${attr(n.getAttribute(a))}"` : '').join('');
      return [B(`<${k}${span}>${t}</${k}>`)];
    }
    const blocky = getComputedStyle(n).display.indexOf('inline') !== 0;
    if (tag === 'SPAN' && blocky) return [I(' '), ...kids, I(' ')];         // 나란히 놓인 딱지(flex 안의 span)는 띄어 쓴 한 줄로
    if (!blocky) return kids;                                               // 그 밖의 span 따위는 풀어 놓는다
    if (!kids.some(x => x.b)) { const t = inl(kids).trim(); if (!t || !ok(t)) return []; }
    let h = group(kids).replace(/(?:<li>(?:(?!<\/?(?:ul|ol|li)>)[\s\S])*<\/li>)+/g, (m, at, all) => /<(ul|ol)( class="steps")?>$/.test(all.slice(0, at)) ? m : `<ul>${m}</ul>`);   // 낱칸 이름(label)은 목록으로
    h = h.replace(/<p>((?:(?!<\/p>)[\s\S])*)<\/p>/g, (m, t) => ok(t) ? m : '');
    if (!h) return [];
    { const m = /^<ul><li>([^<]*)<\/li><\/ul>((?:<p>(?:(?!<\/p>)[\s\S])*<\/p>)*)$/.exec(h);                 // 입력 칸 하나(이름 + 도움말) → 목록 한 줄
      if (m) return [B(`<li>${m[1]}${m[2].replace(/<p>((?:(?!<\/p>)[\s\S])*)<\/p>/g, ' <small>$1</small>')}</li>`)]; }
    const card = n.classList.contains('card');
    return card ? [B(`<div class="card">${h}</div>`)] : [B(h)];
  }
  let html = group(walk(root)).replace(/\s+<\/(b|small|a|p|li|h2|h3|h4)>/g, '</$1>').replace(/<(p|li|h2|h3|h4|td|th)>\s+/g, '<$1>').replace(/ {2,}/g, ' ').replace(/ ([.,)·])(?=[^<]*<)/g, (m, c) => c === '·' ? m : c)
    .replace(/<\/b> \(/g, '</b>(');
  html = html.replace(/<div class="card">\s*<\/div>/g, '').replace(/<\/(p|ul|ol|h2|h3|h4|div|table)>/g, '</$1>\n').replace(/<div class="card">/g, '<div class="card">\n');
  const h2 = root.querySelector('h2'), lead = root.querySelector('.sech p, h2 + p');
  const foot = document.querySelector('body > footer') || document.querySelector('footer');
  let footHtml = '';
  if (foot) { const c = foot.cloneNode(true); c.querySelectorAll('.mgronly,.fs,button').forEach(x => x.remove());
    c.querySelectorAll('a').forEach(a => { const h = href(a.getAttribute('href')); if (h) a.setAttribute('href', h); else a.replaceWith(a.textContent); ['target', 'class', 'id', 'style'].forEach(k => a.removeAttribute(k)); if (/^https?:/.test(h)) a.setAttribute('rel', 'noopener'); });
    footHtml = c.innerHTML.replace(/\s+/g, ' ').replace(/\s*·\s*$/, '').trim(); }
  const brand = document.querySelector('header.top .brand');
  return { title: h2 ? h2.textContent.trim() : '', lead: lead ? lead.textContent.replace(/\s+/g, ' ').trim() : '', html, foot: footHtml,
    brand: brand ? { mark: (brand.querySelector('.mark') || {}).textContent || '', name: (brand.querySelector('h1') || {}).textContent || '', more: (brand.querySelector('h1 .hm') || {}).textContent || '', sub: (brand.querySelector('.sub') || {}).textContent || '' } : null };
}

/* ── 쪽 틀: 통합사이트 머리띠·바닥글과 같은 모양(색·글씨 값은 index.html :root 와 같다) ── */
const CSS = `:root{--bg:#f5f1e6;--card:var(--sk-card,#fff);--ink:var(--sk-ink,#1e2b1c);--ink2:#3d5238;--mute:#56684f;--g9:#0d3b2c;--g7:#2c5842;--g6:var(--sk-primary,#4a6741);--g1:var(--sk-primary-100,#dbe4d0);--g0:var(--sk-primary-50,#edf2e5);--line:rgba(60,80,50,.2);--r:14px;--tap:var(--sk-tap,44px);--font:var(--sk-font,'Pretendard Variable',Pretendard,-apple-system,sans-serif);--serif:Georgia,'Noto Serif KR',serif}
*{box-sizing:border-box}html{font-size:16px;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--font);font-size:1rem;line-height:1.7;word-break:keep-all;overflow-wrap:anywhere}
a{color:var(--g7)}a:focus-visible,.btn:focus-visible{outline:3px solid #b47d14;outline-offset:2px}
.wrap{max-width:1152px;margin:0 auto;padding:0 16px}
header.top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px 0;border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:inherit;min-height:var(--tap)}
.brand .mark{width:40px;height:40px;border-radius:50%;background:var(--g7);color:#faf6ec;font-family:var(--serif);font-weight:700;display:flex;align-items:center;justify-content:center;font-size:.72rem;flex-shrink:0}
.brand .nm{font-size:1.3rem;font-family:var(--serif);font-weight:700;color:var(--g9);line-height:1.3}.brand .sub{font-size:.875rem;color:var(--mute)}
.sp{flex:1}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:var(--tap);padding:0 18px;border:1px solid var(--line);background:#fff;border-radius:999px;color:var(--ink);text-decoration:none;font-size:1rem}
.btn.p{background:var(--g7);border-color:var(--g7);color:#fff;font-weight:600}
.btn.big{min-height:52px;padding:0 26px;font-size:1.0625rem}
main{padding:28px 0 8px}
h1{font-family:var(--serif);font-size:1.75rem;line-height:1.3;color:var(--g9);margin:0 0 8px}
.lead{margin:0 0 16px;color:var(--ink2);max-width:60ch}
.go{margin:0 0 20px}.art{display:block;width:100%;height:clamp(140px,24vw,260px);object-fit:cover;border-radius:var(--r);margin:0 0 24px;background:#0F1A14}.srcnote{color:var(--mut,#516156);font-size:.875rem;margin-top:14px}.body>.card:has(table){grid-column:1/-1}.body th{white-space:nowrap}
.open{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:0 0 24px;padding:16px 18px;background:var(--g0);border:1px solid var(--g1);border-radius:var(--r)}
.open p{margin:0;color:var(--ink2);flex:1 1 240px}
.body{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:14px}.body>:not(.card):not(.tw){grid-column:1/-1;max-width:68ch}.body>.tw{grid-column:1/-1}.body>h2,.body>h3{margin:18px 0 0}.body>p,.body>ul,.body>ol{margin-bottom:0}
.body h2{font-size:1.3rem;color:var(--g9);margin:28px 0 10px;line-height:1.4}
.body h3{font-size:1.125rem;color:var(--g9);margin:0 0 6px;line-height:1.4}.body h4{font-size:1rem;margin:14px 0 4px;color:var(--ink2)}
.body p{margin:0 0 10px}.body ul,.body ol{margin:0 0 10px;padding-left:1.3em}.body li{margin:3px 0}
.body ul.steps{list-style:none;padding:0}.body small{font-size:.875rem;color:var(--ink2)}
.body .card{background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:18px 20px;margin:0;display:flex;flex-direction:column}
.body .card>:last-child{margin-bottom:0}
.body a{display:inline-block;padding:10px 0;margin:-10px 0}
.body .card>p:last-child:has(>a:only-child){margin-top:auto;padding-top:6px}.body .card>p:last-child>a:only-child{display:inline-flex;align-items:center;min-height:var(--tap);margin:0;padding:0 18px;border:1px solid var(--g7);border-radius:999px;color:var(--g9);font-weight:600;text-decoration:none;background:#fff}.body .card>p:last-child>a:only-child:hover{background:var(--g0)}
.tw{overflow-x:auto}.body table{border-collapse:collapse;width:100%;font-size:.9375rem;margin:0 0 10px}.body th,.body td{border-bottom:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}.body thead th{background:var(--g0)}
.again{margin:28px 0 0}
footer{margin:36px 0 0;padding:18px 0 40px;border-top:1px solid var(--line);font-size:.9rem;color:var(--mute);line-height:1.8}
footer a{display:inline-flex;align-items:center;min-height:var(--tap)}
@media(max-width:560px){h1{font-size:1.5rem}.brand .sub{display:none}.open .btn{width:100%}header.top .btn{padding:0 14px}header.top .btn.wide{display:none}.brand .hm{display:none}}`;

function page(pg, d, today) {
  const url = `${ORIGIN}/${pg.dir}/`, open = '/' + pg.hash;
  const title = `${d.title} — 사교원 통합사이트`;
  const desc = d.lead || d.title;
  const a = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const txt = h => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const body = d.html.trim().replace(/^<h2>[\s\S]*?<\/h2>\s*/, '').replace(/^<p>[\s\S]*?<\/p>\s*/, m => txt(m) === d.lead ? '' : m)   // 제목·한 줄 설명은 쪽 머리에 이미 있다
    .replace(/<table>/g, '<div class="tw"><table>').replace(/<\/table>/g, '</table></div>');
  const ld = { '@context': 'https://schema.org', '@type': 'WebPage', '@id': url, url, name: d.title, description: desc, inLanguage: 'ko', isPartOf: { '@id': ORIGIN + '/#website' }, publisher: { '@id': ORIGIN + '/#org' },
    breadcrumb: { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '사교원 통합사이트', item: ORIGIN + '/' }, { '@type': 'ListItem', position: 2, name: d.title, item: url }] } };
  if (pg.dir === 'axc') {   // 12-25 컨설팅 상품을 화면의 상품 제목 그대로 Service 로 낸다
    const names = [...(d.html.split('컨설팅 상품</h3>')[1] || '').split('대표 컨설턴트</h3>')[0].matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map(m => m[1].trim());
    if (!names.length) throw new Error('axc 컨설팅 상품 제목을 찾지 못했습니다');
    ld.mainEntity = { '@type': 'Service', '@id': url + '#service', name: d.title, serviceType: 'AI 전환·팀러닝 컨설팅', url, description: desc, provider: { '@id': ORIGIN + '/#org' }, areaServed: { '@type': 'Country', name: '대한민국' },
      hasOfferCatalog: { '@type': 'OfferCatalog', name: '컨설팅 상품', itemListElement: names.map(n => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: n } })) } };
  }
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<!-- 이 파일은 tools/prerender.js 가 통합사이트의 ${pg.hash} 화면을 그려 만든다. 손으로 고치지 말고, index.html 을 고친 뒤 \`node tools/prerender.js\` 를 다시 돌린다. -->
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${a(title)}</title>
<meta name="description" content="${a(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${a(title)}">
<meta property="og:description" content="${a(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ORIGIN}/icon-512.png">
<meta property="og:locale" content="ko_KR">
<meta name="theme-color" content="#2c5842">
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
${CSS}
</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <a class="brand" href="/"><span class="mark" aria-hidden="true">${a(d.brand.mark)}</span><span><span class="nm">${a(d.brand.more ? d.brand.name.slice(0, -d.brand.more.length) : d.brand.name)}${d.brand.more ? `<span class="hm">${a(d.brand.more)}</span>` : ''}</span><br><span class="sub">${a(d.brand.sub)}</span></span></a>
    <span class="sp"></span>
    ${pg.dir === 'map' ? '' : '<a class="btn wide" href="/map/">둘러보기</a>'}
    <a class="btn" href="/#/login">로그인</a>
    ${pg.dir === 'join' ? '' : '<a class="btn p" href="/join/">회원가입</a>'}
  </header>
  <main>
    <h1>${a(d.title)}</h1>
    ${d.lead ? `<p class="lead">${a(d.lead)}</p>` : ''}
    <p class="go"><a class="btn p big" href="${open}">${a(GO[pg.dir] || '이 화면 열기')}</a></p>
    ${ART[pg.dir] ? `<img class="art" src="/assets/landing/concept_${pg.dir}.webp" width="1200" height="600" alt="${a(ART[pg.dir])}" loading="lazy">` : ''}
    <div class="body">
${body}
    </div>
    <p class="again"><a class="btn p big" href="${open}">이 화면 열기</a> <a class="btn big" href="/">통합사이트 첫 화면</a></p>
    <p class="srcnote">이 쪽은 통합사이트 「${a(d.title)}」 화면의 글을 옮긴 소개입니다. 신청·입력은 화면에서 합니다.</p>
  </main>
  <footer>
  ${d.foot}
  </footer>
</div>
</body>
</html>
`;
}

(async () => {
  const { chromium } = loadPlaywright();
  const srv = await serve(), base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch();
  const today = new Date().toISOString().slice(0, 10);
  let changed = [], fail = 0;
  try {
    for (const pg of PAGES) {
      const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } }), p = await ctx.newPage();
      await p.route('**/*', rt => rt.request().url().startsWith(base) ? rt.continue() : rt.abort());   // 바깥으로는 아무것도 보내지 않는다
      await p.goto(base + '/' + pg.hash, { waitUntil: 'load' });
      await p.waitForTimeout(1500);
      const d = await p.evaluate(extract, { ...pg, bad: BAD.source });
      await ctx.close();
      if (!d || !d.title || !d.brand) { console.error(`✗ ${pg.hash}: 화면을 뽑지 못했습니다(${pg.root})`); fail++; continue; }
      const out = page(pg, d, today), text = out.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ');
      const bad = BAD.exec(text);
      if (bad) { console.error(`✗ ${pg.hash}: 뽑은 글에 「${bad[0]}」 가 남아 있습니다 — PAGES 의 drop 을 고치세요`); fail++; continue; }
      const f = path.join(ROOT, pg.dir, 'index.html'), old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
      const n = text.replace(/\s+/g, '').length;
      if (old === out) { console.log(`= /${pg.dir}/  그대로 (글 ${n}자)`); continue; }
      changed.push(pg.dir);
      if (CHECK) { console.log(`≠ /${pg.dir}/  지금 파일과 다릅니다`); continue; }
      fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, out);
      console.log(`✓ /${pg.dir}/  ${old === null ? '새로 만듦' : '고쳐 씀'} (글 ${n}자)`);
    }
    if (!CHECK) {   // sitemap.xml: 없으면 넣고, 이번에 바뀐 쪽만 날짜를 올린다
      const sf = path.join(ROOT, 'sitemap.xml'); let sm = fs.readFileSync(sf, 'utf8'); const before = sm;
      for (const pg of PAGES) { const loc = `${ORIGIN}/${pg.dir}/`, line = `  <url><loc>${loc}</loc><lastmod>${today}</lastmod></url>\n`;
        if (!fs.existsSync(path.join(ROOT, pg.dir, 'index.html'))) continue;
        const rx = new RegExp('  <url><loc>' + loc.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&') + '</loc>.*</url>\\n');
        if (!rx.test(sm)) sm = sm.replace('</urlset>', line + '</urlset>'); else if (changed.includes(pg.dir)) sm = sm.replace(rx, line); }
      if (sm !== before) { fs.writeFileSync(sf, sm); console.log('✓ sitemap.xml 맞춤'); }
    }
  } finally { await br.close(); srv.close(); }
  if (fail) process.exit(1);
  if (CHECK && changed.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
