/* 사교원 공용 스크롤 효과 (2026-12-21) — 쪽에 <script src="https://sakyowon.co.kr/scroll-fx.js" defer data-progress></script> 를 넣고
   표시를 단다. 효과 다섯 가지:
   data-progress(스크립트 태그)  위쪽 읽기 진행 막대
   data-fx="stack"   자식 카드가 위에 차곡차곡 겹친다(넓은 화면만)
   data-fx="zoom"    화면에 들어오며 작던 것이 제 크기로 커진다
   data-fx="fill"    읽는 만큼 글자색이 켜진다
   data-fx-bg="#색"  그 구간이 화면 가운데에 오면 data-fx-bg-target(없으면 body) 바탕이 그 색으로 바뀐다
   휴대폰의 「움직임 줄이기」를 켠 분에게는 진행 막대 말고는 모두 꺼진다. */
(function () {
  var me = document.currentScript, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var css = '#sk-progress{position:fixed;top:0;left:0;height:4px;width:0;background:#2f7d4f;z-index:9999;transition:width .1s linear}' +
    '[data-fx=zoom]{transform:scale(.9);transition:transform .9s ease-out;will-change:transform}' +
    '[data-fx=fill]{color:transparent!important;-webkit-background-clip:text;background-clip:text;background-repeat:no-repeat}' +
    '[data-fx=fill] *{color:inherit!important}' +
    '@media (min-width:761px){[data-fx=stack]>*{position:sticky;background:var(--sk-stack-bg,#fff);box-shadow:0 -6px 16px rgba(0,0,0,.08)}}';
  if (still) css = css.split('[data-fx=zoom]')[0];
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var bar = null;
  if (me && me.hasAttribute('data-progress')) { bar = document.createElement('div'); bar.id = 'sk-progress'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar); }

  function q(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  function stackSetup() { q('[data-fx=stack]').forEach(function (box) { Array.prototype.forEach.call(box.children, function (c, i) { c.style.top = (70 + i * 14) + 'px'; }); }); }
  // 0(아래 끝에 막 들어옴) ~ 1(화면 가운데 도달)
  function seen(el) { var r = el.getBoundingClientRect(), h = innerHeight; return Math.max(0, Math.min(1, (h - r.top) / (h / 2 + r.height / 2))); }

  function tick() {
    if (bar) { var d = document.documentElement, max = d.scrollHeight - innerHeight; bar.style.width = (max > 0 ? Math.min(100, scrollY / max * 100) : 0) + '%'; }
    if (still) return;
    q('[data-fx=zoom]').forEach(function (el) { el.style.transform = 'scale(' + (0.9 + 0.1 * seen(el)).toFixed(3) + ')'; });
    q('[data-fx=fill]').forEach(function (el) {
      var r = el.getBoundingClientRect(), p = Math.round(Math.max(0, Math.min(1, 1 - (r.top - innerHeight * .15) / (innerHeight * .5))) * 100), on = el.getAttribute('data-fill-on') || '#1b1b1b', off = el.getAttribute('data-fill-off') || '#c8c8c8';
      el.style.backgroundImage = 'linear-gradient(90deg,' + on + ' ' + p + '%,' + off + ' ' + p + '%)';
    });
    var bgs = q('[data-fx-bg]');
    if (bgs.length) {
      var mid = innerHeight / 2, pick = null;
      bgs.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.top <= mid && r.bottom >= mid) pick = el; });
      if (pick) { var t = document.querySelector(pick.getAttribute('data-fx-bg-target') || 'body'); if (t) { t.style.transition = 'background-color .6s'; t.style.backgroundColor = pick.getAttribute('data-fx-bg'); lastBg = t; } }
    } else if (lastBg) { lastBg.style.backgroundColor = ''; lastBg = null; } // 다른 쪽으로 옮겨 가면 바탕을 되돌린다
  }
  var busy = false, lastBg = null;
  function onScroll() { if (!busy) { busy = true; requestAnimationFrame(function () { busy = false; tick(); }); } }
  function start() {
    if (!still) stackSetup();
    // 첫 화면에 이미 보이는 사진도 작게 시작해 한 번 커지게 — 처음 한 번만 느리게, 그 뒤는 스크롤을 바로 따른다
    requestAnimationFrame(function () { tick(); setTimeout(function () { q('[data-fx=zoom]').forEach(function (el) { el.style.transition = 'transform .2s ease-out'; }); }, 1000); });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  addEventListener('hashchange', function () { setTimeout(start, 50); }); // 홈페이지처럼 # 주소로 쪽을 바꾸는 곳
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.skScrollFx = start; // 쪽이 글을 나중에 그리면 다시 부른다
})();
