/* 사교원 AI 대화창(ai-dock) — 공통 위젯. 2026-10-13 통합사이트 개편 2단계.
   🔴 2026-11-18 이사장 지시(통합사이트 개편 5번): 화면 위 AI 상담 띠와 휴대폰 「💬 상담」 단추를 모든 화면에서 없앴다.
      대화창은 통합 첫 화면의 「내 페이지」 본문(skai.mode('inline', 자리))에만 뜬다. 다른 사이트 화면에서는 아무것도 그리지 않는다(mode=off).
      남는 것: 통합관리자용 「🛠️ 데카」 띠(별도 .bar)와 그 띠가 머리를 44px 내리는 보정, 모든 화면 하단 「문의하기·이용자 제안」 단추.
   <script src="https://sakyowon.co.kr/ai-dock.js" defer></script> 한 줄로 어느 사이트에서든 붙는다.
   백엔드는 https://sakyowon.co.kr/api/ai/dock/* (허브 통합 계정 쿠키 sk_session, 같은 도메인 CORS). */
(function () {
  'use strict';
  if (window.__skAiDock) return;
  window.__skAiDock = true;
  var API = 'https://sakyowon.co.kr';
  var H = 44;
  var state = { me: null, thread: null, open: false, tab: 'chat', busy: false, draftMd: '', files: [] };
  try { state.thread = sessionStorage.getItem('skai_thread') || null; } catch (e) {}

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(path, opts) {
    opts = opts || {};
    var o = { credentials: 'include', method: opts.method || 'GET', headers: {} };
    if (opts.form) { o.body = opts.form; }
    else if (opts.body) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(opts.body); }
    return fetch(API + path, o).then(function (r) {
      if (opts.blob) return r.ok ? r.blob() : r.json().then(function (j) { throw j; });
      return r.json().catch(function () { return { ok: false, status: r.status }; }).then(function (j) { j.status = r.status; return j; });
    }).catch(function (e) { return { ok: false, error: 'network', message: String(e && e.message || e) }; });
  }
  function pageText() {
    var t = '';
    try {
      var main = document.querySelector('main') || document.body;
      t = (main.innerText || '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    } catch (e) {}
    return t.slice(0, 3000);
  }
  function md(s) { // 아주 작은 마크다운 → HTML (제목·굵게·목록·표·줄바꿈)
    var lines = esc(s).split('\n'), out = [], inList = false, inTable = false;
    lines.forEach(function (l) {
      if (/^\|.*\|\s*$/.test(l)) {
        if (/^\|\s*:?-{2,}/.test(l)) return;
        var cells = l.replace(/^\||\|\s*$/g, '').split('|');
        if (!inTable) { out.push('<table>'); inTable = true; out.push('<tr>' + cells.map(function (c) { return '<th>' + c.trim() + '</th>'; }).join('') + '</tr>'); return; }
        out.push('<tr>' + cells.map(function (c) { return '<td>' + c.trim() + '</td>'; }).join('') + '</tr>'); return;
      } else if (inTable) { out.push('</table>'); inTable = false; }
      var m;
      if ((m = l.match(/^(#{1,4})\s+(.*)/))) { if (inList) { out.push('</ul>'); inList = false; } out.push('<h' + (m[1].length + 2) + '>' + m[2] + '</h' + (m[1].length + 2) + '>'); return; }
      if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (!inList) { out.push('<ul>'); inList = true; } out.push('<li>' + m[1] + '</li>'); return; }
      if (inList) { out.push('</ul>'); inList = false; }
      if (!l.trim()) { out.push('<div class="gap"></div>'); return; }
      out.push('<p>' + l + '</p>');
    });
    if (inList) out.push('</ul>'); if (inTable) out.push('</table>');
    return out.join('').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  }

  // ── 뼈대 ──
  var host = document.createElement('div');
  host.id = 'sk-ai-dock';
  host.setAttribute('data-nosnippet', '');
  var root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' +
    ':host{all:initial;position:fixed;top:0;left:0;right:0;z-index:2147483000;font-family:"Pretendard Variable",Pretendard,-apple-system,"Malgun Gothic",sans-serif;font-size:14px;color:#1c2621}' +
    '*{box-sizing:border-box}' +
    '.bar{height:' + H + 'px;display:flex;align-items:center;gap:8px;padding:0 10px;background:#0d3b2c;color:#faf6ec;box-shadow:0 1px 4px rgba(0,0,0,.25)}' +
    '.logo{font-weight:700;white-space:nowrap;font-size:13px;letter-spacing:.2px;cursor:pointer}.logo b{color:#f3c969}' +
    '.q{flex:1;min-width:80px;height:30px;border:1px solid rgba(255,255,255,.25);border-radius:15px;background:rgba(255,255,255,.12);color:#fff;padding:0 12px;font-size:14px;outline:none}' +
    '.q::placeholder{color:rgba(255,255,255,.7)}.q:focus{background:rgba(255,255,255,.2)}' +
    '.b{height:30px;border:1px solid rgba(255,255,255,.3);background:transparent;color:#fff;border-radius:15px;padding:0 10px;font-size:13px;cursor:pointer;white-space:nowrap}' +
    '.b:hover{background:rgba(255,255,255,.15)}.b.on{background:#f3c969;color:#0d3b2c;border-color:#f3c969;font-weight:600}' +
    '.who{font-size:12px;opacity:.85;white-space:nowrap}.who a{color:#f3c969;text-decoration:none}' +
    '.panel{display:none;background:#fff;border-bottom:1px solid #d9d2c0;box-shadow:0 8px 24px rgba(0,0,0,.18);max-height:70vh;overflow:auto}' +
    '.panel.open{display:block}.inner{max-width:980px;margin:0 auto;padding:12px 14px}' +
    '.tabs{display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap;align-items:center}.tab{border:1px solid #d9d2c0;background:#faf6ec;border-radius:16px;padding:4px 12px;cursor:pointer;font-size:13px}.tab.on{background:#2c5842;color:#fff;border-color:#2c5842}' +
    '.sp{flex:1}.note{font-size:12px;color:#6b7280}' +
    '.msgs{display:flex;flex-direction:column;gap:8px}.m{max-width:92%;padding:8px 12px;border-radius:12px;line-height:1.55;white-space:normal;word-break:break-word}' +
    '.m.user{align-self:flex-end;background:#edf2e5}.m.ai{align-self:flex-start;background:#f6f4ee;border:1px solid #e6e1d3}.m.file{align-self:flex-start;background:#fff7e0;border:1px dashed #e0c070;font-size:13px}.m.err{background:#fdecec;color:#8a2a2a}' +
    '.m p{margin:0 0 6px}.m h3,.m h4,.m h5{margin:8px 0 4px;font-size:14px}.m ul{margin:4px 0 6px 18px;padding:0}.m table{border-collapse:collapse;margin:6px 0;font-size:13px}.m th,.m td{border:1px solid #d9d2c0;padding:3px 7px}.m .gap{height:4px}' +
    '.row{display:flex;gap:8px;margin-top:10px;align-items:flex-start}.ta{flex:1;min-height:60px;border:1px solid #d9d2c0;border-radius:8px;padding:8px;font-size:14px;font-family:inherit}' +
    '.pb{border:none;background:#2c5842;color:#fff;border-radius:8px;padding:8px 14px;cursor:pointer;font-size:13px}.pb.ghost{background:#fff;color:#2c5842;border:1px solid #2c5842}.pb:disabled{opacity:.5;cursor:default}' +
    '.gg figure{margin:8px 0;border:1px solid #d6dbe6;border-radius:8px;overflow:hidden;background:#fff}.gg img{display:block;width:100%;min-height:40px;cursor:zoom-in}.gg figcaption{font-size:12px;padding:5px 9px;background:#f3f5fa;color:#334}' +
    '.files{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.chip{font-size:12px;background:#fff7e0;border:1px solid #e0c070;border-radius:12px;padding:2px 9px}' +
    '.draft{border:1px solid #d9d2c0;border-radius:8px;padding:10px 14px;background:#fffdf7;margin-top:8px;line-height:1.6}' +
    // 12-13: 「할 수 있는 일」 — 도구대장에서 그 사람 권한만큼 저절로 그린다(손으로 적는 목록 없음)
    '.tq{width:100%;height:32px;border:1px solid #d9d2c0;border-radius:8px;padding:0 10px;font-size:14px;font-family:inherit;margin-bottom:8px}' +
    '.tg{border:1px solid #eee;border-radius:8px;margin-bottom:6px;background:#fff}.tg>summary{cursor:pointer;padding:7px 10px;font-size:13px;font-weight:600;color:#2c5842;list-style:none}.tg>summary::-webkit-details-marker{display:none}.tg>summary:before{content:"▸ "}.tg[open]>summary:before{content:"▾ "}' +
    '.trow{display:flex;gap:6px;align-items:center;padding:3px 8px 3px 20px;border-top:1px solid #f4f1e8}' +
    '.tnm{flex:1;text-align:left;border:none;background:transparent;color:#1c2621;font-size:13px;font-family:inherit;cursor:pointer;padding:5px 4px;border-radius:6px;min-height:44px}.tnm:hover{background:#faf6ec}' +
    '.rk{font-size:11px;color:#8a6d1f;background:#fff7e0;border:1px solid #e8d9a8;border-radius:9px;padding:0 6px;margin-left:4px;white-space:nowrap}' +
    '.tbt{border:1px solid #d9d2c0;background:#fff;border-radius:8px;min-width:44px;min-height:44px;cursor:pointer;font-size:12px;font-family:inherit;color:#2c5842}.tbt:hover{background:#edf2e5}' +
    '.list{display:flex;flex-direction:column;gap:4px}.li{display:flex;gap:8px;align-items:center;padding:6px 8px;border:1px solid #eee;border-radius:8px;cursor:pointer;font-size:13px}.li:hover{background:#faf6ec}.li .t{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.card .ans{margin:6px 0;line-height:1.6}.card table{border-collapse:collapse;margin:6px 0;font-size:13px}.card th,.card td{border:1px solid #e6e1d3;padding:3px 7px;text-align:left;vertical-align:top}' +
    '.card{align-self:flex-start;max-width:92%;border:1px solid #c9b86b;background:#fffbe8;border-radius:12px;padding:10px 14px;line-height:1.55}.card.r-send,.card.r-perm,.card.r-delete{border-color:#c0392b;background:#fff3f0}.card h4{margin:0 0 6px;font-size:14px}.card .pv{font-size:13px;background:#fff;border:1px solid #e6e1d3;border-radius:8px;padding:6px 10px;margin:6px 0;white-space:pre-wrap}.card .btns{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}.card .opt{border:1px solid #2c5842;background:#fff;color:#2c5842;border-radius:16px;padding:4px 12px;cursor:pointer;font-size:13px}.card .opt:hover{background:#edf2e5}.card input[type=password]{border:1px solid #d9d2c0;border-radius:8px;padding:6px 8px;font-size:14px}.card .edl{display:block;font-size:12px;color:#6b6450;margin:6px 0 2px}.card .edt{box-sizing:border-box;width:100%;border:1px solid #d9d2c0;border-radius:8px;padding:6px 8px;font-size:14px;font-family:inherit;line-height:1.5}.card a{color:#2c5842}' +
    '@media(max-width:640px){.logo span{display:none}.who{display:none}.b.lbl{display:none}}' +
    // ── 11-04 화면 개편(개선안 13·M6): 모드 셋 — bar(위 띠) · inline(내 페이지 넓은 상담창) · fab(오른쪽 아래 「상담」 단추 + 아래 판)
    '.fabbtn,.scrim,.shead,.mic{display:none}' +
    ':host([data-mode=off]){display:none!important}' +   // 11-18: 내 페이지 본문 말고는 그리지 않는다
    '#bDeka,#tDeka{display:none!important}' +   // 11-18: 위 띠가 없어져 띠 안 「데카」 단추도 쓰지 않는다(데카는 맨 위 전용 띠로). 넓은 대화창에서 hidden 이 .b 규칙에 덮여 모든 회원에게 보이던 것도 함께 막는다
    ':host([data-mode=inline]),:host([data-mode=fab]){position:static;z-index:auto}' +
    ':host([data-mode=inline]) .logo,:host([data-mode=inline]) .who,:host([data-mode=inline]) #bTog,:host([data-mode=inline]) #bDoc,:host([data-mode=fab]) .logo,:host([data-mode=fab]) .who,:host([data-mode=fab]) #bTog,:host([data-mode=fab]) #bDoc{display:none}' +
    ':host([data-mode=inline]) .bar,:host([data-mode=fab]) .bar{height:auto;background:transparent;color:inherit;box-shadow:none;padding:0;flex-wrap:wrap;gap:8px}' +
    ':host([data-mode=inline]) .q,:host([data-mode=fab]) .q{height:52px;border:1.5px solid #4a6741;background:#fff;color:#1c2621;border-radius:12px;font-size:16px;padding:0 14px;order:3}' +
    ':host([data-mode=inline]) .q::placeholder,:host([data-mode=fab]) .q::placeholder{color:#8a8f84}:host([data-mode=inline]) .q:focus,:host([data-mode=fab]) .q:focus{background:#fff;outline:3px solid #b47d14;outline-offset:1px}' +
    ':host([data-mode=inline]) .b,:host([data-mode=fab]) .b{height:52px;min-width:52px;border:1px solid #d9d2c0;background:#fff;color:#2c5842;border-radius:12px;padding:0 14px;font-size:15px;display:inline-flex;align-items:center;gap:4px}' +
    ':host([data-mode=inline]) .b:hover,:host([data-mode=fab]) .b:hover{background:#edf2e5}' +
    ':host([data-mode=inline]) #bUp,:host([data-mode=fab]) #bUp{order:1}:host([data-mode=inline]) .mic,:host([data-mode=fab]) .mic{display:inline-flex;order:2;color:#6b7280}' +
    ':host([data-mode=inline]) #send,:host([data-mode=fab]) #send{order:4;background:#2c5842;color:#fff;border-color:#2c5842;font-weight:600;padding:0 22px}' +
    ':host([data-mode=inline]) .panel{box-shadow:none;border:1px solid #e6e1d3;border-radius:12px;margin-top:10px;max-height:360px}:host([data-mode=inline]) .inner{max-width:none;padding:10px 12px}' +
    ':host([data-mode=fab]) .q{flex:1 1 100%;order:0}:host([data-mode=fab]) #send{margin-left:auto}' +
    '.fabbtn{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:calc(var(--skai-bottom,16px) + env(safe-area-inset-bottom));z-index:150;height:56px;min-width:56px;padding:0 20px;border-radius:28px;border:none;background:#0d3b2c;color:#faf6ec;font-size:16px;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,.28);cursor:pointer;font-family:inherit;align-items:center;gap:6px}' +
    '.fabbtn:focus-visible,.shead button:focus-visible{outline:3px solid #b47d14;outline-offset:2px}' +
    ':host([data-mode=fab]) .fabbtn,:host([data-mode=inline][data-fabshow]) .fabbtn{display:inline-flex}:host([data-mode=fab][data-open]) .fabbtn{display:none}' +
    ':host([data-mode=fab]) .wrap{display:none}' +
    ':host([data-mode=fab][data-open]) .scrim{display:block;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:2147480999}' +
    ':host([data-mode=fab][data-open]) .wrap{display:flex;flex-direction:column;position:fixed;left:0;right:0;bottom:0;height:88dvh;max-height:88dvh;z-index:2147481000;background:#fff;border-radius:16px 16px 0 0;box-shadow:0 -6px 24px rgba(0,0,0,.25);padding:0 0 calc(12px + env(safe-area-inset-bottom))}' +
    ':host([data-mode=fab][data-open]) .shead{display:flex;align-items:center;gap:8px;padding:6px 10px 6px 16px;border-bottom:1px solid #e6e1d3}.shead h2{margin:0;font-size:17px;flex:1;color:#0d3b2c}.shead button{height:44px;min-width:44px;border:1px solid #d9d2c0;background:#fff;border-radius:22px;padding:0 14px;font-size:15px;cursor:pointer;font-family:inherit;color:#2c5842}' +
    ':host([data-mode=fab][data-open]) .panel{display:block;order:1;flex:1;max-height:none;box-shadow:none;border:none;overflow:auto}:host([data-mode=fab][data-open]) .bar{order:2;padding:10px 12px 0;border-top:1px solid #e6e1d3}' +
    ':host([data-mode=fab]) .tab{min-height:44px}' +
    '@media(max-width:760px){:host([data-mode=inline]) .q{flex:1 1 100%;order:0}:host([data-mode=inline]) #send{margin-left:auto}:host([data-mode=inline]) .panel{max-height:50dvh}}' +
    // 휴대폰 한 줄: [올리기][말하기·준비 중] … [보내기] — 390px 에서 꺾이지 않게 단추 안쪽 여백·글자를 줄인다
    '@media(max-width:760px){:host([data-mode=inline]) .b,:host([data-mode=fab]) .b{padding:0 11px;font-size:14px}:host([data-mode=inline]) #send,:host([data-mode=fab]) #send{padding:0 18px}:host([data-mode=inline]) .mic,:host([data-mode=fab]) .mic{font-size:12.5px;padding:0 9px}}' +
    '@media(prefers-reduced-motion:no-preference){:host([data-mode=fab][data-open]) .wrap{animation:up .22s ease-out}@keyframes up{from{transform:translateY(40px);opacity:.6}to{transform:none;opacity:1}}}' +
    '.b.dk,.tab.dk{background:#24453a;color:#fff;border-color:#24453a;font-weight:600}.tab.dk.on{background:#183229;color:#fff}' +
    '#vDeka .dkn{font-size:12.5px;color:#5b5f66;margin:2px 0 8px;line-height:1.5}#vDeka .dkn a{color:#24453a}' +
    '#vDeka iframe{display:block;width:100%;height:calc(70vh - 80px);min-height:420px;border:1px solid #d9d2c0;border-radius:10px;background:#fff}' +
    ':host([data-deka]) .panel{max-height:none}:host([data-mode=inline]) #vDeka iframe{height:620px}:host([data-mode=fab]) #vDeka iframe{height:calc(88dvh - 200px);min-height:300px}' +
    '</style>' +
    '<button class="fabbtn" id="fab" type="button" aria-haspopup="dialog" aria-controls="wrap">💬 상담</button>' +
    '<div class="scrim" id="scrim"></div>' +
    '<div class="wrap" id="wrap" aria-labelledby="shT">' +
    '<div class="shead"><h2 id="shT">상담창</h2><button type="button" id="shX">✕ 닫기</button></div>' +
    '<div class="bar">' +
    '<div class="logo" id="logo">🤖 <b>사교원 AI</b><span> 도우미</span></div>' +
    '<input class="q" id="q" placeholder="이 화면에 대해 물어보세요 — 파일·이미지를 올리고 문서도 만듭니다" autocomplete="off">' +
    '<button class="b" id="send" title="보내기">보내기</button>' +
    '<button class="b lbl" id="bUp" title="파일·이미지 올리기">📎 <span class="ul">올리기</span></button>' +
    '<button class="b lbl" id="bDoc" title="문서 작성">📝 문서</button>' +
    '<button class="b dk" id="bDeka" type="button" hidden title="데카(서버 작업대)에게 직접 지시 — 통합관리자 전용">🛠️ 데카</button>' +
    '<button class="b" id="bTog" title="열기/닫기">▾</button>' +
    '<span class="who" id="who"></span>' +
    '<input type="file" id="file" style="display:none" multiple>' +
    '<button class="b mic" id="bMic" type="button" aria-disabled="true" title="음성 입력은 준비 중입니다">🎤 말하기 · 준비 중</button>' +
    '</div>' +
    '<div class="panel" id="panel"><div class="inner">' +
    '<div class="tabs"><button class="tab dk" data-t="deka" id="tDeka" hidden>🛠️ 데카 · 서버</button><button class="tab on" data-t="chat">대화</button><button class="tab" data-t="tools">📋 할 수 있는 일</button><button class="tab" data-t="doc">문서 작성</button><button class="tab" data-t="list">내 대화</button><span class="sp"></span><span class="note" id="note"></span><button class="tab" id="bNew">새 대화</button></div>' +
    '<div id="vChat"><div class="files" id="files"></div><div class="msgs" id="msgs"></div></div>' +
    '<div id="vDoc" style="display:none"><div class="note">어떤 문서를 만들지 적어 주세요. 올린 파일과 지금까지의 대화를 근거로 마크다운 초안을 쓰고, 한글(hwpx)로 내려받을 수 있습니다. 서식은 사교원 문서 서식에 맞춥니다.</div>' +
    '<div class="row"><textarea class="ta" id="ask" placeholder="예: 올린 공고문을 바탕으로 사업 신청서 초안을 써 줘 (목적·내용·추진일정·예산 절 포함)"></textarea><button class="pb" id="bDraft">초안 쓰기</button></div>' +
    '<div id="draftBox"></div></div>' +
    '<div id="vTools" style="display:none"><div class="note" id="tnote"></div><input class="tq" id="tq" placeholder="찾기 — 예: 회의록, 출근, 공고" autocomplete="off"><div id="tlist"></div></div>' +
    '<div id="vList" style="display:none"><div class="list" id="list"></div></div>' +
    '<div id="vDeka" style="display:none"><div class="dkn">🛠️ <b>데카 — 서버 작업대(이사장님 계정 전용)</b>. 사이트 개선 지시를 여기서 내리세요. 다른 화면으로 옮겨도 하던 일은 끝까지 하고, 결과는 왼쪽 「지난 대화」에서 봅니다. 데스크탑 웹 방과 대화를 같이 씁니다. sudo 가 필요한 일(시스템 서비스 재시작·설치)은 데스크탑앱에서. <a href="https://deka.sakyowon.co.kr/" target="_blank" rel="noopener">새 창으로 크게 ↗</a></div><div id="dkHost"></div></div>' +
    '</div></div></div>';
  document.documentElement.appendChild(host);
  var $ = function (id) { return root.getElementById(id); };

  // 본문을 44px 내리고, 맨 위에 고정된 머리띠는 그만큼 밀어 준다
  function pushPage() {
    var b = document.body; if (!b || !stripOn) return;   // 11-18: 위 상담 띠가 없어졌다 — 통합관리자 데카 띠가 있을 때만 내린다
    var mt = parseFloat(getComputedStyle(b).marginTop) || 0;
    if (!b.getAttribute('data-skai-pushed')) { b.setAttribute('data-skai-mt0', b.style.marginTop || ''); b.style.marginTop = (mt + H) + 'px'; b.setAttribute('data-skai-pushed', '1'); }
    Array.prototype.forEach.call(document.querySelectorAll('header, nav, [role=banner], .topbar, .top-bar, .navbar, .site-header'), function (el) {
      try {
        var cs = getComputedStyle(el);
        if ((cs.position === 'fixed' || cs.position === 'sticky') && (parseFloat(cs.top) || 0) === 0 && !el.getAttribute('data-skai-top')) {
          el.setAttribute('data-skai-top0', el.style.top || ''); el.style.top = H + 'px'; el.setAttribute('data-skai-top', '1');
        }
      } catch (e) {}
    });
  }
  function unpushPage() {   // 11-04: 내 페이지 상담창·휴대폰 단추로 바뀌면 내린 것을 되돌린다
    var b = document.body; if (!b) return;
    if (b.getAttribute('data-skai-pushed')) { b.style.marginTop = b.getAttribute('data-skai-mt0') || ''; b.removeAttribute('data-skai-pushed'); b.removeAttribute('data-skai-mt0'); }
    Array.prototype.forEach.call(document.querySelectorAll('[data-skai-top][data-skai-top0]'), function (el) { el.style.top = el.getAttribute('data-skai-top0') || ''; el.removeAttribute('data-skai-top'); el.removeAttribute('data-skai-top0'); });   // 앱이 일부러 단 표식(data-skai-top 만 있는 것)은 그대로
  }
  // ── 모드 정하기(11-18): inline(통합 첫 화면 「내 페이지」 본문 — skai.mode('inline', 자리)) 아니면 off(아무것도 안 그림).
  //    옛 위 띠(bar)·휴대폰 단추(fab)는 쓰지 않는다. <html data-skai-mode="bar"> 로 고정하던 앱이 있어도 무시한다
  var MQ = window.matchMedia ? window.matchMedia('(max-width:760px)') : null;
  var want = window.__skaiMode || { m: 'auto', el: null };
  var PH = { bar: '이 화면에 대해 물어보세요 — 파일·이미지를 올리고 문서도 만듭니다', wide: '무엇을 도와드릴까요? 예: 결재함 보여 줘', small: '무엇이든 물어보세요' };
  function applyMode() {
    var m = (want.m === 'inline' && want.el) ? 'inline' : 'off';
    if (m === 'inline') { if (host.parentNode !== want.el) want.el.appendChild(host); }
    else if (host.parentNode !== document.documentElement) document.documentElement.appendChild(host);
    host.setAttribute('data-mode', m);
    if (m !== 'fab') setSheet(false, true);
    if (m !== 'inline') host.removeAttribute('data-fabshow');
    if (stripOn) pushPage(); else unpushPage();
    dekaStripSync();
    $('q').placeholder = m === 'bar' ? PH.bar : (m === 'inline' && !(MQ && MQ.matches) ? PH.wide : PH.small);
  }
  function setSheet(v, quiet) {   // 휴대폰 아래 판 열고 닫기(대화상자 — 포커스는 판 안에서만, 닫으면 「상담」 단추로)
    var on = !!v && host.getAttribute('data-mode') === 'fab';
    var was = host.hasAttribute('data-open');
    if (on) { host.setAttribute('data-open', ''); $('wrap').setAttribute('role', 'dialog'); $('wrap').setAttribute('aria-modal', 'true'); try { document.documentElement.style.overflow = 'hidden'; } catch (e) {} }
    else { host.removeAttribute('data-open'); $('wrap').removeAttribute('role'); $('wrap').removeAttribute('aria-modal'); if (was) try { document.documentElement.style.overflow = ''; } catch (e) {} }
    $('fab').setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on && !was) setTimeout(function () { try { $('q').focus(); } catch (e) {} }, 30);
    if (!on && was && !quiet) try { $('fab').focus(); } catch (e) {}
  }
  if (MQ) { try { MQ.addEventListener('change', applyMode); } catch (e) { try { MQ.addListener(applyMode); } catch (e2) {} } }
  applyMode();
  if (!document.body) document.addEventListener('DOMContentLoaded', pushPage);
  setTimeout(pushPage, 800);

  // ── 상태 ──
  function setWho() {
    var m = state.me || {};
    if (m.user) $('who').innerHTML = esc(m.user.name || m.user.email || m.user.username) + ' · ' + esc(m.user.tier_ko || m.user.role_ko || '') + ' · ' + (m.used || 0) + '/' + m.limit;
    else $('who').innerHTML = '<a href="' + API + '/#login">로그인</a>하면 파일 올리기·문서 작성 · 안내 ' + (m.used || 0) + '/' + (m.limit || 10);
  }
  function loadMe() { return api('/api/ai/dock/me').then(function (r) {
    var was = ((state.me || {}).user || {}).id || null;
    state.me = r.ok ? r : {};
    var now = ((state.me || {}).user || {}).id || null;
    if (was !== now) { TOOLS = null; if (state.tab === 'tools') toolsLoad(); }   // 떠나지 않고 로그인하는 화면이 있다(12-13 알파언니 🟠2)
    setWho(); dekaShow();
  }); }
  loadMe();
  // 11-08: 「누구인지」를 페이지 처음 열 때만 보면, 그 자리에서 로그인하는 화면(햇소자·그룹웨어·인사…)에선 로그인 뒤에도 손님으로 남는다.
  //   로그인·로그아웃·2단계 요청이 끝난 뒤, 주소(#) 바뀔 때, 창으로 돌아올 때 다시 확인한다(2초에 한 번까지).
  var meAt = 0, meTimer = null;
  function reMe(delay) { clearTimeout(meTimer); meTimer = setTimeout(function () { if (Date.now() - meAt < 2000) return; meAt = Date.now(); loadMe(); }, delay || 300); }
  try {
    var _f = window.fetch;
    if (_f && !window.__skaiFetchWrap) {
      window.__skaiFetchWrap = true;
      window.fetch = function (u, o) {
        var url = (typeof u === 'string') ? u : (u && u.url) || '';
        var p = _f.apply(this, arguments);
        if (/\/(login|logout|2fa)\b|\/auth\/(login|logout|2fa|verify)/.test(url)) p.then(function () { meAt = 0; reMe(400); }, function () {});
        return p;
      };
    }
  } catch (e) {}
  window.addEventListener('hashchange', function () { reMe(500); });
  window.addEventListener('focus', function () { reMe(300); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') reMe(300); });
  // ── 11-07 이사장 지시: 통합관리자에게만 모든 화면 위 띠에 「🛠️ 데카」(서버 작업대 deka.sakyowon.co.kr 를 끼워 보임).
  //    여기서는 단추만 보인다 — 실제 문지기는 데카 서버(허브 통합관리자 세션을 요청마다 확인). 다른 화면이 데카 창에 글을 넣는 길은 만들지 않는다.
  var DEKA = 'https://deka.sakyowon.co.kr/?embed=1';
  function isAdmin() { var m = state.me || {}; return !!(m.user && (m.role === 'admin' || m.user.role === 'admin') && ['2', '50'].includes(String(m.user.id))); }   // 데카 서버 DEKA_HUB_USERS 와 같은 기준
  // 11-08 이사장 지시: 데카는 언제나 화면 맨 위에서 연다. 위 띠(bar)가 있으면 그 띠의 단추, 없으면(내 페이지 상담창·휴대폰) 데카 전용 띠를 맨 위에 따로 붙인다.
  function inBar() { return host.getAttribute('data-mode') === 'bar'; }
  function dekaShow() {
    var on = isAdmin(), bar = inBar();
    $('bDeka').hidden = !(on && bar); $('tDeka').hidden = !(on && bar);
    if (!(on && bar)) { $('dkHost').innerHTML = ''; if (state.tab === 'deka') { tab('chat'); open(false); } }
    dekaStripSync();
  }
  var stripOn = false, strip = null, sroot = null;
  function dekaStripSync() {
    if (typeof DEKA === 'undefined' || !DEKA) return;
    var want = isAdmin() && !inBar();
    if (want && !strip) {
      strip = document.createElement('div'); strip.id = 'sk-deka-strip';
      sroot = strip.attachShadow({ mode: 'open' });
      sroot.innerHTML = '<style>' +
        ':host{all:initial}.bar{position:fixed;top:0;left:0;right:0;height:44px;z-index:2147482500;background:#14352b;color:#fff;display:flex;align-items:center;gap:10px;padding:0 12px;box-shadow:0 2px 8px rgba(0,0,0,.18);font:14px/1.3 Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif}' +
        '.bar b{color:#f2c94c;white-space:nowrap}.bar .t{opacity:.8;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}' +
        'button{font:inherit;cursor:pointer;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:#24453a;color:#fff;padding:6px 14px;font-weight:600;white-space:nowrap}button:focus-visible{outline:2px solid #f2c94c;outline-offset:2px}' +
        '.pan{display:none;position:fixed;top:44px;left:var(--dk-left,0px);right:0;z-index:2147482400;border-radius:0 0 0 12px;background:#fff;font:14px/1.4 Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.25);padding:8px 12px 12px;box-sizing:border-box;height:max(300px,calc(50vh - 44px))}.pan.on{display:flex;flex-direction:column}#sHost{flex:1;min-height:0;display:flex;flex-direction:column}' +
        '.pan .n{font-size:12.5px;color:#5b5f66;margin:2px 0 8px;line-height:1.5}.pan .n a{color:#24453a}' +
        'iframe{display:block;width:100%;flex:1;min-height:0;height:auto;border:1px solid #d9d2c0;border-radius:10px;background:#15130f}' +   // 11-26 이사장 지시: 화면 절반까지만
        '@media(max-width:760px){.bar .t{display:none}.pan{padding:6px 6px 8px;left:0;border-radius:0;height:auto}iframe{flex:none;height:calc(100dvh - 128px)}}' +
        '</style>' +
        '<div class="bar" role="region" aria-label="데카 서버 작업대"><b>🛠️ 데카</b><span class="t">서버 작업대 — 사이트 개선 지시(이사장님 계정 전용)</span><button type="button" id="sOpen" aria-expanded="false" aria-controls="sPan">데카 창 열기 ▾</button></div>' +
        '<div class="pan" id="sPan"><div class="n">다른 화면으로 옮겨도 하던 일은 끝까지 하고, 결과는 왼쪽 「지난 대화」에서 봅니다. 데스크탑 웹 방과 대화를 같이 씁니다. sudo 가 필요한 일은 데스크탑앱에서. <a href="https://deka.sakyowon.co.kr/" target="_blank" rel="noopener">새 창으로 크게 ↗</a></div><div id="sHost"></div></div>';
      document.documentElement.appendChild(strip);
      sroot.getElementById('sOpen').addEventListener('click', function () {
        var pan = sroot.getElementById('sPan'), on = !pan.classList.contains('on');
        if (on) dekaLeft();
        pan.classList.toggle('on', on); this.textContent = on ? '데카 창 닫기 ▴' : '데카 창 열기 ▾'; this.setAttribute('aria-expanded', on ? 'true' : 'false');
        if (on && !sroot.getElementById('sHost').firstChild) { var f = document.createElement('iframe'); f.src = DEKA; f.title = '데카 — 서버 작업대'; f.setAttribute('allow', 'clipboard-write'); sroot.getElementById('sHost').appendChild(f); }
      });
      sroot.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var pan = sroot.getElementById('sPan'); if (pan.classList.contains('on')) sroot.getElementById('sOpen').click(); } });
      // 11-26 이사장 지시: 데카 창 밖(사이드바·본문)을 누르면 접는다. 창 안(띠·안내·데카 화면)은 그대로 — 데카 화면은 다른 문서(iframe)라 여기 클릭이 오지 않는다
      document.addEventListener('pointerdown', function (e) {
        var pan = sroot.getElementById('sPan'); if (!pan || !pan.classList.contains('on')) return;
        var p = e.composedPath ? e.composedPath() : []; if (p.indexOf(strip) !== -1) return;
        sroot.getElementById('sOpen').click();
      }, true);
      window.addEventListener('resize', function () { var pan = sroot.getElementById('sPan'); if (pan && pan.classList.contains('on')) dekaLeft(); });
    }
    if (strip) strip.style.display = want ? '' : 'none';
    if (want !== stripOn) { stripOn = want; unpushPage(); if (stripOn) pushPage(); }
    if (!want && strip) { var pan = sroot.getElementById('sPan'); if (pan.classList.contains('on')) sroot.getElementById('sOpen').click(); sroot.getElementById('sHost').innerHTML = ''; }
  }
  // 11-26 이사장 지시: 데카 창은 사이드바를 가리지 않는다 — 화면 왼쪽의 사이드바(사이트마다 이름이 달라 모양으로 찾는다) 오른쪽 끝부터 연다. 못 찾으면 왼쪽 끝부터
  function dekaLeft() {
    var W = window.innerWidth || 0, best = 0;
    if (W > 760) Array.prototype.forEach.call(document.querySelectorAll('#sidebar, .sidebar, aside, .side, #sideWrap, #sidebarNav, nav[class*=side]'), function (el) {
      try {
        if (el === strip || el === host) return;
        var r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || r.width < 120 || r.width > 420 || r.height < 20) return;
        if (r.left > W * 0.35 || r.right > W * 0.5 || r.bottom < 60 || r.top > window.innerHeight * 0.6) return;
        if (r.right > best) best = r.right;
      } catch (e) {}
    });
    if (sroot) sroot.getElementById('sPan').style.setProperty('--dk-left', (best ? Math.round(best + 12) : 0) + 'px');
  }
  function dekaFrame() {
    if (!isAdmin() || $('dkHost').firstChild) return;
    var f = document.createElement('iframe'); f.src = DEKA; f.title = '데카 — 서버 작업대'; f.setAttribute('allow', 'clipboard-write');
    $('dkHost').appendChild(f);
  }
  $('bDeka').addEventListener('click', function () { if (state.open && state.tab === 'deka') { open(false); return; } tab('deka'); });

  function open(v) { state.open = v; $('panel').classList.toggle('open', v); $('bTog').textContent = v ? '▴' : '▾'; if (host.getAttribute('data-mode') === 'fab') setSheet(v); }
  function tab(t) {
    state.tab = t;
    Array.prototype.forEach.call(root.querySelectorAll('.tab[data-t]'), function (b) { b.classList.toggle('on', b.getAttribute('data-t') === t); });
    $('vChat').style.display = t === 'chat' ? '' : 'none'; $('vDoc').style.display = t === 'doc' ? '' : 'none'; $('vList').style.display = t === 'list' ? '' : 'none';
    $('vTools').style.display = t === 'tools' ? '' : 'none';
    $('vDeka').style.display = t === 'deka' ? '' : 'none'; if (t === 'deka') { host.setAttribute('data-deka', ''); dekaFrame(); } else host.removeAttribute('data-deka');
    if (t === 'list') loadList();
    if (t === 'tools') toolsLoad();
    open(true);
  }
  function addMsg(cls, html) { var d = document.createElement('div'); d.className = 'm ' + cls; d.innerHTML = html; $('msgs').appendChild(d); $('panel').scrollTop = $('panel').scrollHeight; return d; }
  function setThread(id) { state.thread = id; try { if (id) sessionStorage.setItem('skai_thread', id); else sessionStorage.removeItem('skai_thread'); } catch (e) {} }
  function renderFiles() { $('files').innerHTML = state.files.map(function (f) { return '<span class="chip">📎 ' + esc(f.name) + ' (' + f.chars + '자)</span>'; }).join(''); }

  // ── 상담 실행기(AX 개편 1단계): 지시 한 줄 → 도구 판별 → 읽기는 즉시, 그 밖은 확인 카드 ──
  // 11-01 개선안 2: 딕셔너리 결과도 보이게 — 답(answer·markdown·text)은 글로, 나머지 값은 「이름 | 값」 표로, 안의 목록은 표로
  var HIDE = { ok: 1, status: 1, error: 1, route: 1, backend: 1, request_id: 1, reload: 1, user_id: 1, jwt: 1, token: 1, access_token: 1, secret: 1, password: 1 };
  var LBL = {};   // 11-01 알파언니 🟠4: 서버가 준 칸 이름 한국어(labels) — 표 머리에 영문 키 대신
  function lbl(k) { return LBL[k] || k; }
  function dictOf(data) {
    if (!data || Array.isArray(data) || typeof data !== 'object') return '';
    var out = '';
    var ans = ['answer', 'markdown', 'text', 'summary', 'message'].map(function (k) { return data[k]; }).filter(function (v) { return typeof v === 'string' && v.trim(); })[0];
    if (ans) out += '<div class="ans">' + md(ans) + '</div>';
    var rows = [];
    Object.keys(data).forEach(function (k) {
      var v = data[k];
      if (HIDE[k] || ['answer', 'markdown', 'text', 'summary', 'message', 'items'].indexOf(k) >= 0 || v == null || v === '') return;
      if (Array.isArray(v)) { if (v.length && typeof v[0] === 'object') out += tableOf(v); else if (v.length) rows.push([lbl(k), v.slice(0, 20).join(', ')]); return; }
      if (typeof v === 'object') { rows.push([lbl(k), Object.keys(v).filter(function (x) { return !HIDE[x]; }).slice(0, 6).map(function (x) { var y = v[x]; return lbl(x) + ': ' + (y != null && typeof y === 'object' ? '…' : y); }).join(' · ')]); return; }
      rows.push([lbl(k), typeof v === 'boolean' ? (v ? '예' : '아니오') : String(v)]);
    });
    if (rows.length) out += '<table>' + rows.slice(0, 16).map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>';
    return out;
  }
  function tableOf(data) {
    var rows = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : null);
    if (!rows && data && typeof data === 'object') return dictOf(data);
    if (!rows || !rows.length || typeof rows[0] !== 'object') return (data && !Array.isArray(data) && typeof data === 'object') ? dictOf(data) : '';
    var keys = Object.keys(rows[0]).filter(function (k) { return !HIDE[k]; }).slice(0, 8);
    return '<table><tr>' + keys.map(function (k) { return '<th>' + esc(lbl(k)) + '</th>'; }).join('') + '</tr>' +
      rows.slice(0, 30).map(function (r) { return '<tr>' + keys.map(function (k) { var v = r[k]; return '<td>' + esc(v != null && typeof v === 'object' ? JSON.stringify(v) : v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>' +
      (rows.length > 30 ? '<div class="note">' + rows.length + '건 중 30건만 표시</div>' : '');
  }
  function card(cls, html) { var d = document.createElement('div'); d.className = 'card ' + cls; d.innerHTML = html; $('msgs').appendChild(d); $('panel').scrollTop = $('panel').scrollHeight; return d; }
  // 11-01 알파언니 🟠7: 「/#…」 은 첫 화면 주소 — 하위 앱(gw·work·hr·talk…)에 붙은 상담창에서는 sakyowon.co.kr 로
  function hubUrl(u) {
    u = String(u || '');
    if (!/^(https?:\/\/|\/(?!\/)|#)/.test(u)) return '';   // javascript: · //남의도메인 은 단추에 싣지 않는다(12-13 알파언니 🟡3)
    return (u.charAt(0) === '/' && /\.sakyowon\.co\.kr$/.test(location.hostname) && location.hostname !== 'www.sakyowon.co.kr') ? API + u : u;
  }
  function screenLink(r) { var u = hubUrl(r.screen); return u ? ' <a href="' + esc(u) + '" target="_blank">화면으로 열기 ↗</a>' : ''; }
  function showResult(r) {
    if (r.open) {   // 화면 열기 도구(AX 🟠12): 링크를 보여 주고 바로 연다
      var to = hubUrl(r.open);
      if (!to) { card('r-read', '<h4>➡️ ' + esc(r.text || '') + '</h4><div class="note">열 수 없는 주소입니다.</div>'); return; }
      card('r-read', '<h4>➡️ ' + esc(r.text || '') + '</h4><div class="btns"><a class="opt" href="' + esc(to) + '">지금 열기</a></div>');
      setTimeout(function () { try { location.href = to; } catch (e) {} }, 700);
      return;
    }
    LBL = r.labels || {};
    var c = card('r-read', '<h4>' + (r.ok === false ? '⚠️ ' : '✅ ') + esc(r.name || '') + '</h4><div>' + esc(r.text || '') + screenLink(r) + '</div>' + tableOf(r.data) +
      (r.undo ? '<div class="btns"><button class="opt" data-undo="' + r.log_id + '">' + (r.tool === 'routine.create' ? '이 루틴 지우기' : '되돌리기') + '</button></div>' : ''));
    var b = c.querySelector('[data-undo]');
    if (b) b.addEventListener('click', function () { b.disabled = true; api('/api/ai/exec/undo/' + b.getAttribute('data-undo'), { method: 'POST' }).then(function (u) { addMsg(u.ok ? 'ai' : 'err', esc(u.text || '')); }); });
  }
  function runPlan(r, c) {
    var btns = c.querySelector('.btns'); btns.innerHTML = '<span class="note">실행 중…</span>';
    var edits = {};   // 11-04 개선안 6·17: 카드 안에서 고친 제목·본문
    Array.prototype.forEach.call(c.querySelectorAll('[data-edit]'), function (e) { edits[e.getAttribute('data-edit')] = e.value; });
    api('/api/ai/exec/run', { method: 'POST', body: { plan_id: r.plan_id, edits: edits } }).then(function (x) {
      if (x.error === 'fix_card') {   // 11-04 알파언니 🟠3·4: 빈 칸·남은 빈칸 — 실행하지 않았다, 카드를 그대로 두고 고치게
        addMsg('err', esc(x.text || '카드를 확인해 주세요.'));
        r.edit = (r.edit || []).map(function (f) { return Object.assign({}, f, { value: edits[f.name] != null ? edits[f.name] : f.value }); });
        showConfirm(r, c); return;
      }
      if (x.error === 'reauth_required') { btns.innerHTML = '<span class="note">비밀번호를 다시 확인해 주세요.</span>'; showConfirm(Object.assign({}, r, { need_reauth: true }), c); return; }
      if (!x.name && !x.kind) { c.remove(); addMsg('err', esc(x.text || '실행하지 못했습니다. 다시 말씀해 주세요.')); return; }   // 🟠4: 카드 만료·이미 실행 등은 문장으로
      c.remove(); showResult(x);
      if (x.reload) setTimeout(function () { try { location.reload(); } catch (e) {} }, 900);   // 대시보드·사이드바를 바꾼 뒤 새 설정으로
    });
  }
  function showConfirm(r, old) {
    var ed = (r.edit || []).filter(function (f) { return f && f.name; });
    var body = ed.length ? '<div class="pv">' + esc(r.fixed || '') + '</div>' + ed.map(function (f) {
        var id = 'ed_' + esc(r.plan_id) + '_' + esc(f.name);
        return '<label class="edl" for="' + id + '">' + esc(f.label || f.name) + '</label>' + (f.multi
          ? '<textarea class="edt" id="' + id + '" data-edit="' + esc(f.name) + '" rows="6">' + esc(f.value || '') + '</textarea>'
          : '<input class="edt" id="' + id + '" data-edit="' + esc(f.name) + '" value="' + esc(f.value || '') + '">');
      }).join('') + (r.drafted ? '<div class="note">✍️ 본문은 AI 초안입니다. 읽어 보고 고친 뒤 보내세요.</div>' : '')
      : '<div class="pv">' + esc(r.preview) + '</div>';
    var html = '<h4>' + esc(r.risk_ko) + ' · ' + esc(r.name) + '</h4>' + body + (r.note ? '<div class="note"' + (r.irreversible ? ' style="color:#a8321f;font-weight:600"' : '') + '>' + esc(r.note) + '</div>' : '') +
      (r.need_reauth ? '<div style="margin-top:6px"><span class="note">본인 확인(비밀번호) — 이 칸은 대화 기록에 남지 않습니다</span><br><input type="password" id="pw_' + esc(r.plan_id) + '" autocomplete="current-password"></div>' : '') +
      '<div class="btns"><button class="pb" data-run="1">' + (r.risk === 'send' ? '보내기' : '실행') + '</button><button class="pb ghost" data-cancel="1">취소</button>' + screenLink(r) + '</div>';
    var c = old || card('r-' + r.risk, '');
    c.className = 'card r-' + r.risk; c.innerHTML = html;
    c.querySelector('[data-cancel]').addEventListener('click', function () { c.remove(); addMsg('ai', '취소했습니다.'); });
    c.querySelector('[data-run]').addEventListener('click', function () {
      if (r.need_reauth) {
        var pw = c.querySelector('input[type=password]'); var v = pw ? pw.value : '';
        if (!v) { pw.focus(); return; }
        api('/api/ai/exec/reauth', { method: 'POST', body: { password: v } }).then(function (a) { if (!a.ok) { addMsg('err', '비밀번호가 맞지 않습니다.'); return; } r.need_reauth = false; runPlan(r, c); });
        return;
      }
      runPlan(r, c);
    });
  }
  function plan(q, wait, toolHint, given) {
    var pb = { thread_id: state.thread, message: q, tool: toolHint || null }; if (given) pb.fields = given;
    return api('/api/ai/exec/plan', { method: 'POST', body: pb }).then(function (r) {
      if (r.thread_id) setThread(r.thread_id);   // 11-04 개선안 18: 실행 지시도 「내 대화」에 남는다
      if (r.error === 'ax_locked' && !state.lockNoted && state.me && state.me.user) {     // 개선안 27: 개편 잠금 중 로그인 회원에게 한 번 알리고 보통 대화로(비회원 안내 대화는 그대로)
        state.lockNoted = true;
        addMsg('ai', '🔒 ' + esc(r.message || '사이트 개편 작업 중이라 지시 실행(출근 찍기·파일·발송 등)은 잠시 쉬고 있습니다.') + ' 지금은 보통 질문으로 답합니다.');
      }
      if (!r.ok || r.kind === 'none') return false;           // 도구 아님 → 보통 질문으로
      wait.remove(); state.pending = null;
      if (r.kind === 'result') { showResult(r); return true; }
      if (r.kind === 'confirm') { showConfirm(r); return true; }
      if (r.kind === 'choose') {   // 11-04 개선안 15·17: 빠진 것을 단추로 고른다
        var cc = card('r-read', '<div>' + esc(r.text) + '</div><div class="btns">' + (r.options || []).map(function (o, i) { return '<button class="opt" data-i="' + i + '">' + esc(o.label) + '</button>'; }).join('') + '<button class="opt" data-x="1">취소</button></div>');
        Array.prototype.forEach.call(cc.querySelectorAll('[data-i]'), function (b) { b.addEventListener('click', function () {
          var o = r.options[+b.getAttribute('data-i')]; cc.remove(); addMsg('user', esc(o.label));
          var g = Object.assign({}, r.fields || {}); g[r.field] = o.value;
          var w = addMsg('ai', '확인 중…'); plan(q, w, r.tool, g).then(function (ok) { if (!ok) { w.className = 'm err'; w.textContent = '이어서 처리하지 못했습니다. 다시 말씀해 주세요.'; } });
        }); });
        cc.querySelector('[data-x]').addEventListener('click', function () { cc.remove(); addMsg('ai', '취소했습니다.'); });
        return true;
      }
      if (r.kind === 'geo') {   // 11-04 개선안 7: 휴대폰이면 위치를 붙이고, PC 면 근태 화면으로
        var phone = window.matchMedia && window.matchMedia('(pointer: coarse)').matches && navigator.geolocation;
        var pcCard = function (why) { card('r-read', '<div>📍 ' + esc(why) + '</div><div class="btns"><a class="opt" href="' + esc(r.screen || 'https://work.sakyowon.co.kr/') + '" target="_blank">근태 화면 열기 ↗</a></div>'); };
        if (!phone) { pcCard('PC에서는 위치를 알 수 없어 상담창으로 찍을 수 없습니다. 휴대폰 상담창이나 근태 화면에서 찍어 주세요.'); return true; }
        var gw = addMsg('ai', '📍 휴대폰 위치를 확인하고 있습니다… (위치 허용을 눌러 주세요)');
        navigator.geolocation.getCurrentPosition(function (pos) {
          var g = Object.assign({}, r.fields || {}, { lat: pos.coords.latitude, lon: pos.coords.longitude, acc: Math.round(pos.coords.accuracy || 0) });
          plan(q, gw, r.tool, g).then(function (ok) { if (!ok) { gw.className = 'm err'; gw.textContent = '처리하지 못했습니다. 근태 화면에서 찍어 주세요.'; } });
        }, function () { gw.remove(); pcCard('위치를 받지 못했습니다(위치 허용이 꺼져 있거나 신호가 약합니다). 근태 화면에서 찍어 주세요.'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
        return true;
      }
      if (r.kind === 'need') { state.pending = { tool: r.tool, prev: q }; addMsg('ai', esc(r.text)); return true; }
      if (r.kind === 'locked') {
        var lc = card('r-read', '<div>🔒 ' + esc(r.text) + '</div><div class="btns"><a class="opt" href="' + API + '/#/map">둘러보기에서 보기</a>' + (r.can_request ? '<button class="opt" data-req="1">권한 요청 보내기</button>' : '') + '</div>');
        var rb = lc.querySelector('[data-req]');
        if (rb) rb.addEventListener('click', function () { rb.disabled = true; var w = addMsg('ai', '요청 중…'); plan((r.need || '').replace(/^perm:/, '').split('|')[0] + ' 권한 요청', w, 'perm.request').then(function (ok) { if (!ok) { w.className = 'm err'; w.textContent = '요청을 보내지 못했습니다.'; } }); });
        return true;
      }
      if (r.kind === 'ask') {
        var c = card('r-read', '<div>' + esc(r.text) + '</div><div class="btns">' + r.options.map(function (o) { return '<button class="opt" data-t="' + esc(o.id) + '">' + esc(o.name) + '</button>'; }).join('') + '<button class="opt" data-t="">그냥 질문이에요</button></div>');
        Array.prototype.forEach.call(c.querySelectorAll('[data-t]'), function (b) { b.addEventListener('click', function () {
          c.remove(); var t = b.getAttribute('data-t'); if (!t) { ask(q); return; }
          var w = addMsg('ai', '확인 중…'); plan(q, w, t).then(function (ok) { if (!ok) { w.remove(); ask(q); } });
        }); });
        return true;
      }
      addMsg(r.kind === 'refused' ? 'err' : 'ai', esc(r.text || '')); return true;
    });
  }
  function ask(q) {
    var wait = addMsg('ai', '생각 중…'); state.busy = true; $('send').disabled = true;
    api('/api/ai/dock/chat', { method: 'POST', body: { thread_id: state.thread, message: q, page: { url: location.href, title: document.title, text: pageText() } } })
      .then(function (r) {
        state.busy = false; $('send').disabled = false;
        if (r.thread_id) setThread(r.thread_id);
        if (r.ok) { wait.innerHTML = md(r.answer); if (state.me) { state.me.used = r.used; state.me.limit = r.limit; setWho(); } }
        else { wait.className = 'm err'; wait.textContent = r.answer || r.message || (r.status === 429 ? '오늘 한도에 닿았습니다.' : '답을 받지 못했습니다. 잠시 뒤 다시 시도해 주세요.'); }
      });
  }
  function send() {
    var q = $('q').value.trim(); if (!q || state.busy) return;
    $('q').value = ''; open(true); tab('chat');
    addMsg('user', esc(q));
    if (/^\s*근거\s*확보(?![^"「“『]*?(뭐|무엇|방법|어떻게|알려|이란|란\b|\?))/.test(q)) { geungeo(q); return; }   // 「근거확보가 뭐야?」 같은 질문은 AI 로(서버 명령꼴과 같은 기준)   // 26-11-21 이사장 지시: 「근거확보해」 — 올린 원본에서 근거 쪽 그림
    var hint = null, full = q;
    if (state.pending) { hint = state.pending.tool; full = state.pending.prev + ' ' + q; }
    var wait = addMsg('ai', '확인 중…'); state.busy = true; $('send').disabled = true;
    plan(full, wait, hint).then(function (handled) {
      state.busy = false; $('send').disabled = false;
      if (!handled) { wait.remove(); ask(q); }
    });
  }
  // 26-11-21 「근거확보해」: 이 대화에 올린 원본 파일에서 방금 답의 근거 쪽을 찾아 자료 이름·쪽수 띠를 단 그림으로 받는다(AI 횟수 안 씀)
  function geungeo(q) {
    if (!state.me || !state.me.user) { addMsg('err', '근거 그림은 로그인한 뒤, 이 대화에 올린 원본 파일에서 뜰 수 있습니다. <a href="' + API + '/#login">로그인</a>'); return; }
    var wait = addMsg('ai', '올린 원본에서 근거 쪽을 찾는 중…'); state.busy = true; $('send').disabled = true;
    api('/api/ai/dock/geungeo', { method: 'POST', body: { thread_id: state.thread, message: q } }).then(function (r) {
      state.busy = false; $('send').disabled = false;
      if (!r.ok) { wait.className = 'm err'; wait.textContent = r.answer || '근거 그림을 만들지 못했습니다.'; return; }
      wait.innerHTML = md(r.answer) + '<div class="gg">' + r.images.map(function (x, i) {
        return '<figure><img data-i="' + i + '" alt="' + esc(x.label) + '"><figcaption>' + esc(x.label) + ' · <a href="#" data-dl="' + i + '">내려받기</a></figcaption></figure>';
      }).join('') + (r.zip ? '<a href="#" data-zip="1" class="pb ghost">모두 내려받기(zip)</a>' : '') + '</div>';
      var got = {};
      function blob(url) { return got[url] || (got[url] = api(url, { blob: true }).then(function (b) { return URL.createObjectURL(b); })); }
      function save(url, name) { blob(url).then(function (u) { var a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }, function () { alert('내려받지 못했습니다(1시간이 지났거나 로그인이 끊겼습니다).'); }); }
      r.images.forEach(function (x, i) {
        var img = wait.querySelector('img[data-i="' + i + '"]');
        blob(x.url).then(function (u) { img.src = u; img.onclick = function () { window.open(u, '_blank'); }; }, function () { img.alt = '그림을 불러오지 못했습니다'; });
        wait.querySelector('a[data-dl="' + i + '"]').addEventListener('click', function (e) { e.preventDefault(); save(x.url, x.name); });
      });
      var z = wait.querySelector('a[data-zip]'); if (z) z.addEventListener('click', function (e) { e.preventDefault(); save(r.zip, '근거그림_묶음.zip'); });
      $('panel').scrollTop = $('panel').scrollHeight;
    });
  }
  function sendOld() {
    var q = $('q').value.trim(); if (!q || state.busy) return;
    $('q').value = ''; open(true); tab('chat');
    addMsg('user', esc(q)); var wait = addMsg('ai', '생각 중…'); state.busy = true; $('send').disabled = true;
    api('/api/ai/dock/chat', { method: 'POST', body: { thread_id: state.thread, message: q, page: { url: location.href, title: document.title, text: pageText() } } })
      .then(function (r) {
        state.busy = false; $('send').disabled = false;
        if (r.thread_id) setThread(r.thread_id);
        if (r.ok) { wait.innerHTML = md(r.answer); if (state.me) { state.me.used = r.used; state.me.limit = r.limit; setWho(); } }
        else { wait.className = 'm err'; wait.textContent = r.answer || r.message || (r.status === 429 ? '오늘 한도에 닿았습니다.' : '답을 받지 못했습니다. 잠시 뒤 다시 시도해 주세요.'); }
      });
  }
  function upload(files) {
    if (!state.me || !state.me.user) { open(true); addMsg('err', '파일·이미지 올리기는 로그인한 뒤 쓸 수 있습니다. <a href="' + API + '/#login">로그인</a>'); return; }
    Array.prototype.forEach.call(files, function (f) {
      open(true); tab('chat');
      var m = addMsg('file', '📎 ' + esc(f.name) + ' 올리는 중… (AI 에는 전화·주민번호·이메일 같은 정해진 개인정보를 가린 글자만 보냅니다 — 문장 속 이름은 남을 수 있습니다. PDF·한글·그림은 「근거확보해」용 원본을 본인만 볼 수 있게 7일 보관한 뒤 지웁니다 — 대화를 지우면 바로 지웁니다)');
      var fd = new FormData(); fd.append('file', f); if (state.thread) fd.append('thread_id', state.thread);
      api('/api/ai/dock/upload', { method: 'POST', form: fd }).then(function (r) {
        if (r.thread_id) setThread(r.thread_id);
        if (r.ok) { state.files.push(r); renderFiles(); m.innerHTML = '📎 <b>' + esc(r.name) + '</b> 첨부됨 — ' + r.chars + '자 읽음(' + esc(r.method) + ')' + (r.masked && r.masked.length ? ' · 가린 것: ' + esc(r.masked.join(', ')) : '') + '<br><span class="note">' + esc(r.preview) + '…</span><br><span class="note">답을 받은 뒤 「근거확보해」라고 하면 이 파일에서 근거 쪽을 그림으로 떠 드립니다(PDF·한글·그림 원본만 7일 보관, 위의 「가린 것」은 AI 로 보낸 글자에서 지운 꼴입니다).</span>'; }
        else { m.className = 'm err'; m.textContent = r.message || (r.error === 'too_large' ? '50MB 를 넘습니다.' : r.error === 'unauthorized' ? '로그인이 필요합니다.' : '읽어 내지 못했습니다.'); }
      });
    });
  }
  function draft() {
    var ask = $('ask').value.trim(); if (!ask || state.busy) return;
    if (!state.me || !state.me.user) { $('draftBox').innerHTML = '<div class="m err">문서 작성은 로그인한 뒤 쓸 수 있습니다. <a href="' + API + '/#login">로그인</a></div>'; return; }
    state.busy = true; $('bDraft').disabled = true; $('draftBox').innerHTML = '<div class="note">초안을 쓰는 중입니다… (30~90초 걸립니다)</div>';
    api('/api/ai/dock/draft', { method: 'POST', body: { thread_id: state.thread, ask: ask, page: { url: location.href, title: document.title } } }).then(function (r) {
      state.busy = false; $('bDraft').disabled = false;
      if (r.thread_id) setThread(r.thread_id);
      if (!r.ok) { $('draftBox').innerHTML = '<div class="m err">' + esc(r.answer || '초안을 받지 못했습니다.') + '</div>'; return; }
      state.draftMd = r.markdown;
      $('draftBox').innerHTML = '<div class="row" style="margin-top:8px"><button class="pb" id="bHwpx">한글(hwpx) 내려받기</button><button class="pb ghost" id="bCopy">마크다운 복사</button><span class="note">수정하려면 아래 글을 고친 뒤 내려받기</span></div>' +
        '<textarea class="ta" id="mdEdit" style="min-height:220px;margin-top:8px"></textarea><div class="draft" id="mdView"></div>';
      $('mdEdit').value = r.markdown; $('mdView').innerHTML = md(r.markdown);
      $('mdEdit').addEventListener('input', function () { state.draftMd = $('mdEdit').value; $('mdView').innerHTML = md(state.draftMd); });
      $('bCopy').addEventListener('click', function () { try { navigator.clipboard.writeText(state.draftMd); } catch (e) {} });
      $('bHwpx').addEventListener('click', function () {
        var title = (state.draftMd.match(/^#\s+(.+)$/m) || [])[1] || '문서';
        $('bHwpx').disabled = true;
        api('/api/ai/dock/hwpx', { method: 'POST', body: { markdown: state.draftMd, title: title }, blob: true }).then(function (b) {
          $('bHwpx').disabled = false;
          if (!(b instanceof Blob)) { alert('한글 변환에 실패했습니다.'); return; }
          var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = title.replace(/[\\/:*?"<>|]/g, '') + '.hwpx'; a.click();
        });
      });
    });
  }
  // ── 📋 할 수 있는 일 (2026-12-13) ─────────────────────────────────────────
  // 손으로 적는 목록이 없다. 서버 도구대장에서 **그 사람 권한 안의 것만** 받아 묶음별로 그린다.
  // 누르면 입력칸에 들어가고, 보내면 기존 실행기(plan → 확인 카드 → run)가 그대로 받는다.
  var TOOLS = null;
  function toolsLoad() {
    if (TOOLS) { toolsDraw(); return; }
    $('tlist').innerHTML = '<div class="note">불러오는 중…</div>';
    // api() 는 끝에 .catch 가 있어 실패해도 reject 하지 않는다 — 두 번째 인자로 받으려 하면 죽은 코드가 된다(12-13 알파언니 🟠1)
    api('/api/ai/exec/tools').then(function (r) {
      if (!r || !r.ok) {   // 실패를 캐시하면 다시 열어도 재시도하지 않고 「권한 없음」 화면에 갇힌다
        TOOLS = null;
        $('tlist').innerHTML = '<div class="note">목록을 불러오지 못했습니다. 탭을 다시 열면 한 번 더 시도합니다.</div>';
        $('tnote').textContent = '';
        return;
      }
      TOOLS = r; toolsDraw();
    });
  }
  function toolsDraw() {
    if (!TOOLS) return;
    var q = ($('tq').value || '').trim(), ql = q.toLowerCase();
    var all = TOOLS.items || [];
    var items = all.filter(function (t) {
      if (!q) return true;
      return ((t.name || '') + ' ' + (t.desc || '') + ' ' + (t.area || '') + ' ' + (t.examples || []).join(' ')).toLowerCase().indexOf(ql) >= 0;
    });
    var by = {}, order = [];
    items.forEach(function (t) { var a = t.area || '그 밖'; if (!by[a]) { by[a] = []; order.push(a); } by[a].push(t); });
    var html = order.map(function (a, i) {
      return '<details class="tg"' + ((q || i === 0) ? ' open' : '') + '><summary>' + esc(a) + ' <span class="note">(' + by[a].length + ')</span></summary>' +
        by[a].map(function (t) {
          var ex = (t.examples || [])[0] || t.name;
          var go = hubUrl(t.screen);   // 걸러진 주소는 빈 문자열 — 단추를 그리지 않는다
          return '<div class="trow">' +
            '<button class="tnm" data-put="' + esc(ex) + '" title="' + esc(t.desc || '') + '">' + esc(t.name) +
              (t.risk && t.risk !== 'read' ? '<span class="rk">확인 후 실행</span>' : '') + '</button>' +
            (go ? '<button class="tbt" data-go="' + esc(go) + '" title="그 화면으로 가기">→</button>' : '') +
            '<button class="tbt" data-copy="' + esc(ex) + '" title="이 말을 복사">📋</button>' +
            '</div>';
        }).join('') + '</details>';
    }).join('');
    if (!all.length) html = '<div class="note">지금 등급에서 바로 시킬 수 있는 일이 아직 없습니다.</div>';
    else if (!items.length) html = '<div class="note">「' + esc(q) + '」에 맞는 것이 없습니다.</div>';
    // 비로그인은 서버가 「화면 열기」 한 가지만 준다 — 목록이 비어 보이지 않게 로그인 길을 함께 보인다
    if (!TOOLS.me) html += '<div class="note" style="margin-top:8px"><a href="' + API + '/#login">로그인</a>하시면 문서 만들기·자료 읽기·대장 넣기까지 쓸 수 있습니다.</div>';
    var lk = (TOOLS.locked || []).length;
    if (lk && !q) html += '<div class="note" style="margin-top:8px">🔒 권한이 더 있으면 쓸 수 있는 일 ' + lk + '가지가 더 있습니다 — 내 정보에서 권한을 신청하실 수 있습니다.</div>';
    $('tlist').innerHTML = html;
    $('tnote').innerHTML = all.length ? '누르면 입력칸에 들어갑니다. 고쳐서 보내셔도 됩니다. 바꾸는 일은 보내기 전에 한 번 더 확인합니다.' : '';
  }
  $('tq').addEventListener('input', function () { toolsDraw(); });
  $('tlist').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-put],button[data-copy],button[data-go]') : null;
    if (!b) return;
    var go = b.getAttribute('data-go');
    if (go) { try { window.open(go, '_blank', 'noopener'); } catch (x) { location.href = go; } return; }
    var cp = b.getAttribute('data-copy');
    if (cp) {
      if (navigator.clipboard) navigator.clipboard.writeText(cp).then(function () { $('tnote').textContent = '복사했습니다.'; }, function () { $('tnote').textContent = '이 브라우저에서는 복사를 쓸 수 없습니다.'; });
      else $('tnote').textContent = '이 브라우저에서는 복사를 쓸 수 없습니다.';
      return;
    }
    var put = b.getAttribute('data-put');
    if (put) { tab('chat'); $('q').value = put; $('q').focus(); }
  });

  function loadList() {
    $('list').innerHTML = '<div class="note">불러오는 중…</div>';
    api('/api/ai/dock/threads').then(function (r) {
      if (!r.ok) { $('list').innerHTML = '<div class="note">' + (r.status === 401 ? '로그인하면 대화 기록이 계정에 남아 다른 기기에서도 이어집니다.' : '불러오지 못했습니다.') + '</div>'; return; }
      if (!r.items.length) { $('list').innerHTML = '<div class="note">아직 저장된 대화가 없습니다.</div>'; return; }
      $('list').innerHTML = r.items.map(function (t) { return '<div class="li" data-id="' + esc(t.id) + '"><span class="t">' + esc(t.first || t.title || '(제목 없음)') + '</span><span class="note">' + esc((t.updated_at || '').slice(0, 16).replace('T', ' ')) + '</span><button class="tab del" data-id="' + esc(t.id) + '">삭제</button></div>'; }).join('');
      Array.prototype.forEach.call(root.querySelectorAll('.li'), function (el) {
        el.addEventListener('click', function (e) {
          if (e.target.classList.contains('del')) { e.stopPropagation(); api('/api/ai/dock/threads/' + el.getAttribute('data-id'), { method: 'DELETE' }).then(loadList); return; }
          openThread(el.getAttribute('data-id'));
        });
      });
    });
  }

  function openThread(id) {
    return api('/api/ai/dock/threads/' + encodeURIComponent(id)).then(function (r) {
      if (!r.ok) return; setThread(r.thread.id); $('msgs').innerHTML = ''; state.files = [];
      r.items.forEach(function (m) { if (m.role === 'file') { state.files.push({ name: m.meta.name, chars: m.meta.chars }); addMsg('file', '📎 ' + esc(m.meta.name) + ' (' + m.meta.chars + '자)'); } else addMsg(m.role === 'user' ? 'user' : 'ai', m.role === 'user' ? esc(m.content) : md(m.content)); });
      renderFiles(); tab('chat');
    });
  }
  // 다른 화면(개인페이지·둘러보기)이 「이렇게 말해 보세요」 예시를 넣을 때 쓴다 (AX 2단계)
  function isOff() { return host.getAttribute('data-mode') !== 'inline'; }   // 11-18: 대화창이 없는 화면 — 말 넣기·열기는 조용히 넘어간다(부르는 쪽 코드가 죽지 않게)
  window.skai = { say: function (t, go) { if (isOff()) return false; try { $('q').value = String(t || ''); if (go) { open(true); tab('chat'); send(); } else $('q').focus(); } catch (e) {} return true; },
                  open: function () { if (isOff()) return false; open(true); tab('chat'); return true; },
                  tools: function () { if (isOff()) return false; open(true); tab('tools'); return true; },   // 첫 화면 「할 수 있는 일」 단추가 부른다(패널이 닫혀 있으면 탭이 안 보인다)
                  // 11-04 화면 개편: 모드 바꾸기(첫 화면이 부른다) · 내 대화 열기 · 넓은 상담창이 화면 밖이면 떠 있는 단추
                  mode: function (m, el) { want = { m: m || 'auto', el: el || null }; applyMode(); },
                  openThread: function (id) { return openThread(id); },
                  fabShow: function (on) { if (host.getAttribute('data-mode') === 'inline') { if (on) host.setAttribute('data-fabshow', ''); else host.removeAttribute('data-fabshow'); } } };
  /* 12-13 이사장 지시(순서 1 — 쓸 자리 열기): 사이트는 빈 자리 하나만 두면 된다.
     <div id="skai-here"></div> 를 본문에 넣으면 거기에 상담창이 뜬다. JS 를 부르지 않아도 된다.
     11-18 지시 그대로 — 자리가 없는 화면에는 아무것도 그리지 않는다. SPA 는 화면을 바꿀 때 자리가 생기므로 그때도 본다. */
  function 자리찾기() {
    var el = document.getElementById('skai-here');
    if (el && !el.getAttribute('data-skai-on')) { el.setAttribute('data-skai-on', '1'); window.skai.mode('inline', el); }
  }
  자리찾기();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', 자리찾기);
  window.addEventListener('hashchange', function () { setTimeout(자리찾기, 60); });

  $('fab').addEventListener('click', function () {
    if (host.getAttribute('data-mode') === 'inline') { try { host.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { host.scrollIntoView(); } setTimeout(function () { $('q').focus(); }, 250); return; }
    setSheet(true); if ($('msgs').children.length) open(true);
  });
  $('scrim').addEventListener('click', function () { open(false); });
  $('shX').addEventListener('click', function () { open(false); });
  $('bMic').addEventListener('click', function () { open(true); tab('chat'); addMsg('ai', '🎤 말하기(음성 입력)는 준비 중입니다. 지금은 글로 적어 주세요.'); });
  root.addEventListener('keydown', function (e) {   // 판이 열려 있으면 Esc 로 닫고, Tab 은 판 안에서만 돈다(그림자 안이라 root.activeElement 로 본다)
    if (!host.hasAttribute('data-open')) return;
    if (e.key === 'Escape') { e.preventDefault(); open(false); return; }
    if (e.key !== 'Tab') return;
    var f = Array.prototype.filter.call($('wrap').querySelectorAll('button,input,textarea,select,a[href],[tabindex]'), function (x) { return !x.disabled && x.offsetParent !== null && x.getAttribute('tabindex') !== '-1'; });
    if (!f.length) return; var a = root.activeElement, i = f.indexOf(a);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
  });
  $('send').addEventListener('click', send);
  $('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send(); } });
  $('q').addEventListener('focus', function () { if ($('msgs').children.length) open(true); });
  $('bUp').addEventListener('click', function () { $('file').click(); });
  $('file').addEventListener('change', function () { upload(this.files); this.value = ''; });
  $('bDoc').addEventListener('click', function () { tab('doc'); });
  $('bTog').addEventListener('click', function () { open(!state.open); });
  $('logo').addEventListener('click', function () { open(!state.open); });
  $('bNew').addEventListener('click', function () { setThread(null); state.files = []; renderFiles(); $('msgs').innerHTML = ''; $('draftBox').innerHTML = ''; tab('chat'); $('q').focus(); });
  Array.prototype.forEach.call(root.querySelectorAll('.tab[data-t]'), function (b) { b.addEventListener('click', function () { tab(b.getAttribute('data-t')); }); });
  document.addEventListener('dragover', function (e) { if (e.dataTransfer && e.dataTransfer.types && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0) e.preventDefault(); });
  document.addEventListener('drop', function (e) { if (e.defaultPrevented) return; if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); upload(e.dataTransfer.files); } });
  // ── 11-06 이사장 지시: 「참여」 메뉴를 빼고, 모든 페이지 하단에 「문의하기」·「이용자 제안」 단추만 ──
  function footInit() {
    if (document.getElementById('skFoot') || !document.body) return;
    try { if (window.self !== window.top) return; } catch (e) { return; }   // 끼움 화면(iframe) 안에선 그리지 않는다 — 바깥 페이지 하단에 한 번만
    var fh = document.createElement('div'); fh.id = 'skFoot';
    var fr = fh.attachShadow({ mode: 'open' });
    fr.innerHTML = '<style>' +
      ':host{all:initial;display:block;font-family:"Pretendard","Noto Sans KR",system-ui,sans-serif}' +
      '.f{display:flex;justify-content:center;gap:10px;flex-wrap:wrap;padding:14px 16px calc(14px + var(--skai-bottom,0px));border-top:1px solid #e6e1d3;background:#faf6ec}' +
      '.f a,.f button{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 18px;border-radius:22px;border:1px solid #2c5842;background:#fff;color:#2c5842;font-size:15px;font-family:inherit;text-decoration:none;cursor:pointer}' +
      '@media(max-width:760px){.f{padding-bottom:calc(var(--skai-bottom,16px) + 80px)}}' +   /* 휴대폰: 오른쪽 아래 「💬 상담」 단추(56px)가 가리지 않게 그 위로 */
      '.f a:hover,.f button:hover{background:#edf2e5}.f a:focus-visible,.f button:focus-visible,.d button:focus-visible,.d textarea:focus-visible,.d input:focus-visible{outline:3px solid #b47d14;outline-offset:2px}' +
      '.bk{display:none;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:2147483600;align-items:center;justify-content:center;padding:16px}.bk.on{display:flex}' +
      '.d{background:#fff;border-radius:14px;max-width:480px;width:100%;padding:18px;box-shadow:0 10px 30px rgba(0,0,0,.25);color:#1c2621}' +
      '.d h2{margin:0 0 6px;font-size:18px;color:#0d3b2c}.d p{margin:0 0 10px;font-size:13px;color:#6b7280;line-height:1.5}' +
      '.d label{display:block;font-size:13px;margin:8px 0 4px}.d textarea,.d input{box-sizing:border-box;width:100%;border:1px solid #d9d2c0;border-radius:8px;padding:9px;font-size:15px;font-family:inherit}.d textarea{min-height:120px}' +
      '.d .r{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}.d .r button{min-height:44px;padding:0 18px;border-radius:10px;border:1px solid #2c5842;background:#fff;color:#2c5842;font-size:15px;cursor:pointer;font-family:inherit}' +
      '.d .r .go{background:#2c5842;color:#fff}.d .r .go:disabled{opacity:.5}.d .msg{font-size:13px;margin-top:8px;min-height:1em}.d .msg.err{color:#8a2a2a}.d .msg.ok{color:#2c5842}' +
      '</style>' +
      '<nav class="f" aria-label="문의와 제안"><a id="fQ" href="https://sakyowon.co.kr/#/ask" target="_blank" rel="noopener">✉️ 문의하기</a><button type="button" id="fS">💡 이용자 제안</button></nav>' +
      '<div class="bk" id="fBk"><div class="d" role="dialog" aria-modal="true" aria-labelledby="fT">' +
      '<h2 id="fT">이용자 제안</h2><p>사이트·서비스를 쓰면서 불편했던 점이나 바랐던 점을 적어 주세요. 사교원 운영진이 읽고 개선합니다. 지금 보고 있는 화면 주소가 함께 전달됩니다.</p>' +
      '<label for="fM">제안 내용</label><textarea id="fM" maxlength="3000" placeholder="예: 휴대폰에서 입찰정보 글씨가 작아요"></textarea>' +
      '<label for="fC">답을 받을 연락처(선택)</label><input id="fC" maxlength="200" placeholder="이메일 또는 전화">' +
      '<div class="msg" id="fR" role="status"></div><div class="r"><button type="button" id="fX">닫기</button><button type="button" class="go" id="fGo">보내기</button></div></div></div>';
    document.body.appendChild(fh);
    var g = function (id) { return fr.getElementById(id); }, last = null;
    function show(v) { g('fBk').classList.toggle('on', v); if (v) { last = document.activeElement; g('fR').textContent = ''; g('fR').className = 'msg'; setTimeout(function () { g('fM').focus(); }, 30); } else if (last && last.focus) { g('fS').focus(); } }
    g('fS').addEventListener('click', function () { show(true); });
    g('fX').addEventListener('click', function () { show(false); });
    g('fBk').addEventListener('click', function (e) { if (e.target === g('fBk')) show(false); });
    fr.addEventListener('keydown', function (e) {   // 알파언니 🟡: 창이 열려 있으면 Esc 로 닫고, Tab 은 창 안에서만 돈다
      if (!g('fBk').classList.contains('on')) return;
      if (e.key === 'Escape') { e.preventDefault(); show(false); return; }
      if (e.key !== 'Tab') return;
      var f = Array.prototype.filter.call(g('fBk').querySelectorAll('button,textarea,input'), function (x) { return !x.disabled; });
      var a = fr.activeElement, i = f.indexOf(a);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && g('fBk').classList.contains('on')) { e.preventDefault(); show(false); } });
    g('fGo').addEventListener('click', function () {
      var m = g('fM').value.trim();
      if (m.length < 5) { g('fR').className = 'msg err'; g('fR').textContent = '제안 내용을 5자 이상 적어 주세요.'; return; }
      g('fGo').disabled = true; g('fR').className = 'msg'; g('fR').textContent = '보내는 중…';
      api('/api/ai/dock/suggest', { method: 'POST', body: { message: m, contact: g('fC').value.trim(), page: (location.origin + location.pathname + (location.hash || '').slice(0, 80)).slice(0, 500) } }).then(function (r) {
        g('fGo').disabled = false;
        if (r && r.ok) { g('fM').value = ''; g('fC').value = ''; g('fR').className = 'msg ok'; g('fR').textContent = '고맙습니다. 제안이 접수됐습니다.'; }
        else { g('fR').className = 'msg err'; g('fR').textContent = (r && r.text) || '보내지 못했습니다. 잠시 뒤 다시 해 주세요.'; }
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', footInit); else footInit();
  window.skAiDock = { open: function () { if (isOff()) return false; open(true); $('q').focus(); return true; }, ask: function (q) { if (isOff()) return false; $('q').value = q; send(); return true; } };
})();
