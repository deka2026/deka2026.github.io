/* 대문 그림판 — 흩어진 로컬리스트가 이어진다 (2026-12-25)
   흩어진 점 → 전국 지도로 이어짐 → 세 무리 → 세 갈래 길 → 한 자리. 스크롤이 이야기를 옮긴다.
   점의 자리는 시·군·구 251곳의 가운데(통계청 2013년 경계, /lib/map/sigungu.json 에서 계산). 활동한 곳을 표시한 것이 아니다.
   멈춰 있으면 그리지 않는다: 스크롤 뒤 5초 안에 가라앉고, 화면 밖이거나 탭이 가려지면 멈춘다. */
(function () {
  var MAP = [597,0,429,28,532,36,616,40,483,43,372,52,575,61,628,74,413,80,0,84,385,91,491,96,343,103,445,111,373,112,545,125,384,127,666,132,284,133,313,138,329,138,340,138,378,140,412,141,353,143,385,143,374,145,361,150,376,152,394,153,388,154,369,155,382,157,363,158,345,161,317,162,331,162,358,162,372,162,610,162,379,163,387,164,396,164,369,167,340,168,350,168,358,169,406,169,465,170,545,172,702,172,365,173,391,173,991,173,328,174,337,174,350,174,383,174,315,177,288,178,340,178,377,179,364,180,357,181,319,183,351,185,389,186,329,187,373,187,399,187,359,192,366,193,421,193,317,195,339,195,390,197,651,198,371,201,360,204,384,206,339,209,352,210,374,210,522,211,471,213,712,217,376,218,382,218,392,219,370,221,450,231,413,232,613,232,690,238,353,240,381,240,555,261,421,266,372,269,516,269,595,274,471,277,679,286,743,291,317,292,399,294,443,298,629,298,370,311,287,314,470,315,505,318,253,319,408,319,716,332,557,334,338,338,454,341,600,341,442,345,453,346,658,356,312,358,414,359,490,374,744,375,385,376,349,385,544,385,443,389,426,395,631,399,702,400,309,402,449,406,478,407,411,413,428,415,439,415,350,422,590,429,398,433,637,437,730,438,503,439,449,447,326,449,545,458,371,466,607,467,684,467,332,478,763,479,487,482,643,483,625,485,408,486,570,489,621,495,628,497,391,498,626,503,639,503,442,504,663,504,617,505,731,505,358,509,392,511,517,523,582,523,614,523,317,534,658,535,460,538,754,547,357,549,411,550,555,554,743,555,488,560,723,560,761,564,746,566,612,568,659,570,311,579,387,582,444,585,700,589,577,591,514,596,336,603,637,607,725,610,372,611,602,611,286,614,668,614,708,617,453,621,619,622,697,623,415,625,706,627,554,628,361,630,640,630,718,630,706,632,333,635,700,636,711,636,691,637,349,641,498,641,676,641,611,642,651,642,700,643,708,643,365,645,298,646,695,648,698,648,350,649,688,651,703,653,539,658,477,663,580,665,378,667,435,669,328,670,280,677,597,693,633,694,398,705,278,706,521,706,314,707,476,712,233,722,360,732,336,743,424,743,295,756,251,776,324,798,297,977,306,1000], MAP_W = 991;
  var still = matchMedia('(prefers-reduced-motion: reduce)'), stop = null;

  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function smooth(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
  function rgb(root, name) {   // 토큰 값을 캔버스가 섞을 수 있는 수로
    var e = document.createElement('i'); e.style.color = 'var(' + name + ')'; root.appendChild(e);
    var c = getComputedStyle(e).color.match(/[\d.]+/g).slice(0, 3).map(Number); e.remove(); return c;
  }
  // 이웃 k 개를 잇는다(보통 간격의 세 배보다 먼 곳은 뺀다). tree 면 섬까지 빠짐없이 한 덩어리가 되게 최소 신장 트리를 더한다
  function links(p, k, tree) {
    var n = p.length, seen = {}, out = [], wide = 0;
    function d(a, b) { var x = p[a][0] - p[b][0], y = p[a][1] - p[b][1]; return x * x + y * y; }
    function add(a, b) { var key = Math.min(a, b) + '-' + Math.max(a, b); if (!seen[key]) { seen[key] = 1; out.push([a, b]); } }
    function gap(i) { var m = Infinity; for (var j = 0; j < n; j++) if (j !== i) m = Math.min(m, d(i, j)); return m; }
    wide = 9 * Math.max(16, p.map(function (_, i) { return gap(i); }).sort(function (a, b) { return a - b; })[Math.floor(n * .7)]);
    for (var i = 0; i < n; i++) {
      var near = []; for (var j = 0; j < n; j++) if (j !== i) near.push(j);
      near.sort(function (a, b) { return d(i, a) - d(i, b); }).slice(0, k).forEach(function (j) { if (d(i, j) < wide) add(i, j); });
    }
    if (tree) {
      var best = [], from = [], done = [0]; for (i = 1; i < n; i++) { best[i] = d(0, i); from[i] = 0; }
      while (done.length < n) {
        var m = -1; for (i = 1; i < n; i++) if (best[i] !== undefined && (m < 0 || best[i] < best[m])) m = i;
        add(m, from[m]); done.push(m); delete best[m];
        for (i = 1; i < n; i++) if (best[i] !== undefined && d(m, i) < best[i]) { best[i] = d(m, i); from[i] = m; }
      }
    }
    return out;
  }

  function init() {
    if (stop) { stop(); stop = null; }
    var root = document.querySelector('.ld'), cv = root && root.querySelector('canvas'), cx = cv && cv.getContext && cv.getContext('2d');
    if (!cx) return;
    var ac = new AbortController(), on = { signal: ac.signal, passive: true };
    var pale = rgb(root, '--ld-soft'), glow = rgb(root, '--ld-glow');
    var W, H, small, map, N, size, scenes, mids, texts, cur = null, stir = 1, raf = 0, last = 0, visible = false;

    function box(el) { var r = el.getBoundingClientRect(), o = root.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }
    function inText(x, y, pad) { return texts.some(function (t) { return x > t.x - pad && x < t.x + t.w + pad && y > t.y - pad && y < t.y + t.h + pad; }); }
    function disc(b, i, n) { var r = Math.min(b.w, b.h) * .48 * Math.sqrt((i + .5) / n), a = i * 2.39996; return [b.x + b.w / 2 + Math.cos(a) * r, b.y + b.h / 2 + Math.sin(a) * r]; }   // 해바라기 씨 차례

    function layout() {
      if (!root.offsetWidth) return;   // 다른 화면으로 가 있는 동안
      W = root.clientWidth; H = cv.clientHeight; small = W <= 1000;
      var D = Math.min(devicePixelRatio || 1, 2); cv.width = W * D; cv.height = H * D; cx.setTransform(D, 0, 0, D, 0, 0);
      map = []; for (var i = 0; i < MAP.length; i += 2) if (!small || (i / 2) % 2) map.push([MAP[i], MAP[i + 1]]);   // 휴대폰은 절반
      N = map.length;
      var r = rng(20261225), secs = [].slice.call(root.querySelectorAll('.ld-s')).map(box);
      size = map.map(function () { return (small ? 1.1 : 1.3) + r() * r() * (small ? 1.8 : 2.4); });
      texts = [].slice.call(root.querySelectorAll('h2,h3,p,.btn,.ld-facts b,.ld-facts span,.ld-ways a,figcaption')).map(box);
      mids = secs.map(function (s) { var m = s.y + s.h / 2; return [Math.min(m, s.y + H * .42), Math.max(m, s.y + s.h - H * .42)]; });   // 화면보다 긴 장면은 다 읽을 때까지 그림을 붙든다

      // 1 흩어짐: 글자를 피하고 서로 멀찍이
      var a = [], s = secs[0];
      for (i = 0; i < N; i++) {
        var pick = null, far = -1;
        for (var t = 0; t < 14; t++) {
          var x = 8 + r() * (W - 16), y = s.y + 8 + r() * (s.h - 16); if (inText(x, y, 22)) continue;
          var m = Infinity; a.forEach(function (q) { m = Math.min(m, (q[0] - x) * (q[0] - x) + (q[1] - y) * (q[1] - y)); });
          if (m > far) { far = m; pick = [x, y]; }
        }
        a.push(pick || [W - 10, s.y + r() * s.h]);
      }
      a.sort(function (p, q) { return p[1] - q[1]; });
      // 2 전국
      var b = box(root.querySelector('.ld-map')), k = Math.min(b.w / MAP_W, b.h / 1000), ox = b.x + b.w - MAP_W * k; if (small) ox = b.x + (b.w - MAP_W * k) / 2;
      var land = map.map(function (p) { return [ox + p[0] * k, b.y + p[1] * k]; });
      // 3 세 무리 · 4 세 갈래 길
      var g = function (i) { return Math.min(2, Math.floor(i * 3 / N)); }, first = [0, 1, 2].map(function (q) { return Math.ceil(q * N / 3); }).concat(N);
      var knots = [].slice.call(root.querySelectorAll('.ld-knot')).map(box), rows = [].slice.call(root.querySelectorAll('.ld-ways li')).map(box), head = box(root.querySelector('.ld-from'));
      var three = map.map(function (_, i) { var q = g(i); return disc(knots[q], i - first[q], first[q + 1] - first[q]); });
      var O = small ? [head.x + 14, head.y + head.h + 14] : [head.x + head.w + 8, head.y + head.h / 2];
      var way = map.map(function (_, i) {
        var q = g(i), u = (i - first[q]) / (first[q + 1] - first[q] - 1), v = 1 - u, R = rows[q], E = [R.x - 18, R.y + (small ? 44 : R.h / 2)];
        var A = small ? [O[0], O[1] + (E[1] - O[1]) * .6] : [O[0] + (E[0] - O[0]) * .5, O[1]], B = small ? [O[0], E[1]] : [O[0] + (E[0] - O[0]) * .5, E[1]];
        return [0, 1].map(function (c) { return v * v * v * O[c] + 3 * v * v * u * A[c] + 3 * v * u * u * B[c] + u * u * u * E[c]; });
      });
      // 5 한 자리
      b = box(root.querySelector('.ld-seat'));
      var seat = map.map(function (_, i) { return disc(b, (i - first[g(i)]) * 3 + g(i), N + 2); });

      var chain = []; for (i = 1; i < N; i++) if (g(i) === g(i - 1)) chain.push([i - 1, i]);
      scenes = [
        { p: a, e: [], gold: 0, sway: 9, dot: 1.15 },
        { p: land, e: links(land, 3, true), gold: 1, sway: 1.2, dot: 1 },
        { p: three, e: links(three, 2), gold: 1, sway: .5, dot: small ? .7 : .8 },
        { p: way, e: chain, gold: 1, sway: .6, dot: .8 },
        { p: seat, e: links(seat, 3, true), gold: 1, sway: 1.5, dot: 1.1 }
      ];
      wake();
    }
    function where() {   // 화면 가운데가 몇째 장면에 있나 (0~4)
      var y = H / 2 - root.getBoundingClientRect().top, i = 0; while (i < mids.length - 1 && y > mids[i + 1][0]) i++;
      return i === mids.length - 1 ? i : i + Math.max(0, (y - mids[i][1]) / (mids[i + 1][0] - mids[i][1]));
    }
    function draw(now) {
      raf = 0; if (!visible || document.hidden || !scenes) return;
      var dt = Math.min(50, now - last || 16); last = now;
      var to = where();
      if (still.matches) { cur = Math.round(to); stir = 0; }
      else { cur = cur === null ? to : cur + (to - cur) * (1 - Math.exp(-dt / 110)); if (Math.abs(to - cur) < .0005) cur = to; stir = Math.max(0, stir - dt / 4500); }
      var i = Math.min(scenes.length - 2, Math.floor(cur)), u = cur - i, A = scenes[i], B = scenes[i + 1], top = root.getBoundingClientRect().top, cvTop = cv.getBoundingClientRect().top;
      var whole = smooth((u - .2) / .6), mix = function (x, y) { return x + (y - x) * whole; };
      var gold = mix(A.gold, B.gold), sway = mix(A.sway, B.sway) * smooth(stir), dot = mix(A.dot, B.dot), dy = top - cvTop;
      var pos = A.p.map(function (p, n) {
        var e = smooth((u - .2 - (n * 7 % 11) * .012) / .48), q = B.p[n], w = now / 1700 + n * 2.4;
        var x = p[0] + (q[0] - p[0]) * e + Math.sin(w) * sway, y = p[1] + (q[1] - p[1]) * e + Math.cos(w * .8) * sway;
        return [x, y + dy, inText(x, y, 6)];
      });
      var col = 'rgb(' + pale.map(function (c, n) { return Math.round(c + (glow[n] - c) * gold); }).join(',') + ')';
      cx.clearRect(0, 0, W, H); cx.strokeStyle = cx.fillStyle = col; cx.lineWidth = small ? .8 : 1;
      function lines(e, on) {   // 선은 한쪽 끝에서 자라난다
        if (on <= 0) return; cx.globalAlpha = .5 * on; cx.beginPath();
        e.forEach(function (l) { var a = pos[l[0]], b = pos[l[1]]; if (a[2] || b[2]) return; cx.moveTo(a[0], a[1]); cx.lineTo(a[0] + (b[0] - a[0]) * on, a[1] + (b[1] - a[1]) * on); });
        cx.stroke();
      }
      lines(A.e, 1 - smooth(u / .3)); lines(B.e, smooth((u - .66) / .34));
      pos.forEach(function (p, n) { if (p[1] < -9 || p[1] > H + 9) return; cx.globalAlpha = p[2] ? .12 : .95; cx.beginPath(); cx.arc(p[0], p[1], size[n] * dot, 0, 6.2832); cx.fill(); });
      cx.globalAlpha = 1;
      if (!still.matches && (stir > 0 || cur !== to)) raf = requestAnimationFrame(draw);
    }
    function wake() { stir = 1; if (!raf) { last = 0; raf = requestAnimationFrame(draw); } }

    var io = new IntersectionObserver(function (es) { visible = es[es.length - 1].isIntersecting; if (visible) wake(); }); io.observe(root);
    var ro = new ResizeObserver(layout); ro.observe(root); ro.observe(cv);
    addEventListener('scroll', wake, on); document.addEventListener('visibilitychange', wake, on); still.addEventListener('change', wake, on);
    stop = function () { ac.abort(); io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); };
  }
  window.skLanding = init;   // 첫 화면을 다시 그릴 때마다 부른다
  init();
})();
