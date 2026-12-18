(function () {
  "use strict";

  var root = document.documentElement;
  var media = window.matchMedia("(prefers-color-scheme: dark)");

  function isDark() {
    var t = root.getAttribute("data-theme");
    return t ? t === "dark" : media.matches;
  }

  /* ---------- Theme toggle ---------- */
  var toggle = document.querySelector(".theme-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var next = isDark() ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  /* ---------- Header border on scroll ---------- */
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Hero: a rotating point cloud of a folding sheet ---------- */
  var canvas = document.getElementById("pointcloud");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Sample a disc uniformly (sunflower / golden-angle spiral).
  var N = 1500, GOLDEN = Math.PI * (3 - Math.sqrt(5));
  var base = new Array(N);
  for (var i = 0; i < N; i++) {
    var r = Math.sqrt((i + 0.5) / N), th = i * GOLDEN;
    base[i] = { x: r * Math.cos(th), y: r * Math.sin(th), r2: r * r };
  }
  var pts = base.map(function () { return { sx: 0, sy: 0, d: 0, h: 0, s: 1 }; });

  // Height of the sheet: a gentle dome with a groove (the fold) whose depth breathes.
  function height(p, depth) {
    var dx = p.x - 0.08 + 0.12 * p.y * p.y;
    var groove = Math.exp(-(dx * dx) / 0.018);
    return 0.18 * (1 - p.r2) - depth * groove * Math.sqrt(1 - p.r2);
  }

  var W = 0, H = 0, dpr = 1;
  function resize() {
    var rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(rect.width * dpr));
    H = Math.max(1, Math.round(rect.height * dpr));
    canvas.width = W; canvas.height = H;
  }

  function colors() {
    var cs = getComputedStyle(root);
    return { a: cs.getPropertyValue("--accent").trim(), b: cs.getPropertyValue("--accent-2").trim() };
  }
  var pal = colors();
  new MutationObserver(function () { pal = colors(); if (reduced) frame(0); })
    .observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  if (media.addEventListener) media.addEventListener("change", function () { pal = colors(); if (reduced) frame(0); });

  var pointerX = 0, pointerY = 0, tiltX = 0, tiltY = 0;
  var hero = canvas.closest(".hero") || canvas;
  hero.addEventListener("pointermove", function (e) {
    var b = hero.getBoundingClientRect();
    pointerX = ((e.clientX - b.left) / b.width - 0.5) * 2;
    pointerY = ((e.clientY - b.top) / b.height - 0.5) * 2;
  });
  hero.addEventListener("pointerleave", function () { pointerX = pointerY = 0; });

  function frame(t) {
    var sec = t / 1000;
    tiltX += (pointerX - tiltX) * 0.05;
    tiltY += (pointerY - tiltY) * 0.05;

    var phi = sec * 0.18 + 0.6 + tiltX * 0.5;
    var alpha = 1.05 + tiltY * 0.15;
    var depth = 0.34 + 0.12 * Math.sin(sec * 0.6);
    var cphi = Math.cos(phi), sphi = Math.sin(phi), ca = Math.cos(alpha), sa = Math.sin(alpha);
    var scale = Math.min(W, H) * 0.44, cx = W / 2, cy = H / 2;

    for (var i = 0; i < N; i++) {
      var p = base[i], q = pts[i];
      var z = height(p, depth);
      var x1 = p.x * cphi - p.y * sphi;
      var y1 = p.x * sphi + p.y * cphi;
      var y2 = y1 * ca - z * sa;          // depth (away from viewer)
      var z2 = y1 * sa + z * ca;          // screen up
      var f = 1 / (1 + 0.28 * y2);         // mild perspective
      q.sx = cx + scale * x1 * f;
      q.sy = cy - scale * z2 * f;
      q.d = y2; q.s = f; q.h = z;
    }
    pts.sort(function (u, v) { return v.d - u.d; });

    ctx.clearRect(0, 0, W, H);
    var rad = 1.55 * dpr;
    for (var j = 0; j < N; j++) {
      var q2 = pts[j];
      var inFold = q2.h < -0.06;
      ctx.globalAlpha = Math.max(0.12, Math.min(0.95, 0.55 - 0.45 * q2.d));
      ctx.fillStyle = inFold ? pal.b : pal.a;
      ctx.beginPath();
      ctx.arc(q2.sx, q2.sy, rad * q2.s, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  var running = false, visible = true;
  function loop(t) {
    if (!running) return;
    frame(t);
    requestAnimationFrame(loop);
  }
  function start() {
    if (reduced) { frame(4000); return; }
    if (!running && visible) { running = true; requestAnimationFrame(loop); }
  }

  resize();
  window.addEventListener("resize", function () { resize(); if (reduced || !running) frame(4000); });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start(); else running = false;
    }).observe(canvas);
  }
  start();
})();
