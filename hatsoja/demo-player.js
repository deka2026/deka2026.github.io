/* 햇소자 화면 안 시연 재생기 — 2026-12-05 데카 (이사장 지시: 아카데미 「AI 강의 공방」 1단계).
   강사가 번호를 누르면 「강의 묶음」 번호표대로 화면에 글자가 쳐지고 저장된다. AI 호출 없음.

   켜는 법: https://sakyowon.co.kr/hatsoja/?player=<묶음 id>  (이 탭에서만 켜진다 — sessionStorage)
   끄는 법: 판의 ✕ 또는 ?player=off
   묶음:    /hatsoja/demo-packs/<id>/pack.json  {title, allow:[아이디…], steps:[{no,title,route,say,actions:[…]}]}
   파일:    /hatsoja/demo-packs/<id>/files/<이름>
   안전:    로그인한 아이디가 pack.allow 에 있을 때만 실행(실제 조합 화면에 예시 자료가 들어가지 않게).

   action:  {do:'goto', value:'#/mem/home'} · {do:'click', selector} · {do:'type', selector, value, slow}
            {do:'select', selector, value(값 또는 글자)} · {do:'upload', selector, file} · {do:'wait', ms | selector [gone]} · {do:'check', value:JS식}
            덧칸: ms(뒤 기다림) · optional(없으면 넘어감) · all(같은 단추 없어질 때까지) · dialog(확인 창 답 목록) · timeout
            번호표 정본: ~/workspace/tools/hatsoja_live_demo/steps.json (머리 없는 실행기 rehearse.js 와 같은 해석)
   selector 꼴(셋만): CSS · CSS:has-text("글자") · text=글자
*/
(function(){
  'use strict';
  var KEY = 'hsj_player';
  var qs = new URLSearchParams(location.search);
  var q = qs.get('player');
  try{
    if(q === 'off'){ sessionStorage.removeItem(KEY); }
    else if(q && /^[a-z0-9\-]{3,40}$/.test(q)){ sessionStorage.setItem(KEY, q); }
  }catch(e){}
  var id = null;
  try{ id = sessionStorage.getItem(KEY); }catch(e){}
  if(!id) return;

  var BASE = '/hatsoja/demo-packs/' + id + '/';
  var pack = null, running = false, last = 0, speed = parseFloat(qs.get('speed')) || 0.5;   // 12-06 이사장 지시: 교육생이 따라오게 기본을 2배 느리게(0.5). 주소에 &speed=1 이면 옛 속도

  function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms / speed); }); }
  function visible(el){ return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length)); }

  function find(sel){
    if(!sel) return null;
    var m = /^text=(.+)$/.exec(sel);
    if(m){
      var t = m[1].trim(), best = null;
      var all = document.querySelectorAll('button,a,label,summary,[role=button],h1,h2,h3,h4,span,div,td,th,li,p,option');
      for(var i = 0; i < all.length; i++){
        var el = all[i];
        if(!visible(el) || (el.textContent || '').indexOf(t) < 0) continue;
        if(!best || best.contains(el)) best = el;   // 가장 안쪽
      }
      return best;
    }
    m = /^(.*):has-text\((["'])(.*)\2\)\s*$/.exec(sel);
    if(m){
      var list = document.querySelectorAll(m[1] || '*');
      for(var j = 0; j < list.length; j++){
        if(visible(list[j]) && (list[j].textContent || '').indexOf(m[3]) >= 0) return list[j];
      }
      return null;
    }
    var els = document.querySelectorAll(sel);
    for(var k = 0; k < els.length; k++){ if(visible(els[k]) || els[k].type === 'file') return els[k]; }
    return els[0] || null;
  }
  async function waitFor(sel, ms){
    var end = Date.now() + (ms || 10000);
    while(Date.now() < end){
      var el = find(sel);
      if(el) return el;
      await new Promise(function(r){ setTimeout(r, 150); });
    }
    throw new Error('칸을 찾지 못함: ' + sel);
  }
  function mark(el){
    try{
      el.scrollIntoView({block:'center', behavior:'smooth'});
      var o = el.style.outline, s = el.style.outlineOffset;
      el.style.outline = '3px solid #f59e0b'; el.style.outlineOffset = '2px';
      setTimeout(function(){ el.style.outline = o; el.style.outlineOffset = s; }, 1600);
    }catch(e){}
  }
  /* 12-07 김민수 실장 지시: 시연에서 재생기가 입력하는 글자는 빨간색으로 보여 준다(교육생이 「무엇을 넣었나」를 바로 알아보게).
     재생기가 채운 칸에만 붙고, 화면이 다시 그려지면 원래 색으로 돌아간다. */
  function red(el){
    try{
      if(!el || !el.style) return;
      el.style.setProperty('color', '#dc2626', 'important');
      el.style.setProperty('-webkit-text-fill-color', '#dc2626', 'important');
      el.style.setProperty('font-weight', '700', 'important');
      el.setAttribute('data-hsj-typed', '1');
    }catch(e){}
  }
  function setVal(el, v){
    var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    var d = Object.getOwnPropertyDescriptor(proto, 'value');
    if(d && d.set) d.set.call(el, v); else el.value = v;
    el.dispatchEvent(new Event('input', {bubbles:true}));
  }
  async function storeIdle(){
    var end = Date.now() + 8000;
    await sleep(900);
    while(Date.now() < end){
      try{ if(!window._storeSync || !_storeSync.busy) return; }catch(e){ return; }
      await new Promise(function(r){ setTimeout(r, 200); });
    }
  }

  var dq = [];   // 확인 창 답(번호표 dialog) — 'accept'·'dismiss'·prompt 글자
  function pickOption(el, v){
    for(var i = 0; i < el.options.length; i++){
      var o = el.options[i];
      if(o.value === v || (o.textContent || '').trim() === v){ return o.value; }
    }
    return v;
  }
  async function act(a){
    var el, w = function(d){ return sleep(a.ms != null ? +a.ms : d); };
    if(a.dialog) dq = [].concat(a.dialog);
    var tmo = a.timeout || 15000;
    try{
      switch(a.do){
        case 'goto':
          var h = a.route || a.value;
          if(location.hash !== h) location.hash = h;
          return w(1500);
        case 'click':
          if(a.all){
            for(var n = 0; n < (a.max || 30); n++){
              var x = find(a.selector);
              if(!x) break;
              mark(x); x.click(); await sleep(a.gap || 500);
            }
            return w(700);
          }
          el = await waitFor(a.selector, a.optional ? 2000 : tmo); mark(el); await sleep(300);
          el.click(); return w(700);
        case 'type':
          el = await waitFor(a.selector, tmo); mark(el); el.focus(); red(el);
          var v = String(a.value == null ? '' : a.value);
          if(a.slow){
            setVal(el, '');
            for(var i = 1; i <= v.length; i++){ setVal(el, v.slice(0, i)); await sleep(80); }
          } else setVal(el, v);
          el.dispatchEvent(new Event('change', {bubbles:true}));
          return w(250);
        case 'select':
          el = await waitFor(a.selector, tmo); mark(el); red(el);
          setVal(el, pickOption(el, String(a.value))); el.dispatchEvent(new Event('change', {bubbles:true}));
          return w(400);
        case 'upload':
          el = await waitFor(a.selector, tmo);
          var dt = new DataTransfer(), files = [].concat(a.file);
          for(var k = 0; k < files.length; k++){
            var r = await fetch(BASE + 'files/' + encodeURIComponent(files[k]) + (/\.csv$/i.test(files[k]) ? '.txt' : ''), {credentials:'same-origin'});   // 서버 공개 확장자에 csv 가 없어(관리자 CSV 유출 사고 뒤 막음) 묶음엔 .csv.txt 로 둔다
            if(!r.ok) throw new Error('예시 파일을 못 받음: ' + files[k]);
            var bl = await r.blob();
            dt.items.add(new File([bl], files[k], {type: bl.type || 'application/octet-stream'}));
          }
          el.files = dt.files;
          el.dispatchEvent(new Event('change', {bubbles:true}));
          return w(1500);
        case 'wait':
          if(a.selector && a.gone){
            var end = Date.now() + (a.timeout || 120000);
            while(find(a.selector) && Date.now() < end) await new Promise(function(r){ setTimeout(r, 800); });
            return;
          }
          if(a.selector){ await waitFor(a.selector, a.timeout || 30000); return; }
          return sleep(+a.ms || 1000);
        case 'remember':   // 12-10: 칸에 넣은 값을 기억해 뒀다가 뒤 동작이 쓴다(1번 조합원수 → 가상 명부)
          el = await waitFor(a.selector, tmo); window.__hsjMem = window.__hsjMem || {}; window.__hsjMem[a.as || 'v'] = el.value;
          return;
        case 'genroster':  // 기억한 조합원 수만큼 가상 명부 csv 를 만들어 명부 올리기 칸에 넣는다(임원 5명 15,000천원·그 밖 10,000천원)
          el = await waitFor(a.selector, tmo);
          var nn = Math.max(1, Math.min(200, parseInt(((window.__hsjMem || {})[a.n || 'n'])) || 0));
          var rows = ['\ufeff성명,직위,가입일,출자좌수,출자금(원)'];
          for(var q = 1; q <= nn; q++){
            var role = q === 1 ? '이사장' : q <= 5 ? '이사' : q === 6 ? '감사' : '조합원';
            var big = role === '이사장' || role === '이사';
            rows.push('조합원' + (q < 10 ? '0' : '') + q + ',' + role + ',2025-03-15,' + (big ? 150 : 100) + ',' + (big ? 15000000 : 10000000));
          }
          var dt2 = new DataTransfer();
          dt2.items.add(new File([rows.join('\n')], '조합원명부_가상(' + nn + '명).csv', {type: 'text/csv'}));
          el.files = dt2.files;
          el.dispatchEvent(new Event('change', {bubbles:true}));
          return w(1500);
        case 'check':
          try{ await (new Function('return (' + a.value + ')'))(); }catch(e){}
          return;
      }
    }catch(e){
      if(a.optional) return;
      throw e;
    }
  }

  function who(){ try{ var u = currentUser() || {}; return u.unified ? (u.email || u.username || '') : ''; }catch(e){ return ''; } }   // 통합 로그인은 아이디를 email 칸에 둔다(applyUnifiedUser). 체험 모드(unified 아님)는 막는다

  async function run(no){
    if(running) return;
    var st = (pack.steps || []).find(function(s){ return s.no === no; });
    if(!st) return;
    if((pack.allow || []).indexOf(who()) < 0){ say('🔒 이 묶음은 「' + (pack.allow || []).join(', ') + '」 계정에서만 돌아갑니다. 지금: ' + (who() || '로그인 안 됨')); return; }
    // 묶음의 alert/confirm 처리: 「예전에 저장된 자료」 확인은 취소, 나머지는 확인
    var oc = window.confirm, oa = window.alert;
    var op = window.prompt;
    window.confirm = function(m){ if(String(m).indexOf('예전에 저장된 자료') >= 0) return false; var x = dq.length ? dq.shift() : 'accept'; return x !== 'dismiss'; };
    window.prompt = function(m, d){ var x = dq.shift(); return x === undefined || x === 'dismiss' ? null : String(x); };
    window.alert = function(m){ say('ℹ ' + String(m).slice(0, 120)); };
    running = true; cur = no; shown = 0; draw(); say('▶ ' + no + '번 ' + st.title + ' — 입력 중');
    var t0 = Date.now();
    try{
      if(st.route && !(st.actions[0] && st.actions[0].do === 'goto')) await act({do:'goto', route: st.route});
      for(var i = 0; i < st.actions.length; i++) await act(st.actions[i]);
      await storeIdle();
      last = no;
      say('✅ ' + no + '번 끝 (' + Math.round((Date.now() - t0) / 1000) + '초)' + (st.say ? ' · ' + st.say : ''));
    }catch(e){
      say('⚠ ' + no + '번 멈춤: ' + e.message + ' — 이 칸은 손으로 눌러 주세요');
    }finally{
      window.confirm = oc; window.alert = oa; window.prompt = op; dq = []; running = false; cur = 0; draw(); noteRender();
    }
  }

  /* 12-06 강의 설명 상자 — 슬라이드 대신 햇소자 화면을 직접 띄우는 강의(이사장 지시). 번호표 step.note(줄 목록)를
     그 번호의 화면(#appMain) 맨 위에 그린다. 같은 화면을 쓰는 번호가 여럿이면 방금 돌린(또는 도는) 번호를, 없으면 모두 보인다. */
  var cur = 0, shown = 0, NOTE_FOLD = 'hsj_player_note_fold';
  /* 12-06 「N번 화면」(이사장 지시): 입력하기 전에 그 번호의 화면과 기능 예시 설명만 먼저 보여 준다. 아무것도 넣지 않는다. */
  function show(no){
    if(running) return;
    var st = (pack.steps || []).find(function(s){ return s.no === no; });
    if(!st) return;
    var h = st.route || (st.actions || []).map(function(a){ return a.do === 'goto' ? (a.route || a.value) : ''; }).filter(Boolean)[0];
    shown = no;
    if(h && location.hash !== h) location.hash = h; else noteRender();
    try{ window.scrollTo(0, 0); }catch(e){}
    say('👀 ' + no + '번 화면 — ' + st.title + ' (아직 넣지 않음. 「' + no + '번 진행해」로 입력)');
    return new Promise(function(r){ setTimeout(r, 800); });
  }
  function stepRoutes(s){
    var r = [s.route];
    (s.actions || []).forEach(function(a){ if(a.do === 'goto') r.push(a.route || a.value); });
    return r;
  }
  function noteRender(){
    if(!pack) return;
    var main = document.getElementById('appMain');
    var old = document.getElementById('dpNote');
    var h = (location.hash || '').split('?')[0];
    var steps = (pack.steps || []).filter(function(s){ return s.note && s.note.length; });
    var f = steps.find(function(s){ return s.no === (cur || shown || last); });
    var hits = (f && stepRoutes(f).indexOf(h) >= 0) ? [f]   // 방금 돌린(도는) 번호가 거쳐 가는 화면이면 그 번호만
      : steps.filter(function(s){ return s.route === h; });
    if(!main || !hits.length){ if(old) old.remove(); return; }
    var sig = h + '|' + hits.map(function(s){ return s.no; }).join(',');
    if(old && old.parentNode === main && main.firstChild === old && old.getAttribute('data-sig') === sig) return;
    if(old) old.remove();
    var fold = false; try{ fold = sessionStorage.getItem(NOTE_FOLD) === '1'; }catch(e){}
    var d = document.createElement('div');
    d.id = 'dpNote'; d.setAttribute('data-sig', sig);
    d.style.cssText = 'margin:0 0 14px;padding:12px 16px;border:1px solid #fcd34d;border-left:6px solid #f59e0b;border-radius:10px;background:#fffbeb;color:#1f2937;font-size:15px;line-height:1.6';
    var top = document.createElement('div');
    top.style.cssText = 'display:flex;align-items:center;gap:8px';
    var t = document.createElement('b');
    t.style.cssText = 'flex:1;font-size:16px';
    t.textContent = '🎓 기능 예시 설명 — ' + hits.map(function(s){ return s.title; }).join(' · ');
    var fb = document.createElement('button');
    fb.type = 'button'; fb.textContent = fold ? '펼치기' : '접기';
    fb.style.cssText = 'border:1px solid #f59e0b;background:#fff;border-radius:6px;padding:2px 10px;cursor:pointer;font-size:13px';
    top.appendChild(t); top.appendChild(fb); d.appendChild(top);
    var body = document.createElement('div');
    body.style.display = fold ? 'none' : 'block';
    hits.forEach(function(s){
      if(hits.length > 1){ var st = document.createElement('div'); st.style.cssText = 'margin-top:8px;font-weight:600;color:#92400e'; st.textContent = s.no + '번 ' + s.title; body.appendChild(st); }
      var ul = document.createElement('ul');
      ul.style.cssText = 'margin:6px 0 0;padding-left:20px';
      s.note.forEach(function(line){ var li = document.createElement('li'); li.textContent = line; ul.appendChild(li); });
      body.appendChild(ul);
    });
    d.appendChild(body);
    fb.onclick = function(){ var f = body.style.display !== 'none'; body.style.display = f ? 'none' : 'block'; fb.textContent = f ? '펼치기' : '접기'; try{ sessionStorage.setItem(NOTE_FOLD, f ? '1' : '0'); }catch(e){} };
    main.insertBefore(d, main.firstChild);
  }

  var box, msg;
  // 12-10 이사장 지시: 빔프로젝터 화면에서는 번호판을 숨기고(주소에 &panel=0, 또는 Alt+Shift+P), 3호기 다른 창의 demo-remote.html 에서 번호를 누른다(같은 브라우저 안 BroadcastChannel).
  var chan = null; try{ chan = new BroadcastChannel('hsj-player'); }catch(e){}
  function say(t){ if(msg) msg.textContent = t; if(chan){ try{ chan.postMessage({say: t}); }catch(e){} } }
  function draw(){
    if(!box) return;
    var list = box.querySelector('.dp-steps');
    list.innerHTML = '';
    (pack.steps || []).forEach(function(s){
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = s.no; b.title = s.no + '. ' + s.title;
      b.disabled = running;
      b.style.cssText = 'min-width:30px;height:30px;margin:2px;border-radius:6px;border:1px solid #cbd5e1;cursor:pointer;font-weight:600;'
        + (s.no <= last ? 'background:#dcfce7;' : 'background:#fff;');
      b.onclick = function(){ run(s.no); };
      list.appendChild(b);
    });
  }
  function ui(){
    box = document.createElement('div');
    box.id = 'demoPlayer';
    box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99999;width:min(360px,calc(100vw - 24px));background:#0f172a;color:#fff;border-radius:12px;padding:10px 12px;box-shadow:0 8px 24px rgba(0,0,0,.3);font:14px/1.4 system-ui,sans-serif';
    box.innerHTML = '<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><b style="flex:1">🎓 ' + (pack.title || '강의 시연') + '</b>'
      + '<button type="button" class="dp-next" style="border:0;border-radius:6px;padding:4px 10px;background:#f59e0b;color:#111;font-weight:700;cursor:pointer">다음 ▶</button>'
      + '<button type="button" class="dp-side" title="왼쪽·오른쪽으로 옮기기" style="border:0;background:none;color:#fff;cursor:pointer">⇄</button>'
      + '<button type="button" class="dp-fold" title="접기" style="border:0;background:none;color:#fff;cursor:pointer">▁</button>'
      + '<button type="button" class="dp-x" title="재생기 끄기" style="border:0;background:none;color:#fff;cursor:pointer">✕</button></div>'
      + '<div class="dp-steps" style="display:flex;flex-wrap:wrap"></div>'
      + '<div class="dp-msg" style="margin-top:6px;color:#cbd5e1;font-size:13px">번호를 누르면 그 기능을 입력합니다.</div>';
    document.body.appendChild(box);
    msg = box.querySelector('.dp-msg');
    box.querySelector('.dp-next').onclick = function(){ run(last + 1); };
    box.querySelector('.dp-side').onclick = function(){ var r = box.style.left === 'auto'; box.style.left = r ? '12px' : 'auto'; box.style.right = r ? 'auto' : '84px'; };
    box.querySelector('.dp-fold').onclick = function(){ var s = box.querySelector('.dp-steps'); s.style.display = s.style.display === 'none' ? 'flex' : 'none'; };
    // 12-10 이사장 지시: 번호판을 화면 어디로든 — 윗줄(제목)을 잡고 끈다. 위치는 이 탭에 기억하고 화면 안으로 되돌린다.
    var hd = box.firstChild, SK = 'hsj_player_pos';
    function place(x, y){ var w = box.offsetWidth, h = box.offsetHeight; x = Math.max(0, Math.min(innerWidth - w, x)); y = Math.max(0, Math.min(innerHeight - h, y)); box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.right = 'auto'; box.style.bottom = 'auto'; return [x, y]; }
    try{ var sv = JSON.parse(sessionStorage.getItem(SK) || 'null'); if(sv) place(sv[0], sv[1]); }catch(e){}
    hd.style.cursor = 'move'; hd.style.touchAction = 'none'; hd.title = '끌어서 옮기기';
    hd.addEventListener('pointerdown', function(e){
      if(e.target.closest('button')) return;
      var r = box.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      try{ hd.setPointerCapture(e.pointerId); }catch(_){}
      function mv(ev){ place(ev.clientX - dx, ev.clientY - dy); }
      function up(){ hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); try{ var q = box.getBoundingClientRect(); sessionStorage.setItem(SK, JSON.stringify([q.left, q.top])); }catch(_){} }
      hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up);
      e.preventDefault();
    });
    window.addEventListener('resize', function(){ var q = box.getBoundingClientRect(); if(box.style.top) place(q.left, q.top); });
    box.querySelector('.dp-x').onclick = function(){ try{ sessionStorage.removeItem(KEY); }catch(e){} box.remove(); };
    draw();
  }

  async function boot(){
    try{
      var r = await fetch(BASE + 'pack.json', {credentials:'same-origin', cache:'no-store'});
      if(!r.ok) throw 0;
      pack = await r.json();
    }catch(e){ return; }
    window.hsjPlayer = {run: run, show: show, pack: pack, speed: function(x){ speed = x || 1; }};   // 「N번 진행해」(내 AI 갈래)도 hsjPlayer.run(N) 로 같은 번호표를 돌릴 수 있다
    ui();
    var hide = qs.get('panel'); try{ if(hide !== null) sessionStorage.setItem('hsj_panel', hide); else hide = sessionStorage.getItem('hsj_panel'); }catch(e){}
    if(hide === '0' && box) box.style.display = 'none';
    document.addEventListener('keydown', function(e){ if(e.altKey && e.shiftKey && (e.key === 'P' || e.key === 'p') && box){ box.style.display = box.style.display === 'none' ? '' : 'none'; } });
    if(chan) chan.onmessage = function(e){ var m = e.data || {}; if(m.cmd === 'run') run(m.no); else if(m.cmd === 'show') show(m.no); else if(m.cmd === 'hello') say(msg ? msg.textContent : ''); };
    window.addEventListener('hashchange', function(){ setTimeout(noteRender, 150); });
    setInterval(noteRender, 1000);   // 화면이 #appMain 을 다시 그리면(저장·탭 전환) 상자를 다시 얹는다
    setTimeout(noteRender, 300);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
