/* 3D darbar for the Chandoya Sahib planner. Reads state through window.CH, exposes window.CH3. */
(function () {
  const C = window.CH, T = window.THREE;
  if (!C || !T) return;
  const PI = Math.PI;
  let scene, camera, renderer, controls, cloth, shastar, lights = {}, box, running = false, failed = false, raf = 0;
  const texCache = {}, imgCache = {};
  let used = {};

  /* ---------- canvas embroidery ---------- */
  const mix = C.mix;
  function img(src) {
    if (!src) return null;
    let im = imgCache[src];
    if (!im) { im = imgCache[src] = new Image(); im.onload = () => { im._ok = true; api.update(); }; im.src = src; }
    return im._ok ? im : null;
  }
  function emboss(ctx, on, s) { ctx.shadowColor = on ? "rgba(0,0,0,.5)" : "transparent"; ctx.shadowBlur = on ? 2 * s : 0; ctx.shadowOffsetX = on ? 1.2 * s : 0; ctx.shadowOffsetY = on ? 1.4 * s : 0; }
  function star(ctx, x, y, r, n) { ctx.beginPath(); for (let i = 0; i < n; i++) { const t = i * 2 * PI / n; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); } ctx.stroke(); }
  function petals(ctx, x, y, r0, rx, ry, n, off) { for (let i = 0; i < n; i++) { ctx.save(); ctx.translate(x, y); ctx.rotate(i * 2 * PI / n + (off || 0)); ctx.beginPath(); ctx.ellipse(0, -r0, rx, ry, 0, 0, 2 * PI); ctx.fill(); ctx.stroke(); ctx.restore(); } }
  function dots(ctx, x, y, R, n, r, off) { for (let i = 0; i < n; i++) { const t = i * 2 * PI / n + (off || 0); ctx.beginPath(); ctx.arc(x + Math.cos(t) * R, y + Math.sin(t) * R, r, 0, 2 * PI); ctx.fill(); } }
  function pearl(ctx, x, y, r) { const g = ctx.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r); g.addColorStop(0, "#ffffff"); g.addColorStop(.6, "#f1ede2"); g.addColorStop(1, "#b9b2a0"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * PI); ctx.fill(); }
  function paisley(ctx, x, y, s, rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath(); ctx.moveTo(0, -s); ctx.bezierCurveTo(s * .95, -s, s, s * .35, 0, s * .62); ctx.bezierCurveTo(-s * .8, s * .8, -s * .9, -s * .1, -s * .2, -s * .3); ctx.bezierCurveTo(s * .2, -s * .45, s * .3, 0, 0, s * .1); ctx.fill(); ctx.stroke(); ctx.restore(); }
  function flower(ctx, x, y, r, n, P) { ctx.fillStyle = P.a; ctx.strokeStyle = P.ah; petals(ctx, x, y, r * .55, r * .2, r * .42, n); ctx.fillStyle = P.dk; ctx.beginPath(); ctx.arc(x, y, r * .2, 0, 2 * PI); ctx.fill(); ctx.fillStyle = P.ah; ctx.beginPath(); ctx.arc(x, y, r * .09, 0, 2 * PI); ctx.fill(); }

  function ground(ctx, W, H, g, P, ppf, k) {
    ctx.fillStyle = P.b; ctx.fillRect(0, 0, W, H);
    const ph = g.d === "photo" ? img(C.photoOf(k)) : null;
    if (ph) { const t = ppf * 1.6, c = document.createElement("canvas"); c.width = c.height = Math.max(64, Math.round(t)); c.getContext("2d").drawImage(ph, 0, 0, c.width, c.height); ctx.fillStyle = ctx.createPattern(c, "repeat"); ctx.fillRect(0, 0, W, H); }
    /* weave by fabric */
    if (g.f === "silk") { for (let y = 0; y < H; y += 2) { ctx.fillStyle = Math.random() < .5 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.035)"; ctx.fillRect(0, y, W, 1); } }
    else if (g.f === "satin") { const gr = ctx.createLinearGradient(0, 0, W, H); for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, i % 2 ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.08)"); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
    else if (g.f === "brocade") { const t = ppf * .16; ctx.strokeStyle = P.lt; ctx.globalAlpha = .22; ctx.lineWidth = Math.max(1, t * .08); ctx.beginPath(); for (let x = -H; x < W + H; x += t) { ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.moveTo(x + H, 0); ctx.lineTo(x, H); } ctx.stroke(); ctx.globalAlpha = 1; }
    else { for (let i = 0; i < W * H / 900; i++) { ctx.fillStyle = Math.random() < .5 ? "rgba(0,0,0,.05)" : "rgba(255,255,255,.03)"; const r = 2 + Math.random() * ppf * .06; ctx.beginPath(); ctx.arc(Math.random() * W, Math.random() * H, r, 0, 2 * PI); ctx.fill(); } }
    return !!ph;
  }
  function butis(ctx, W, H, g, P, ppf, x) {
    const t = ppf * .62 / x.den, s = t / 100;
    ctx.lineCap = "round";
    const cols = Math.ceil(W / t) + 1, rows = Math.ceil(H / t) + 1, ox = (W - (cols - 1) * t) / 2, oy = (H - (rows - 1) * t) / 2;
    emboss(ctx, true, Math.max(.6, s));
    if (g.d === "jaal" || g.d === "heavy" || g.d === "kairijaal") { ctx.strokeStyle = P.a; ctx.lineWidth = 3 * s; ctx.beginPath(); for (let i = -rows; i < cols + rows; i++) { ctx.moveTo(ox + i * t, oy - t); ctx.lineTo(ox + (i + rows + 1) * t, oy + rows * t); ctx.moveTo(ox + i * t, oy - t); ctx.lineTo(ox + (i - rows - 1) * t, oy + rows * t); } ctx.stroke(); }
    if (g.d === "lehria" || g.d === "bel") { ctx.strokeStyle = P.a; ctx.lineWidth = (g.d === "bel" ? 2.6 : 2) * s; const amp = t * .22, stepY = g.d === "bel" ? t : t / 2; for (let Y = oy - t; Y < H + t; Y += stepY) { ctx.beginPath(); for (let X = -t; X <= W + t; X += t / 12) { const y = Y + amp * Math.sin((X - ox) / t * PI); X === -t ? ctx.moveTo(X, y) : ctx.lineTo(X, y); } ctx.stroke(); } }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const X = ox + c * t, Y = oy + r * t, alt = (r + c) % 2;
      ctx.fillStyle = P.a; ctx.strokeStyle = P.ah; ctx.lineWidth = 1.2 * s;
      if (g.d === "plain") { ctx.beginPath(); ctx.arc(X, Y, 2.2 * s, 0, 2 * PI); ctx.fill(); }
      else if (g.d === "sitara" || g.d === "photo") { if (alt) { ctx.strokeStyle = P.a; ctx.lineWidth = 3.2 * s; star(ctx, X, Y, 24 * s, 8); ctx.lineWidth = 1.6 * s; star(ctx, X, Y, 15 * s, 16); ctx.beginPath(); ctx.arc(X, Y, 6 * s, 0, 2 * PI); ctx.fill(); ctx.fillStyle = P.dk; ctx.beginPath(); ctx.arc(X, Y, 2.4 * s, 0, 2 * PI); ctx.fill(); } else { ctx.strokeStyle = P.a; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.arc(X, Y, 10 * s, 0, 2 * PI); ctx.stroke(); ctx.fillStyle = P.lt; ctx.beginPath(); ctx.arc(X, Y, 6 * s, 0, 2 * PI); ctx.fill(); ctx.fillStyle = P.dk; ctx.beginPath(); ctx.arc(X, Y, 2.5 * s, 0, 2 * PI); ctx.fill(); } ctx.fillStyle = P.a; dots(ctx, X, Y, 40 * s, 4, 2 * s, PI / 4); }
      else if (g.d === "buti") { paisley(ctx, X, Y, 26 * s, alt ? .5 : -.5); ctx.fillStyle = P.dk; ctx.beginPath(); ctx.arc(X, Y + 6 * s, 5 * s, 0, 2 * PI); ctx.fill(); ctx.fillStyle = P.a; dots(ctx, X, Y, 42 * s, 4, 2.2 * s, PI / 4); }
      else if (g.d === "jaal") { ctx.beginPath(); ctx.arc(X, Y, 6 * s, 0, 2 * PI); ctx.fill(); flower(ctx, X + t / 2, Y, 15 * s, 6, P); }
      else if (g.d === "tare") { ctx.strokeStyle = P.a; ctx.lineWidth = 2.4 * s; star(ctx, X, Y, 13 * s, 6); star(ctx, X + t / 2, Y + t / 2, 9 * s, 6); ctx.beginPath(); ctx.arc(X, Y, 3 * s, 0, 2 * PI); ctx.fill(); dots(ctx, X + t / 2, Y, 0, 1, 1.8 * s); }
      else if (g.d === "chhote") { flower(ctx, X, Y, 15 * s, 5, P); flower(ctx, X + t / 2, Y + t / 2, 11 * s, 5, P); ctx.fillStyle = P.a; dots(ctx, X + t / 2, Y, 0, 1, 2 * s); }
      else if (g.d === "kairijaal") { ctx.beginPath(); ctx.arc(X, Y, 5 * s, 0, 2 * PI); ctx.fill(); paisley(ctx, X + t / 2, Y, 19 * s, alt ? .45 : -.45); ctx.fillStyle = P.dk; ctx.beginPath(); ctx.arc(X + t / 2, Y + 4 * s, 3.4 * s, 0, 2 * PI); ctx.fill(); }
      else if (g.d === "lehria") { if (alt) { ctx.beginPath(); ctx.arc(X + t / 2, Y, 3.2 * s, 0, 2 * PI); ctx.fill(); } else flower(ctx, X + t / 2, Y + t / 4, 8 * s, 5, P); }
      else if (g.d === "bel") { const up = c % 2 ? -1 : 1, amp = t * .22; flower(ctx, X + t / 2, Y + up * amp, 14 * s, 6, P); ctx.fillStyle = P.a; ctx.strokeStyle = P.ah; [-1, 1].forEach(q => { ctx.save(); ctx.translate(X + q * 9 * s, Y - q * up * 9 * s); ctx.rotate(q * .9); ctx.beginPath(); ctx.ellipse(0, 0, 5 * s, 12 * s, 0, 0, 2 * PI); ctx.fill(); ctx.stroke(); ctx.restore(); }); }
      else if (g.d === "phull") { flower(ctx, X, Y, alt ? 34 * s : 22 * s, 8, P); ctx.fillStyle = P.a; dots(ctx, X, Y, 44 * s, 8, 1.8 * s); }
      else { flower(ctx, X, Y, 30 * s, 8, P); flower(ctx, X + t / 2, Y, 14 * s, 6, P); ctx.fillStyle = P.a; dots(ctx, X, Y, 40 * s, 12, 1.8 * s); }
      if (g.w === "moti" && alt) pearl(ctx, X + t / 2, Y + t / 2, 3.4 * s);
    }
    emboss(ctx, false);
  }
  function border(ctx, W, H, g, P, bw) {
    if (bw < 3) return;
    const band = g.m >= 0 ? P.mc : P.dk;
    ctx.fillStyle = band; ctx.fillRect(0, 0, W, bw); ctx.fillRect(0, H - bw, W, bw); ctx.fillRect(0, 0, bw, H); ctx.fillRect(W - bw, 0, bw, H);
    emboss(ctx, true, Math.max(.6, bw / 60));
    ctx.strokeStyle = P.a; ctx.lineWidth = bw * .09;
    ctx.strokeRect(bw * .08, bw * .08, W - bw * .16, H - bw * .16); ctx.strokeRect(bw * .95, bw * .95, W - bw * 1.9, H - bw * 1.9);
    if (g.w === "gota") { ctx.lineWidth = bw * .2; ctx.strokeStyle = P.a; ctx.strokeRect(bw * 1.2, bw * 1.2, W - bw * 2.4, H - bw * 2.4); ctx.lineWidth = bw * .03; ctx.strokeStyle = P.ah; ctx.strokeRect(bw * 1.2, bw * 1.2, W - bw * 2.4, H - bw * 2.4); }
    const unit = (len) => len / Math.max(1, Math.round(len / (bw * .9)));
    const cell = (x, y, horiz, i, flip, u) => {
      ctx.save(); ctx.translate(x, y); if (!horiz) ctx.rotate(PI / 2); if (flip) ctx.scale(1, -1); const s = bw / 100, U = u / s, bd = g.bd || "heera", sg = i % 2 ? -1 : 1; ctx.scale(s, s);
      ctx.fillStyle = P.a; ctx.strokeStyle = P.ah; ctx.lineWidth = 1.5; ctx.lineCap = "round";
      if (bd === "vel") { ctx.strokeStyle = P.a; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-U / 2, 0); ctx.quadraticCurveTo(0, sg * 56, U / 2, 0); ctx.stroke(); ctx.strokeStyle = P.ah; ctx.lineWidth = 1.2; ctx.save(); ctx.translate(-U / 4, sg * 6); ctx.rotate(sg * .7); ctx.beginPath(); ctx.ellipse(0, 0, 8, 18, 0, 0, 2 * PI); ctx.fill(); ctx.stroke(); ctx.restore(); petals(ctx, 0, -sg * 14, 9, 4, 8, 5); ctx.fillStyle = band; ctx.beginPath(); ctx.arc(0, -sg * 14, 3.5, 0, 2 * PI); ctx.fill(); ctx.fillStyle = P.a; ctx.beginPath(); ctx.arc(U / 2, 0, 5, 0, 2 * PI); ctx.fill(); }
      else if (bd === "kairi") { paisley(ctx, 0, 0, 30, sg * .5); ctx.fillStyle = band; ctx.beginPath(); ctx.arc(0, 7, 6, 0, 2 * PI); ctx.fill(); ctx.fillStyle = P.a; ctx.beginPath(); ctx.arc(U / 2, -24, 4, 0, 2 * PI); ctx.arc(U / 2, 24, 4, 0, 2 * PI); ctx.fill(); ctx.beginPath(); ctx.arc(U / 2, 0, 6, 0, 2 * PI); ctx.fill(); }
      else if (bd === "mehrab") { ctx.strokeStyle = P.a; ctx.lineWidth = 6; const h = U / 2 - 5; ctx.beginPath(); ctx.moveTo(-h, 40); ctx.lineTo(-h, -4); ctx.quadraticCurveTo(-h, -34, 0, -42); ctx.quadraticCurveTo(h, -34, h, -4); ctx.lineTo(h, 40); ctx.stroke(); ctx.strokeStyle = P.ah; ctx.lineWidth = 1.2; petals(ctx, 0, 6, 11, 4.5, 10, 6); ctx.fillStyle = band; ctx.beginPath(); ctx.arc(0, 6, 4, 0, 2 * PI); ctx.fill(); ctx.fillStyle = P.a; ctx.beginPath(); ctx.arc(0, -24, 3.5, 0, 2 * PI); ctx.fill(); }
      else if (bd === "dohri") { ctx.strokeStyle = P.a; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-U / 2, -30); ctx.lineTo(U / 2, -30); ctx.moveTo(-U / 2, 30); ctx.lineTo(U / 2, 30); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 10, 0, 2 * PI); ctx.fill(); [-1, 1].forEach(q => { ctx.beginPath(); ctx.moveTo(q * U / 4, -9); ctx.lineTo(q * U / 4 + 7, 0); ctx.lineTo(q * U / 4, 9); ctx.lineTo(q * U / 4 - 7, 0); ctx.closePath(); ctx.fill(); }); ctx.beginPath(); ctx.arc(U / 2, 0, 4, 0, 2 * PI); ctx.fill(); ctx.fillStyle = band; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 2 * PI); ctx.fill(); }
      else { ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(26, 0); ctx.lineTo(0, 30); ctx.lineTo(-26, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = band; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 2 * PI); ctx.fill(); ctx.fillStyle = P.ah; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 2 * PI); ctx.fill(); ctx.fillStyle = P.a; petals(ctx, 44, 0, 10, 4, 9, 4, PI / 4); }
      if (g.w === "moti") pearl(ctx, U / 2, 0, 5);
      ctx.restore();
    };
    let u = unit(W - 2 * bw), i = 0; for (let x = bw + u / 2; x < W - bw; x += u, i++) { cell(x, bw / 2, true, i, false, u); cell(x, H - bw / 2, true, i, true, u); }
    u = unit(H - 2 * bw); i = 0; for (let y = bw + u / 2; y < H - bw; y += u, i++) { cell(bw / 2, y, false, i, true, u); cell(W - bw / 2, y, false, i, false, u); }
    /* inner scallop row */
    ctx.strokeStyle = P.a; ctx.lineWidth = bw * .05; const sr = bw * .22;
    ctx.beginPath(); for (let x = bw + sr; x < W - bw; x += sr * 2) { ctx.moveTo(x + sr, bw * 1.02); ctx.arc(x, bw * 1.02, sr, 0, PI); ctx.moveTo(x - sr, H - bw * 1.02); ctx.arc(x, H - bw * 1.02, sr, PI, 2 * PI); }
    for (let y = bw + sr; y < H - bw; y += sr * 2) { ctx.moveTo(bw * 1.02, y - sr); ctx.arc(bw * 1.02, y, sr, -PI / 2, PI / 2); ctx.moveTo(W - bw * 1.02, y + sr); ctx.arc(W - bw * 1.02, y, sr, PI / 2, PI * 1.5); } ctx.stroke();
    emboss(ctx, false);
  }
  function khanda(ctx, cx, cy, r, col) {
    ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = "round";
    ctx.lineWidth = .1 * r; ctx.beginPath(); ctx.arc(0, -.05 * r, .42 * r, 0, 2 * PI); ctx.stroke();
    [-1, 1].forEach(q => { ctx.beginPath(); ctx.moveTo(q * .12 * r, .78 * r); ctx.quadraticCurveTo(q * 1.2 * r, .45 * r, q * .66 * r, -.7 * r); ctx.quadraticCurveTo(q * .86 * r, .3 * r, q * .05 * r, .6 * r); ctx.closePath(); ctx.fill(); ctx.lineWidth = .07 * r; ctx.beginPath(); ctx.moveTo(q * .02 * r, .6 * r); ctx.lineTo(q * .2 * r, .88 * r); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(.1 * r, -.8 * r); ctx.lineTo(.08 * r, .42 * r); ctx.lineTo(-.08 * r, .42 * r); ctx.lineTo(-.1 * r, -.8 * r); ctx.closePath(); ctx.fill();
    ctx.fillRect(-.2 * r, .42 * r, .4 * r, .07 * r); ctx.fillRect(-.04 * r, .49 * r, .08 * r, .26 * r); ctx.beginPath(); ctx.arc(0, .8 * r, .07 * r, 0, 2 * PI); ctx.fill();
    ctx.restore();
  }
  function medallion(ctx, cx, cy, R, g, P, plain) {
    if (g.m < 0 || R < 6) return;
    const s = R / 100, md = g.md || "kamal", em = plain ? "none" : (g.em || "none"); emboss(ctx, true, Math.max(.6, s));
    const ma = g.a === g.m ? P.dk : P.a, mh = g.a === g.m ? P.b : P.ah;
    ctx.fillStyle = P.mc; ctx.strokeStyle = P.a; ctx.lineWidth = 3 * s; let k = 1;
    const disc = r => { emboss(ctx, false); ctx.fillStyle = P.mc; ctx.beginPath(); ctx.arc(cx, cy, r * s, 0, 2 * PI); ctx.fill(); emboss(ctx, true, Math.max(.6, s)); };
    if (md === "suraj") { k = .66; for (let i = 0; i < 24; i++) { const t = i * PI / 12, L = (i % 2 ? 84 : 100) * s, c = Math.cos(t), n = Math.sin(t), w = 9 * s, b = 56 * s; ctx.beginPath(); ctx.moveTo(cx + c * b - n * w, cy + n * b + c * w); ctx.lineTo(cx + c * L, cy + n * L); ctx.lineTo(cx + c * b + n * w, cy + n * b - c * w); ctx.closePath(); ctx.fill(); ctx.stroke(); } disc(62); ctx.strokeStyle = ma; ctx.beginPath(); ctx.arc(cx, cy, 60 * s, 0, 2 * PI); ctx.stroke(); }
    else if (md === "tara") { k = .68; const st = (ro, ri) => { ctx.beginPath(); for (let i = 0; i < 16; i++) { const t = i * PI / 8 - PI / 2, r = (i % 2 ? ri : ro) * s; i ? ctx.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r) : ctx.moveTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r); } ctx.closePath(); }; st(100, 76); ctx.fill(); ctx.stroke(); ctx.strokeStyle = ma; ctx.lineWidth = 1.6 * s; st(90, 68); ctx.stroke(); ctx.fillStyle = ma; for (let i = 0; i < 8; i++) { const t = i * PI / 4 - PI / 2; ctx.beginPath(); ctx.arc(cx + Math.cos(t) * 84 * s, cy + Math.sin(t) * 84 * s, 3.2 * s, 0, 2 * PI); ctx.fill(); } }
    else if (md === "shamsa") { k = .7; for (let i = 0; i < 16; i++) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(i * PI / 8); ctx.beginPath(); ctx.moveTo(0, -58 * s); ctx.quadraticCurveTo(24 * s, -80 * s, 0, -104 * s); ctx.quadraticCurveTo(-24 * s, -80 * s, 0, -58 * s); ctx.fill(); ctx.stroke(); ctx.fillStyle = ma; ctx.beginPath(); ctx.arc(0, -82 * s, 3.4 * s, 0, 2 * PI); ctx.fill(); ctx.fillStyle = P.mc; ctx.restore(); } disc(66); ctx.strokeStyle = ma; ctx.beginPath(); ctx.arc(cx, cy, 64 * s, 0, 2 * PI); ctx.stroke(); }
    else if (md === "chakkar") { k = .42; ctx.beginPath(); ctx.arc(cx, cy, 100 * s, 0, 2 * PI); ctx.arc(cx, cy, 62 * s, 0, 2 * PI, true); ctx.fill("evenodd"); ctx.beginPath(); ctx.arc(cx, cy, 100 * s, 0, 2 * PI); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, 62 * s, 0, 2 * PI); ctx.stroke(); for (let i = 0; i < 16; i++) { const t = i * PI / 8, x = cx + Math.cos(t) * 81 * s, y = cy + Math.sin(t) * 81 * s; ctx.fillStyle = ma; ctx.strokeStyle = mh; ctx.lineWidth = .8 * s; petals(ctx, x, y, 8 * s, 3.4 * s, 7 * s, 6); ctx.fillStyle = P.md; ctx.beginPath(); ctx.arc(x, y, 3 * s, 0, 2 * PI); ctx.fill(); } ctx.strokeStyle = P.a; ctx.lineWidth = 3 * s; disc(34); ctx.beginPath(); ctx.arc(cx, cy, 34 * s, 0, 2 * PI); ctx.stroke(); }
    else {
      for (let i = 0; i < 12; i++) { const t = i * PI / 6; ctx.beginPath(); ctx.arc(cx + Math.cos(t) * 80 * s, cy + Math.sin(t) * 80 * s, 26 * s, 0, 2 * PI); ctx.fill(); ctx.stroke(); }
      disc(86); ctx.strokeStyle = ma; ctx.fillStyle = ma;
      ctx.lineWidth = 2.2 * s; ctx.setLineDash([5 * s, 4 * s]); ctx.beginPath(); ctx.arc(cx, cy, 82 * s, 0, 2 * PI); ctx.stroke(); ctx.setLineDash([]);
      for (let i = 0; i < 12; i++) { const t = i * PI / 6; const x = cx + Math.cos(t) * 82 * s, y = cy + Math.sin(t) * 82 * s; ctx.strokeStyle = mh; ctx.lineWidth = .8 * s; petals(ctx, x, y, 8 * s, 3.4 * s, 7 * s, 6); ctx.beginPath(); ctx.arc(x, y, 3 * s, 0, 2 * PI); ctx.fill(); }
    }
    const z = s * k; ctx.strokeStyle = ma; ctx.fillStyle = ma;
    dots(ctx, cx, cy, 66 * z, 36, 1.8 * z);
    ctx.strokeStyle = mh; ctx.lineWidth = 1.2 * z; petals(ctx, cx, cy, 46 * z, 6.5 * z, 17 * z, 16);
    ctx.lineWidth = 2 * z; ctx.strokeStyle = ma; ctx.beginPath(); ctx.arc(cx, cy, 64 * z, 0, 2 * PI); ctx.stroke();
    ctx.lineWidth = 1.4 * z; for (let i = 0; i < 16; i++) { const t = i * PI / 8 + PI / 16; ctx.beginPath(); ctx.arc(cx + Math.cos(t) * 54 * z, cy + Math.sin(t) * 54 * z, 6 * z, t - 2, t + 2); ctx.stroke(); }
    if (em === "khanda") { ctx.fillStyle = P.md; ctx.beginPath(); ctx.arc(cx, cy, 44 * z, 0, 2 * PI); ctx.fill(); ctx.stroke(); khanda(ctx, cx, cy, 36 * z, ma); }
    else if (em === "phull") { ctx.fillStyle = P.md; ctx.beginPath(); ctx.arc(cx, cy, 36 * z, 0, 2 * PI); ctx.fill(); ctx.stroke(); ctx.fillStyle = ma; ctx.strokeStyle = mh; ctx.lineWidth = 1 * z; petals(ctx, cx, cy, 18 * z, 6 * z, 14 * z, 10); petals(ctx, cx, cy, 9 * z, 3.4 * z, 7 * z, 6, PI / 6); ctx.fillStyle = P.md; ctx.beginPath(); ctx.arc(cx, cy, 4 * z, 0, 2 * PI); ctx.fill(); }
    else { ctx.fillStyle = P.md; ctx.beginPath(); ctx.arc(cx, cy, 28 * z, 0, 2 * PI); ctx.fill(); ctx.stroke(); ctx.fillStyle = ma; ctx.strokeStyle = mh; ctx.lineWidth = 1 * z; petals(ctx, cx, cy, 15 * z, 4.5 * z, 10 * z, 8, PI / 8); dots(ctx, cx, cy, 24 * z, 16, 1.4 * z); ctx.beginPath(); ctx.arc(cx, cy, 6 * z, 0, 2 * PI); ctx.fill(); }
    if (g.w === "moti") { for (let i = 0; i < 24; i++) { const t = i * PI / 12; pearl(ctx, cx + Math.cos(t) * 73 * z, cy + Math.sin(t) * 73 * z, 2.6 * z); } if (em === "none") pearl(ctx, cx, cy, 4.5 * z); }
    emboss(ctx, false);
  }
  function corners(ctx, W, H, bw, r, g, P) {
    const cn = g.cn || "med"; if (cn === "none" || r < 6) return;
    ctx.save(); ctx.beginPath(); ctx.rect(bw, bw, W - 2 * bw, H - 2 * bw); ctx.clip();
    [[bw, bw, 1, 1], [W - bw, bw, -1, 1], [bw, H - bw, 1, -1], [W - bw, H - bw, -1, -1]].forEach(p => {
      if (cn === "med") { medallion(ctx, p[0], p[1], r, g, P, true); return; }
      emboss(ctx, true, Math.max(.6, r / 100)); const d = r * .5, X = p[0] + p[2] * d, Y = p[1] + p[3] * d, rot = Math.atan2(p[2], -p[3]);
      ctx.fillStyle = P.a; ctx.strokeStyle = P.ah; ctx.lineWidth = Math.max(1, r * .012);
      if (cn === "kairi") { paisley(ctx, X, Y, r * .46, rot); ctx.fillStyle = g.m >= 0 ? P.mc : P.dk; paisley(ctx, X, Y, r * .3, rot); ctx.fillStyle = P.a; dots(ctx, X, Y, r * .62, 10, r * .025, rot); flower(ctx, X + p[2] * r * .05, Y + p[3] * r * .05, r * .13, 6, P); }
      else { flower(ctx, X, Y, r * .36, 8, P); flower(ctx, p[0] + p[2] * r * .95, p[1] + p[3] * r * .22, r * .2, 6, P); flower(ctx, p[0] + p[2] * r * .22, p[1] + p[3] * r * .95, r * .2, 6, P); ctx.fillStyle = P.a; ctx.strokeStyle = P.ah; [[.62, .2, .5], [.2, .62, -.5], [.92, .62, 0], [.62, .92, 0]].forEach(q => { ctx.save(); ctx.translate(p[0] + p[2] * r * q[0], p[1] + p[3] * r * q[1]); ctx.rotate(rot + q[2]); ctx.beginPath(); ctx.ellipse(0, 0, r * .045, r * .12, 0, 0, 2 * PI); ctx.fill(); ctx.stroke(); ctx.restore(); }); dots(ctx, X, Y, r * .5, 12, r * .02); }
      emboss(ctx, false);
    });
    ctx.restore();
  }
  function pal(g) { const b = C.hex(g.c), a = C.hex(g.a), mc = g.m >= 0 ? C.hex(g.m) : mix(b, "#000000", .3); return { b, a, ah: mix(a, "#ffffff", .45), dk: mix(b, "#000000", .45), lt: mix(b, "#ffffff", .5), mc, md: mix(mc, "#000000", .25) }; }

  /* o: {ppf, bf (border ft), meds:[[u,v,rFt]], corners:rFt} */
  function clothTex(k, W, H, o) {
    const g = C.S.g[k], x = C.S.x, key = [k, W, H, JSON.stringify(g), g.d === "photo" ? (C.photoOf(k) || "").length + ":" + !!img(C.photoOf(k)) : "", x.bw, x.ms, x.den, o.extras ? [x.fr, x.ry, x.rn].join() : "", JSON.stringify(o)].join("|");
    used[key] = 1; if (texCache[key]) return texCache[key];
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const ctx = cv.getContext("2d"), P = pal(g);
    const isPhoto = ground(ctx, W, H, g, P, o.ppf, k);
    if (!isPhoto) butis(ctx, W, H, g, P, o.ppf, x);
    const bw = (o.bf || 0) * o.ppf * x.bw;
    if (o.corners) corners(ctx, W, H, bw, o.corners * o.ppf * x.ms, g, P);
    if (o.extras && o.meds) { const R = o.meds[0][2] * o.ppf * x.ms, cx = W / 2, cy = H / 2; emboss(ctx, true, 1.2); ctx.strokeStyle = P.a; ctx.fillStyle = P.a;
      if (x.fr) { const q = bw * 1.9; ctx.lineWidth = bw * .07; ctx.strokeRect(q, q, W - 2 * q, H - 2 * q); ctx.lineWidth = bw * .03; ctx.strokeRect(q + bw * .16, q + bw * .16, W - 2 * q - bw * .32, H - 2 * q - bw * .32); const st = bw * .5; for (let X = q + st; X < W - q; X += st) { dots(ctx, X, q + bw * .08, 0, 1, bw * .045); dots(ctx, X, H - q - bw * .08, 0, 1, bw * .045); } for (let Y = q + st; Y < H - q; Y += st) { dots(ctx, q + bw * .08, Y, 0, 1, bw * .045); dots(ctx, W - q - bw * .08, Y, 0, 1, bw * .045); } }
      if (x.ry && g.m >= 0) { ctx.lineCap = "round"; for (let i = 0; i < 48; i++) { const t = i * PI / 24, r1 = R * 1.1, r2 = R * (i % 2 ? 1.3 : 1.5); ctx.lineWidth = R * (i % 2 ? .01 : .016); ctx.beginPath(); ctx.moveTo(cx + Math.cos(t) * r1, cy + Math.sin(t) * r1); ctx.lineTo(cx + Math.cos(t) * r2, cy + Math.sin(t) * r2); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + Math.cos(t) * (r2 + R * .03), cy + Math.sin(t) * (r2 + R * .03), R * .016, 0, 2 * PI); ctx.fill(); } }
      emboss(ctx, false);
      if (x.rn > 0 && g.m >= 0) { const r = R * .3, D = Math.min(R * (x.ry ? 2.0 : 1.75), Math.min(W, H) / 2 - bw * 1.3 - r); for (let i = 0; i < x.rn; i++) { const t = i * 2 * PI / x.rn + PI / x.rn; medallion(ctx, cx + Math.cos(t) * D, cy + Math.sin(t) * D, r, g, P, true); } }
    }
    (o.meds || []).forEach((m, i) => medallion(ctx, m[0] * W, m[1] * H, m[2] * o.ppf * x.ms, g, P, !(o.extras && i === 0)));
    border(ctx, W, H, g, P, bw);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.userData = { cv };
    return texCache[key] = t;
  }
  function jhalarTex(g, x, tag) {
    const js = x.js || "gol", key = "jh|" + (tag || "") + JSON.stringify(g) + js; used[key] = 1; if (texCache[key]) return texCache[key];
    const W = 512, H = 512, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const ctx = cv.getContext("2d"), P = pal(g);
    const top = H * .26, n = 4, sr = W / n / 2, base = H - sr - 6;
    ctx.fillStyle = P.b; ctx.fillRect(0, top, W, base - top);
    for (let i = 0; i < n; i++) { ctx.beginPath(); if (js === "nok") { ctx.moveTo(i * 2 * sr, base); ctx.lineTo(sr + i * 2 * sr, base + sr); ctx.lineTo((i + 1) * 2 * sr, base); } else if (js === "sidhi") ctx.rect(i * 2 * sr, base, 2 * sr, sr * .3); else ctx.arc(sr + i * 2 * sr, base, sr, 0, PI); ctx.fill(); }
    for (let i = 0; i < 16; i++) { const gx = ctx.createLinearGradient(i * 32, 0, i * 32 + 32, 0); gx.addColorStop(0, "rgba(0,0,0,.28)"); gx.addColorStop(.5, "rgba(255,255,255,.16)"); gx.addColorStop(1, "rgba(0,0,0,.28)"); ctx.fillStyle = gx; ctx.globalCompositeOperation = "source-atop"; ctx.fillRect(i * 32, top, 32, H - top); }
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = P.mc; ctx.fillRect(0, 0, W, top);
    emboss(ctx, true, 1.5); ctx.strokeStyle = P.a; ctx.fillStyle = P.a; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(W, 8); ctx.moveTo(0, top - 4); ctx.lineTo(W, top - 4); ctx.stroke();
    for (let i = 0; i < 8; i++) { const X = 32 + i * 64, Y = top / 2 + 2; ctx.beginPath(); ctx.moveTo(X, Y - 24); ctx.lineTo(X + 20, Y); ctx.lineTo(X, Y + 24); ctx.lineTo(X - 20, Y); ctx.closePath(); ctx.fill(); ctx.fillStyle = P.mc; ctx.beginPath(); ctx.arc(X, Y, 7, 0, 2 * PI); ctx.fill(); ctx.fillStyle = P.a; dots(ctx, X + 32, Y, 0, 1, 5); }
    ctx.lineWidth = 10; ctx.lineJoin = "round";
    if (js === "nok") { ctx.beginPath(); for (let i = 0; i < n; i++) { ctx.moveTo(i * 2 * sr + 4, base + 2); ctx.lineTo(sr + i * 2 * sr, base + sr - 8); ctx.lineTo((i + 1) * 2 * sr - 4, base + 2); } ctx.stroke(); }
    else if (js === "sidhi") { ctx.beginPath(); ctx.moveTo(0, base + sr * .3 - 6); ctx.lineTo(W, base + sr * .3 - 6); ctx.stroke(); emboss(ctx, false); ctx.lineWidth = 3; ctx.beginPath(); for (let X = 3; X < W; X += 7) { ctx.moveTo(X, base + sr * .3); ctx.lineTo(X, H - 2 - (X % 3) * 3); } ctx.stroke(); emboss(ctx, true, 1.5); }
    else { ctx.beginPath(); for (let i = 0; i < n; i++) { ctx.moveTo(i * 2 * sr, base); ctx.arc(sr + i * 2 * sr, base, sr - 5, PI, 0, true); } ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = P.ah; ctx.beginPath(); for (let i = 0; i < n; i++) { ctx.moveTo(i * 2 * sr + 14, base); ctx.arc(sr + i * 2 * sr, base, sr - 14, PI, 0, true); } ctx.stroke(); }
    for (let i = 0; i < n; i++) { flower(ctx, sr + i * 2 * sr, base - sr * (js === "gol" ? .15 : .55), sr * .42, 8, P); }
    emboss(ctx, false);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.wrapS = T.RepeatWrapping; t.anisotropy = 8; t.userData = { cv };
    return texCache[key] = t;
  }
  const FAB = { velvet: [.95, 0], silk: [.55, .08], satin: [.36, .12], brocade: [.6, .22] };
  function mat(k, tex, extra) {
    const g = C.S.g[k], f = FAB[g.f] || FAB.velvet;
    const m = new T.MeshStandardMaterial(Object.assign({ map: tex, bumpMap: tex, bumpScale: .012, roughness: f[0], metalness: f[1], side: T.DoubleSide }, extra || {}));
    return m;
  }

  /* ---------- geometry ---------- */
  function strip(prof, x0, x1, nx) {
    const L = [0]; for (let i = 1; i < prof.length; i++) L.push(L[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    const tot = L[L.length - 1], pos = [], uv = [], idx = [];
    for (let i = 0; i < prof.length; i++) for (let j = 0; j <= nx; j++) { pos.push(x0 + (x1 - x0) * j / nx, prof[i][1], prof[i][0]); uv.push(j / nx, 1 - L[i] / tot); }
    for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < nx; j++) { const a = i * (nx + 1) + j, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new T.BufferGeometry(); geo.setIndex(idx); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals(); return geo;
  }
  function smooth(prof, n) { /* Catmull-Rom through the profile for soft cloth folds */
    const c = new T.CatmullRomCurve3(prof.map(p => new T.Vector3(0, p[1], p[0])), false, "centripetal"); return c.getPoints(n).map(v => [v.z, v.y]);
  }
  function pleat(L, h, band, reps, amp) {
    const nx = Math.min(700, Math.max(8, Math.round(L * 16))), ys = [0, -band, -(band + (h - band) * .5), -h], am = [0, 0, amp * .7, amp], pos = [], uv = [], idx = [];
    for (let i = 0; i < ys.length; i++) for (let j = 0; j <= nx; j++) { const x = -L / 2 + L * j / nx; pos.push(x, ys[i], am[i] * Math.sin(x * 2 * PI * 2.6)); uv.push(j / nx * reps, 1 + ys[i] / h); }
    for (let i = 0; i < ys.length - 1; i++) for (let j = 0; j < nx; j++) { const a = i * (nx + 1) + j, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new T.BufferGeometry(); geo.setIndex(idx); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals(); return geo;
  }
  function add(parent, geo, material, k, shadow) { const m = new T.Mesh(geo, material); if (k) m.userData.g = k; m.castShadow = !!shadow; m.receiveShadow = true; parent.add(m); return m; }
  const std = (color, rough, metal) => new T.MeshStandardMaterial({ color, roughness: rough == null ? .7 : rough, metalness: metal || 0 });

  const PXS = [-3.15, 0, 3.15], PT = 1.5, PH = 1.5, PTOP = PT + PH, ZB = -4.7, ZF = -2.2;
  const HUMP = [[-4.62, PTOP + .02], [-4.5, PTOP + .42], [-4.05, PTOP + .72], [-3.45, PTOP + .8], [-2.9, PTOP + .72], [-2.45, PTOP + .42], [ZF, PTOP + .04]];

  function buildStatic() {
    const marble = document.createElement("canvas"); marble.width = marble.height = 512; let c = marble.getContext("2d"); c.fillStyle = "#f3f0e8"; c.fillRect(0, 0, 512, 512); c.strokeStyle = "rgba(120,110,90,.35)"; c.lineWidth = 2; c.strokeRect(0, 0, 512, 512); for (let i = 0; i < 14; i++) { c.strokeStyle = "rgba(150,150,160,.12)"; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); let x = Math.random() * 512, y = Math.random() * 512; c.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (Math.random() - .5) * 180; y += (Math.random() - .5) * 180; c.lineTo(x, y); } c.stroke(); }
    const mt = new T.CanvasTexture(marble); mt.wrapS = mt.wrapT = T.RepeatWrapping; mt.repeat.set(12, 12); mt.encoding = T.sRGBEncoding;
    const floor = add(scene, new T.PlaneGeometry(70, 70), new T.MeshStandardMaterial({ map: mt, roughness: .35, metalness: .05 })); floor.rotation.x = -PI / 2;
    const wall = document.createElement("canvas"); wall.width = 1024; wall.height = 512; c = wall.getContext("2d"); c.fillStyle = "#f6f4ee"; c.fillRect(0, 0, 1024, 512);
    const arch = (x, w, h, fill) => { c.fillStyle = fill; c.beginPath(); c.moveTo(x - w / 2, 512); c.lineTo(x - w / 2, 512 - h + w / 2); c.quadraticCurveTo(x - w / 2, 512 - h, x, 512 - h - w * .12); c.quadraticCurveTo(x + w / 2, 512 - h, x + w / 2, 512 - h + w / 2); c.lineTo(x + w / 2, 512); c.closePath(); c.fill(); c.strokeStyle = "#c9a13b"; c.lineWidth = 4; c.stroke(); };
    arch(512, 250, 330, "#e9e4d6"); arch(512, 150, 250, "#5a3418"); c.strokeStyle = "#3d2210"; c.lineWidth = 3; c.beginPath(); c.moveTo(512, 512); c.lineTo(512, 290); c.stroke();
    [170, 854].forEach(x => arch(x, 200, 300, "#eeeae0"));
    c.strokeStyle = "rgba(201,161,59,.6)"; c.lineWidth = 3; c.strokeRect(0, 40, 1024, 6);
    const wt = new T.CanvasTexture(wall); wt.encoding = T.sRGBEncoding;
    const w = add(scene, new T.PlaneGeometry(44, 18), new T.MeshStandardMaterial({ map: wt, roughness: .8 })); w.position.set(0, 9, -9);
    const white = std(0xf7f5ef, .4);
    const bx = (sx, sy, sz, x, y, z, m) => { const b = add(scene, new T.BoxGeometry(sx, sy, sz), m || white, null, true); b.position.set(x, y, z); return b; };
    bx(13.2, .15, 12.4, 0, .075, .6); bx(11.2, 1.5, 5.4, 0, .75, -2.7); bx(11.2, 1.0, .8, 0, .5, .4); bx(11.2, .5, .8, 0, .25, 1.2);
    const runner = add(scene, new T.PlaneGeometry(2.4, 12), std(0x8f2230, .9)); runner.rotation.x = -PI / 2; runner.position.set(0, .01, 13);
    /* palangs */
    const wood = std(0x6e451f, .55), woodL = std(0x8a5a2b, .5);
    PXS.forEach(cx => {
      bx(3.0, .14, 2.5, cx, PTOP - .07, (ZB + ZF) / 2, wood);
      [[-1.42, ZB + .1], [1.42, ZB + .1], [-1.42, ZF - .1], [1.42, ZF - .1]].forEach(p => { const l = add(scene, new T.CylinderGeometry(.09, .07, PH, 12), wood, null, true); l.position.set(cx + p[0], PT + PH / 2, p[1]); const k = add(scene, new T.SphereGeometry(.12, 14, 10), woodL, null, true); k.position.set(cx + p[0], PTOP + .12, p[1]); const k2 = add(scene, new T.SphereGeometry(.11, 12, 8), woodL); k2.position.set(cx + p[0], PT + PH * .45, p[1]); });
    });
    /* chaur sahib */
    [-5.05, 5.05].forEach(x => { const st = add(scene, new T.CylinderGeometry(.05, .07, 2.0, 10), wood, null, true); st.position.set(x, PT + 1.0, -3.4); const fl = add(scene, new T.SphereGeometry(.4, 18, 14), std(0xfbfaf6, 1), null, true); fl.scale.set(1, 1.35, 1); fl.position.set(x, PT + 2.3, -3.4); const hd = add(scene, new T.CylinderGeometry(.06, .1, .3, 10), std(0xc9a13b, .35, .8)); hd.position.set(x, PT + 1.85, -3.4); });
    /* table */
    bx(2.2, .1, 1.4, -8.4, 2.35, -2.2, wood);[[-1, -.6], [1, -.6], [-1, .6], [1, .6]].forEach(p => bx(.12, 2.3, .12, -8.4 + p[0], 1.15, -2.2 + p[1], wood));
    /* shastar */
    shastar = new T.Group(); scene.add(shastar);
    const steel = std(0xcfd3da, .28, .9), dark = std(0x2e211b, .5, .3), brass = std(0xc9a13b, .35, .8);
    for (let i = 0; i < 17; i++) { const t = add(shastar, new T.TorusGeometry(.3, .022, 8, 36), steel, null, true); t.position.set(-4.8 + i * .6, .52, 1.72); t.rotation.x = -.22; }
    [-3.4, 3.4].forEach(x => { const d = add(shastar, new T.CylinderGeometry(.48, .48, .07, 28), dark, null, true); d.rotation.x = PI / 2 - .5; d.position.set(x, .62, 2.3);[[-.16, -.16], [.16, -.16], [-.16, .16], [.16, .16]].forEach(p => { const b = add(shastar, new T.SphereGeometry(.05, 10, 8), brass); b.position.set(x + p[0], .62 + p[1] * .85 + .03, 2.3 + .06 - p[1] * .4); }); });
    for (let i = 0; i < 11; i++) { const a = (i - 5) * .16, len = 2.6, s = add(shastar, new T.CylinderGeometry(.018, .018, len, 6), steel, null, true); s.rotation.z = PI / 2; s.rotation.y = PI / 2 - a; s.position.set(Math.sin(a) * 2.6, .21, 3.2 + Math.cos(a) * 1.6); const h = add(shastar, new T.SphereGeometry(.05, 8, 6), steel); h.scale.set(1, 1, 2.4); h.rotation.y = a; h.position.set(Math.sin(a) * (2.6 + len / 2), .21, 3.2 + Math.cos(a) * (1.6 + len / 2)); }
    const ch = add(shastar, new T.TorusGeometry(.55, .04, 8, 44), steel, null, true); ch.rotation.x = PI / 2; ch.position.set(0, .22, 3.3);
    /* lights */
    lights.hemi = new T.HemisphereLight(0xffffff, 0xe8e4da, .62); scene.add(lights.hemi);
    lights.dir = new T.DirectionalLight(0xfff2dd, .85); lights.dir.position.set(6, 8.2, 15); lights.dir.castShadow = true; lights.dir.shadow.mapSize.set(2048, 2048); const sc = lights.dir.shadow.camera; sc.left = -13; sc.right = 13; sc.top = 12; sc.bottom = -6; sc.near = 1; sc.far = 40; lights.dir.shadow.bias = -.0006; scene.add(lights.dir);
    lights.pt = new T.PointLight(0xfff6e8, .55, 30); lights.pt.position.set(0, 7.4, 0); scene.add(lights.pt);
    lights.up = new T.PointLight(0xffffff, .35, 26); lights.up.position.set(0, 3.2, 5); scene.add(lights.up);
  }

  function rebuild() {
    if (!scene) return;
    used = {};
    if (cloth) { cloth.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); }); scene.remove(cloth); }
    cloth = new T.Group(); scene.add(cloth);
    const S = C.S, x = S.x, night = S.mode === "night";
    /* chandoya */
    const cw = x.cw, cd = x.cd, cy = 9, cz = -.3;
    let tw = 2048, th = Math.round(2048 * cd / cw);
    const ct = clothTex("chandoya", tw, th, { ppf: tw / cw, bf: .85, meds: [[.5, .5, Math.min(cw, cd) * .27]], corners: Math.min(cw, cd) * .2, extras: 1 });
    const can = add(cloth, new T.PlaneGeometry(cw, cd), mat("chandoya", ct), "chandoya"); can.rotation.x = PI / 2; can.position.set(0, cy, cz);
    const jt = jhalarTex(S.g.chandoya, x), jl = x.jl, gC = S.g.chandoya, tasCol = gC.m >= 0 ? C.hex(gC.m) : C.hex(gC.a);
    const side = (L, px, pz, ry) => {
      const grp = new T.Group(); grp.position.set(px, cy, pz); grp.rotation.y = ry; cloth.add(grp);
      const reps = Math.max(1, Math.round(L / jl)), t = jt;
      add(grp, pleat(L, jl, jl * .26, reps, .09), mat("chandoya", t, { alphaTest: .5, bumpScale: .006 }), "chandoya", true);
      if (x.j2) { const g2 = Object.assign({}, gC, { c: gC.m >= 0 ? gC.m : gC.a, m: gC.c }), l2 = jl * .55, r2 = Math.max(1, Math.round(L / l2)), m2 = add(grp, pleat(L, l2, l2 * .26, r2, .06), mat("chandoya", jhalarTex(g2, x, "top"), { alphaTest: .5, bumpScale: .006 }), "chandoya", true); m2.position.z = .07; }
      if (x.tas) { const n = reps * 4, sg = new T.SphereGeometry(.055, 8, 6), cg = new T.ConeGeometry(.05, .2, 8), tm = new T.MeshStandardMaterial({ color: tasCol, roughness: .6 }), gm = new T.MeshStandardMaterial({ color: C.hex(gC.a), roughness: .35, metalness: .7 }); const a = new T.InstancedMesh(sg, gm, n), b = new T.InstancedMesh(cg, tm, n), M = new T.Matrix4(), M2 = new T.Matrix4().makeRotationX(PI); for (let i = 0; i < n; i++) { const X = -L / 2 + (i + .5) * L / n, Z = .09 * Math.sin(X * 2 * PI * 2.6); M.makeTranslation(X, -jl - .04, Z); a.setMatrixAt(i, M); M.makeTranslation(X, -jl - .2, Z).multiply(M2); b.setMatrixAt(i, M); } a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true; a.userData.g = b.userData.g = "chandoya"; grp.add(a); grp.add(b); }
    };
    side(cw, 0, cz + cd / 2, 0); side(cw, 0, cz - cd / 2, PI); side(cd, -cw / 2, cz, -PI / 2); side(cd, cw / 2, cz, PI / 2);
    /* pillars holding the canopy */
    const white = std(0xf7f5ef, .4);[[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(p => { const pl = add(cloth, new T.CylinderGeometry(.22, .26, cy, 20), white, null, true); pl.position.set(p[0] * (cw / 2 - .25), cy / 2, cz + p[1] * (cd / 2 - .25)); });
    /* chadar 2: top platform front and both stairs */
    const c2 = [[ZF, 1.52], [-.02, 1.52], [.02, 1.48], [.03, 1.03], [.78, 1.02], [.82, .98], [.83, .53], [1.58, .52], [1.62, .48], [1.63, .19]];
    tw = 2048; th = 980; add(cloth, strip(c2, -5.45, 5.45, 24), mat("chadar", clothTex("chadar", tw, th, { ppf: tw / 10.9, bf: .3, meds: [[.5, .22, .7], [.2, .22, .45], [.8, .22, .45]] })), "chadar");
    /* chadar 1: ground level with the shastar */
    const c1 = [[1.64, .18], [6.7, .18], [6.74, .14], [6.75, .02]];
    th = 830; add(cloth, strip(c1, -6.5, 6.5, 24), mat("chadar", clothTex("chadar", tw, th, { ppf: tw / 13, bf: .42, meds: [[.5, .52, 1.25]], corners: 1.0 })), "chadar");
    /* rumalas, palaks */
    const hump = smooth(HUMP, 28), rprof = hump.concat([[ZF + .03, PTOP - .1], [ZF + .04, PT + .08], [ZF + .1, PT + .045], [-.05, PT + .04], [0, PT - .12]]);
    const rw = 880, rh = 2048, rt = clothTex("rumala", rw, rh, { ppf: rw / 2.9, bf: .2, meds: [[.5, .2, .95], [.5, .8, .5]] });
    PXS.forEach((cx, i) => {
      add(cloth, strip(rprof, cx - 1.45, cx + 1.45, 14), mat("rumala", rt), "rumala", true);
      if (!night) [-1, 1].forEach(sd => { const sh = new T.Shape(); HUMP.forEach((p, j) => { const X = p[0], Y = p[1]; j ? sh.lineTo(X, Y) : sh.moveTo(X, Y); }); const sp = new T.Shape(smooth(HUMP, 24).map(p => new T.Vector2(p[0], p[1]))); const geo = new T.ShapeGeometry(sp), uv = geo.attributes.uv, pos = geo.attributes.position; for (let q = 0; q < uv.count; q++) uv.setXY(q, (pos.getX(q) - ZB) / (ZF - ZB), (pos.getY(q) - PTOP) / .82); const m = add(cloth, geo, mat("pgranth", clothTex("pgranth", 512, 256, { ppf: 512 / 2.5, bf: .12, meds: [[.5, .45, .26]] })), "pgranth"); m.rotation.y = -PI / 2; m.position.x = cx + sd * 1.47; });
      if (night) { const sp = smooth(HUMP.map(p => [p[0] * 1.0, p[1] + .06]), 28).concat([[ZF + .08, PTOP - .45]]); add(cloth, strip(sp, cx - 1.5, cx + 1.5, 14), mat("psukh", clothTex("psukh", 768, 900, { ppf: 768 / 3, bf: .18, meds: [[.5, .5, .8]] })), "psukh", true); }
      if (i !== 1) { const sd = i ? 1 : -1, m = add(cloth, new T.PlaneGeometry(ZF - ZB, PH), mat("pside", clothTex("pside", 768, 460, { ppf: 768 / 2.5, bf: .16, meds: [[.5, .5, .42]] })), "pside", true); m.rotation.y = sd * PI / 2; m.position.set(cx + sd * 1.53, PT + PH / 2, (ZB + ZF) / 2); }
    });
    /* mez posh */
    const top = mat("mez", clothTex("mez", 768, 490, { ppf: 768 / 2.3, bf: .16, meds: [[.5, .5, .5]] })), sk = mat("mez", clothTex("mez", 768, 340, { ppf: 768 / 2.3, bf: .16, meds: [[.5, .5, .3]] }));
    const mz = add(cloth, new T.BoxGeometry(2.32, 1.05, 1.52), [sk, sk, top, sk, sk, sk], "mez", true); mz.position.set(-8.4, 2.42 - .525, -2.2);
    /* purge textures no longer used */
    Object.keys(texCache).forEach(k => { if (!used[k]) { texCache[k].dispose(); delete texCache[k]; } });
    shastar.visible = !!x.sh;
    const li = x.li;
    lights.hemi.intensity = (night ? .2 : .62) * li; lights.dir.intensity = (night ? .1 : .5) * li; lights.pt.intensity = (night ? .9 : .3) * li; lights.up.intensity = (night ? .25 : .5) * li;
    scene.background = new T.Color(night ? 0x0a0e24 : 0xeeeae0);
    if (C.onBuilt) try { C.onBuilt(); } catch (e) { console.error(e); }
    if (controls) controls.autoRotate = !!x.rot;
  }

  const CAMS = { front: [[0, 5.2, 22.5], [0, 4.5, -1]], under: [[0, 1.0, 8.5], [0, 9, -1]], side: [[17, 5.5, 9], [0, 3.2, -1]], rumala: [[0, 5.4, 5.6], [0, 2.7, -2.8]], chadar: [[0, 5.5, 12.5], [0, .6, 2.6]], jhalar: [[0, 6.2, 9.5], [0, 8.6, 4.8]] };
  function cam(name) { const c = CAMS[name] || CAMS.front; if (!camera) return; camera.position.set(c[0][0], c[0][1], c[0][2]); controls && controls.target.set(c[1][0], c[1][1], c[1][2]); controls && controls.update(); }
  function size() { if (!renderer || !box) return; const w = box.clientWidth || 600, h = box.clientHeight || 420; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  function loop() { raf = 0; if (!running) return; controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); }
  function init() {
    box = document.getElementById("d3box"); if (!box) return;
    scene = new T.Scene(); camera = new T.PerspectiveCamera(40, 1.4, .1, 200);
    buildStatic(); rebuild();
    try { renderer = new T.WebGLRenderer({ antialias: true }); } catch (e) { failed = true; }
    if (failed || !renderer) {
      failed = true; const t = Object.keys(texCache).map(k => texCache[k]).find(t => t.userData.cv && t.userData.cv.width === 2048);
      const p = document.createElement("p"); p.className = "d3fail"; p.textContent = "ਇਸ ਜੰਤਰ 'ਤੇ 3D ਨਹੀਂ ਚੱਲ ਸਕਿਆ। ਹੇਠਾਂ ਚੰਦੋਆ ਸਾਹਿਬ ਦੀ ਕਢਾਈ ਦਾ ਨਮੂਨਾ ਹੈ।"; box.appendChild(p);
      if (t) { t.userData.cv.style.cssText = "width:100%;height:auto;display:block;border-radius:10px"; box.appendChild(t.userData.cv); box.style.aspectRatio = "auto"; }
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    box.appendChild(renderer.domElement); renderer.domElement.style.cssText = "width:100%;height:100%;display:block;touch-action:none";
    controls = new T.OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = .08; controls.minDistance = 1.5; controls.maxDistance = 45; controls.autoRotateSpeed = .8; controls.autoRotate = !!C.S.x.rot;
    cam("front"); size();
    const ro = new ResizeObserver(size); ro.observe(box);
    let down = null; const ray = new T.Raycaster(), v = new T.Vector2();
    renderer.domElement.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener("pointerup", e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const r = renderer.domElement.getBoundingClientRect(); v.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(v, camera); const hit = ray.intersectObjects(cloth.children, true).find(h => h.object.userData.g); if (hit) C.openG(hit.object.userData.g); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) { running = false; } else if (api._want) { api.show(true); } });
  }
  const thCache = {};
  function thumb(kind, val, k) {
    const g = Object.assign({}, C.S.g[k]); if (kind !== "d" && g.m < 0) g.m = g.a === 8 ? 4 : 8;
    const key = [kind, val, g.c, g.a, g.m, g.w, kind === "d" ? "" : g.md + g.em, kind === "d" && val === "photo" ? (C.photoOf(k) || "").length + ":" + !!img(C.photoOf(k)) : ""].join("|"); if (thCache[key]) return thCache[key];
    const N = 132, cv = document.createElement("canvas"); cv.width = cv.height = N; const ctx = cv.getContext("2d"); let P = pal(g), png = false;
    ctx.fillStyle = P.b; ctx.fillRect(0, 0, N, N);
    if (kind === "d") { g.d = val; g.f = "velvet"; const ph = ground(ctx, N, N, g, P, 82, k); if (!ph) butis(ctx, N, N, g, P, 82, { den: 1 }); }
    else if (kind === "md") { g.md = val; g.em = "none"; medallion(ctx, N / 2, N / 2, N * .43, g, P); }
    else if (kind === "em") { g.em = val; medallion(ctx, N / 2, N / 2, N * .95, g, P); }
    else if (kind === "bd") { g.bd = val; const c2 = document.createElement("canvas"); c2.width = c2.height = 300; const x2 = c2.getContext("2d"); x2.fillStyle = P.b; x2.fillRect(0, 0, 300, 300); border(x2, 300, 300, g, P, 62); ctx.drawImage(c2, 0, 0, N, N, 0, 0, N, N); }
    else if (kind === "cn") { g.cn = val; const c2 = document.createElement("canvas"); c2.width = c2.height = 300; const x2 = c2.getContext("2d"); x2.fillStyle = P.b; x2.fillRect(0, 0, 300, 300); corners(x2, 300, 300, 14, 92, g, P); border(x2, 300, 300, g, P, 14); ctx.drawImage(c2, 0, 0, N, N, 0, 0, N, N); }
    else if (kind === "js") { const t = jhalarTex(g, { js: val }, "th"); ctx.clearRect(0, 0, N, N); ctx.drawImage(t.userData.cv, 0, 0, N, N); png = true; }
    return thCache[key] = png ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", .82);
  }
  function flat(k) { let best = null; Object.keys(texCache).forEach(key => { if (key.indexOf(k + "|") === 0) { const c = texCache[key].userData.cv; if (!best || c.width * c.height > best.width * best.height) best = c; } }); return best; }
  let pend = 0;
  const api = window.CH3 = {
    _want: false,
    update() { if (!scene) return; clearTimeout(pend); pend = setTimeout(() => { try { rebuild(); } catch (e) { console.error(e); } }, 60); },
    show(on) { api._want = on; if (failed || !renderer) return; running = on; if (on) { size(); if (!raf) raf = requestAnimationFrame(loop); } },
    cam, thumb, flat
  };
  try { init(); } catch (e) { console.error(e); }
  if (C.view() === "3d") api.show(true);
  if (C.refresh) C.refresh();
})();
