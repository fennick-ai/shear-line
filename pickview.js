/* PickView: canvas cutaway of a pin tumbler lock you can pick. Uses Shear core. */
(function (root) {
  'use strict';
  const S = root.Shear;
  const W = 960, H = 480;
  const U = 22, SY = 170, FLOOR = SY + 9.8 * U, PITCH = 74, X0 = 70;
  const HOUSING_TOP = 36;

  function PickView(canvas, lock, opts) {
    opts = opts || {};
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    this.L = lock; this.S = S.newState(lock);
    this.mode = opts.mode || (lock.xray ? 'xray' : 'tips');   // xray | tips | blind
    this.tension = 0; this.tKeys = 0;
    this.pick = { down: false, x: 0, y: 0, shownY: 0, active: false };
    this.onEvent = opts.onEvent || function () {};
    this.stats = { resets: 0, sets: 0, time: 0, started: false };
    this.shake = 0; this.openAnim = 0; this.fx = []; this.last = 0; this.gritAcc = 0;
    this.px = []; for (let i = 0; i < lock.n; i++) this.px.push(332 + (i - (lock.n - 1) / 2) * PITCH);
    this.tensionPtr = null; this.pickPtr = null;
    this.keys = {};
    this.bind();
    this.raf = null; this.running = true;
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }
  const P = PickView.prototype;

  P.pos = function (e) { const r = this.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
  const GAUGE = { x: 905, y0: 90, y1: 400 };
  P.inGauge = function (p) { return p.x > GAUGE.x - 34 && p.y > GAUGE.y0 - 24 && p.y < GAUGE.y1 + 24; };
  P.setTensionFromY = function (y) { this.tension = Math.max(0, Math.min(1, (GAUGE.y1 - y) / (GAUGE.y1 - GAUGE.y0))); };
  P.bind = function () {
    const cv = this.cv, me = this;
    cv.style.touchAction = 'none';
    this._h = {
      down(e) {
        const p = me.pos(e);
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
        if (me.inGauge(p)) { me.tensionPtr = e.pointerId; me.setTensionFromY(p.y); }
        else { me.pickPtr = e.pointerId; me.pick.down = true; me.pick.x = p.x; me.pick.y = p.y; }
        me.onEvent({ t: 'input' });
        e.preventDefault();
      },
      move(e) {
        const p = me.pos(e);
        if (e.pointerId === me.tensionPtr) me.setTensionFromY(p.y);
        else if (e.pointerId === me.pickPtr) { me.pick.x = p.x; me.pick.y = p.y; }
        else if (!me.pick.down && !(e.buttons)) { me.pick.hx = p.x; me.pick.hy = p.y; }
      },
      up(e) {
        if (e.pointerId === me.tensionPtr) me.tensionPtr = null;
        if (e.pointerId === me.pickPtr) { me.pickPtr = null; me.pick.down = false; }
      },
      wheel(e) { me.tension = Math.max(0, Math.min(1, me.tension - Math.sign(e.deltaY) * 0.02)); e.preventDefault(); },
      kd(e) { if (['ArrowUp', 'ArrowDown', 'w', 's', 'W', 'S'].includes(e.key)) { me.keys[e.key.toLowerCase()] = 1; if (e.key.startsWith('Arrow')) e.preventDefault(); } },
      ku(e) { delete me.keys[e.key.toLowerCase()]; },
    };
    cv.addEventListener('pointerdown', this._h.down); cv.addEventListener('pointermove', this._h.move);
    cv.addEventListener('pointerup', this._h.up); cv.addEventListener('pointercancel', this._h.up);
    cv.addEventListener('wheel', this._h.wheel, { passive: false });
    root.addEventListener('keydown', this._h.kd); root.addEventListener('keyup', this._h.ku);
  };
  P.destroy = function () {
    this.running = false; cancelAnimationFrame(this.raf);
    const cv = this.cv, h = this._h;
    cv.removeEventListener('pointerdown', h.down); cv.removeEventListener('pointermove', h.move);
    cv.removeEventListener('pointerup', h.up); cv.removeEventListener('pointercancel', h.up); cv.removeEventListener('wheel', h.wheel);
    root.removeEventListener('keydown', h.kd); root.removeEventListener('keyup', h.ku);
  };

  // the pins the pick tip is touching (by x), y in lift units
  P.picksNow = function () {
    if (!this.pick.down) return [];
    const y = Math.max(0, Math.min(S.MAXLIFT, (FLOOR - this.pick.y) / U));
    const out = [];
    for (let i = 0; i < this.L.n; i++) if (Math.abs(this.pick.x - this.px[i]) < 12) out.push({ i, y });
    return out;
  };

  P.simulate = function (dt) {
    const key = (this.keys.arrowup || this.keys.w ? 1 : 0) - (this.keys.arrowdown || this.keys.s ? 1 : 0);
    if (key) this.tension = Math.max(0, Math.min(1, this.tension + key * 0.9 * dt));
    const picks = this.picksNow();
    const st = this.S;
    if (picks.length || this.tension > 0.01) this.stats.started = true;
    if (this.stats.started && !st.open) this.stats.time += dt;
    S.step(this.L, st, dt, { tension: this.tension, picks });
    for (const e of st.events) {
      if (e.t === 'reset') this.stats.resets++;
      if (e.t === 'set') this.stats.sets++;
      this.onEvent(e);
      if (e.t === 'grit') { this.gritAcc += 1; if (this.gritAcc > 7) { this.gritAcc = 0; this.onEvent({ t: 'gritTick', i: e.i }); } }
    }
    // displayed pick: stops where the pin stops
    if (picks.length) {
      let sy = picks[0].y;
      for (const pk of picks) { if (st.lift[pk.i] < pk.y - 1e-3) sy = Math.min(sy, st.lift[pk.i]); }
      this.pick.shownY = sy; this.pick.blocked = sy < picks[0].y - 1e-3;
    } else { this.pick.shownY = Math.max(0, Math.min(S.MAXLIFT, (FLOOR - this.pick.y) / U)); this.pick.blocked = false; }
  };

  P.loop = function (t) {
    if (!this.running) return;
    const dt = Math.min(0.05, this.last ? (t - this.last) / 1000 : 0.016); this.last = t;
    const sub = Math.ceil(dt / (1 / 120));
    for (let k = 0; k < sub; k++) this.simulate(dt / sub);
    this.onEvent({ t: 'frame', tension: this.tension, theta: this.S.theta });
    if (this.S.open) this.openAnim = Math.min(1, this.openAnim + dt * 1.2);
    this.draw(t / 1000);
    this.raf = requestAnimationFrame(this.loop);
  };

  /* ---------------- drawing ---------------- */
  function metal(ctx, x, y, w, h, c1, c2) { const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, c1); g.addColorStop(.5, c2); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); }

  function driverPath(ctx, type, cx, y0, y1, w) {
    // y0 top, y1 bottom (screen), centred on cx, half-width w/2
    const hw = w / 2, wh = hw * 0.55, len = y1 - y0;
    ctx.beginPath();
    if (type === 'spool') {
      const c1 = y0 + len * 0.3, c2 = y0 + len * 0.7;
      ctx.moveTo(cx - hw, y0); ctx.lineTo(cx + hw, y0); ctx.lineTo(cx + hw, c1); ctx.lineTo(cx + wh, c1 + 7);
      ctx.lineTo(cx + wh, c2 - 7); ctx.lineTo(cx + hw, c2); ctx.lineTo(cx + hw, y1); ctx.lineTo(cx - hw, y1); ctx.lineTo(cx - hw, c2);
      ctx.lineTo(cx - wh, c2 - 7); ctx.lineTo(cx - wh, c1 + 7); ctx.lineTo(cx - hw, c1);
    } else if (type === 'mushroom') {
      const c1 = y0 + len * 0.42;
      ctx.moveTo(cx - wh, y0); ctx.lineTo(cx + wh, y0); ctx.lineTo(cx + wh, c1); ctx.lineTo(cx + hw, c1 + 8); ctx.lineTo(cx + hw, y1); ctx.lineTo(cx - hw, y1); ctx.lineTo(cx - hw, c1 + 8); ctx.lineTo(cx - wh, c1);
    } else if (type === 'serrated') {
      ctx.moveTo(cx - hw, y0); ctx.lineTo(cx + hw, y0);
      let y = y1 - 4;
      ctx.lineTo(cx + hw, y1 - 44);
      for (let k = 0; k < 3; k++) { const yy = y1 - 44 + k * 13; ctx.lineTo(cx + hw - 3.5, yy + 4); ctx.lineTo(cx + hw, yy + 9); }
      ctx.lineTo(cx + hw, y1); ctx.lineTo(cx - hw, y1); ctx.lineTo(cx - hw, y1 - 5);
      for (let k = 2; k >= 0; k--) { const yy = y1 - 44 + k * 13; ctx.lineTo(cx - hw, yy + 9); ctx.lineTo(cx - hw + 3.5, yy + 4); ctx.lineTo(cx - hw, yy); }
    } else { ctx.rect(cx - hw, y0, w, len); }
    ctx.closePath();
  }

  P.draw = function (time) {
    const ctx = this.ctx, L = this.L, st = this.S, th = st.theta;
    ctx.clearRect(0, 0, W, H);
    // backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1b1612'); bg.addColorStop(1, '#0e0b09'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const sh = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0; this.shake = Math.max(0, this.shake - 0.6);
    ctx.save(); ctx.translate(sh, 0);
    const left = 12, right = 652;
    const xray = this.mode === 'xray', tips = this.mode === 'tips';
    // housing (steel) with chambers
    metal(ctx, left, HOUSING_TOP, right - left, SY - HOUSING_TOP, '#3b4048', '#6a727d');
    ctx.fillStyle = '#2a2f36'; ctx.fillRect(left, HOUSING_TOP, right - left, 8);
    // plug (brass)
    const plugBot = FLOOR + 18;
    metal(ctx, left, SY, right - left, plugBot - SY, '#8a6a2a', '#d3a94a');
    // keyway cavity band
    const kwTop = SY + 5.3 * U;
    ctx.fillStyle = '#1a130a'; ctx.fillRect(left + 40, kwTop, right - left - 40, plugBot - 8 - kwTop);
    // chambers
    const bw = 24;
    // rotation offset of plug bores (visual): bores slide as the plug turns
    const off = th * 20;
    for (let i = 0; i < L.n; i++) {
      const cx = this.px[i], p = L.pins[i], lift = st.lift[i];
      const bnd = SY + (p.d - lift) * U;          // bottom/driver split (screen y)
      const drvLen = 3.0 * U;
      // housing bore (dark) above shear line
      if (xray || this.openAnim > 0) {
        ctx.fillStyle = '#16191d'; ctx.fillRect(cx - bw / 2 - 1, HOUSING_TOP + 10, bw + 2, SY - HOUSING_TOP - 10);
        // plug bore
        ctx.fillStyle = '#251a0a'; ctx.fillRect(cx - bw / 2 - 1 + off, SY, bw + 2, kwTop - SY + 2);
      } else {
        ctx.fillStyle = '#16191d'; ctx.fillRect(cx - bw / 2 - 1, SY - 10, bw + 2, 10);
      }
      if (xray) {
        // spring
        const drvTopY = (S.liftFor && st.latched[i]) ? SY - drvLen - 4 - (st.lift[i] > p.d + 0.5 ? 0 : 0) : bnd - drvLen;
        const dTop = Math.min(drvTopY, SY - drvLen + (p.d - lift) * U * (st.latched[i] ? 0 : 1));
        const ytop = st.latched[i] ? SY - drvLen : bnd - drvLen;
        const sTop = HOUSING_TOP + 12;
        ctx.strokeStyle = '#b9bec6'; ctx.lineWidth = 1.6; ctx.beginPath();
        const n = 9; for (let k = 0; k <= n; k++) { const yy = sTop + (ytop - sTop) * k / n; const xx = cx + (k % 2 ? 8 : -8); if (k === 0) ctx.moveTo(cx, yy); else ctx.lineTo(xx, yy); }
        ctx.stroke();
        // driver pin
        const drvOff = st.latched[i] ? -off : 0;       // latched driver stays in housing bore: no offset
        driverPath(ctx, p.type, cx, ytop, ytop + drvLen, 22);
        const gd = ctx.createLinearGradient(cx - 11, 0, cx + 11, 0); gd.addColorStop(0, '#7e8793'); gd.addColorStop(.5, '#d8dee6'); gd.addColorStop(1, '#7e8793');
        ctx.fillStyle = p.type === 'std' ? gd : (p.type === 'spool' ? '#d9a35a' : p.type === 'mushroom' ? '#c9809a' : '#79b0c2');
        ctx.fill(); ctx.strokeStyle = '#0006'; ctx.lineWidth = 1; ctx.stroke();
      }
      // bottom pin
      const tipY = SY + (9.8 - lift) * U;
      let btop = st.latched[i] && xray ? Math.max(bnd, tipY - 3 * U) : bnd;
      if (xray || tips) {
        const showTop = xray ? btop : kwTop;
        const gb = ctx.createLinearGradient(cx - 9 + off * (xray ? 1 : 0), 0, cx + 9, 0); gb.addColorStop(0, '#9a7b32'); gb.addColorStop(.5, '#f0d27a'); gb.addColorStop(1, '#9a7b32');
        ctx.fillStyle = gb;
        const bx = cx + (xray ? off : 0);
        // pin shaft (only the part in view)
        const y0 = Math.min(tipY - 2, showTop);
        if (tipY > showTop) { ctx.fillRect(bx - 9, showTop, 18, tipY - showTop - 7); ctx.beginPath(); ctx.moveTo(bx - 9, tipY - 7); ctx.lineTo(bx, tipY); ctx.lineTo(bx + 9, tipY - 7); ctx.fill(); }
        // set marker
        if (st.latched[i]) { ctx.fillStyle = '#7bd36b'; ctx.beginPath(); ctx.arc(cx, SY - 18, 4, 0, 6.3); ctx.fill(); }
      }
      // pin index
      ctx.fillStyle = '#c8b27a'; ctx.font = '12px Georgia'; ctx.textAlign = 'center'; ctx.fillText(i + 1, cx, plugBot + 14);
      // xray overlays: binding highlight
      if (xray && st.binding === i && !st.open && th > 0) { ctx.strokeStyle = '#ff7a3a'; ctx.lineWidth = 2; ctx.strokeRect(cx - 15, HOUSING_TOP + 12, 30, kwTop - HOUSING_TOP); }
    }
    // shear line
    if (xray || this.openAnim > 0) {
      ctx.setLineDash([6, 5]); ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(left, SY); ctx.lineTo(right, SY); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#ff8a6a'; ctx.font = 'italic 12px Georgia'; ctx.textAlign = 'left'; ctx.fillText('shear line', right + 6, SY + 4);
    }
    // keyway label / front
    ctx.fillStyle = '#e8d29a'; ctx.font = 'italic 12px Georgia'; ctx.textAlign = 'left'; ctx.fillText('keyway →', left + 2, kwTop + 16);
    // pick
    this.drawPick(ctx);
    ctx.restore();
    this.drawFront(ctx, time);
    this.drawGauge(ctx);
    this.drawStatus(ctx);
  };

  P.drawPick = function (ctx) {
    const pk = this.pick;
    let tx, ty;
    if (pk.down) { tx = pk.x; ty = FLOOR - pk.shownY * U; }
    else if (pk.hx != null) { tx = pk.hx; ty = pk.hy; }
    else return;
    ty = Math.max(SY - 8, Math.min(FLOOR + 6, ty));
    const left = 12;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0006'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(tx - 360, ty + 70); ctx.lineTo(tx - 14, ty + 7); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = pk.down ? '#e9eef5' : '#9aa3ad'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(tx - 360, ty + 70); ctx.lineTo(tx - 14, ty + 7); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(tx - 440, ty + 85); ctx.lineTo(tx - 330, ty + 64); ctx.stroke();
    if (pk.down && pk.blocked) { ctx.strokeStyle = '#ff7a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tx, ty - 4, 11, 0, 6.3); ctx.stroke(); }
    ctx.restore();
  };

  P.drawFront = function (ctx, time) {
    const cx = 800, cy = 130, R = 74, st = this.S, th = st.theta;
    ctx.save();
    ctx.fillStyle = '#e8d29a'; ctx.font = 'italic 12px Georgia'; ctx.textAlign = 'center'; ctx.fillText('front view', cx, cy - R - 12);
    // housing
    const g = ctx.createRadialGradient(cx - 20, cy - 20, 10, cx, cy, R); g.addColorStop(0, '#8a929d'); g.addColorStop(1, '#3a4048');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#1c2026'; ctx.lineWidth = 2; ctx.stroke();
    // plug rotates
    const ang = th * Math.PI / 2 * 0.85 + this.openAnim * Math.PI * 0.15;
    ctx.translate(cx, cy); ctx.rotate(ang);
    const pg = ctx.createRadialGradient(-10, -10, 4, 0, 0, R * 0.78); pg.addColorStop(0, '#f0cf78'); pg.addColorStop(1, '#8a6a2a');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, R * 0.78, 0, 6.3); ctx.fill(); ctx.strokeStyle = '#4a360f'; ctx.stroke();
    // keyway profile
    ctx.fillStyle = '#120d06'; ctx.beginPath(); ctx.moveTo(-6, R * 0.56); ctx.lineTo(-6, -R * 0.3); ctx.lineTo(-13, -R * 0.1); ctx.lineTo(-13, R * 0.2); ctx.lineTo(-5, R * 0.4); ctx.closePath();
    ctx.moveTo(-6, R * 0.56); ctx.lineTo(8, R * 0.56); ctx.lineTo(8, -R * 0.4); ctx.lineTo(-6, -R * 0.3); ctx.fill();
    // wrench
    const t = this.tension;
    if (t > 0 || this.pick.down || this.stats.started) {
      ctx.strokeStyle = t > 0.01 ? '#cfd6de' : '#5b6168'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, R * 0.52); ctx.lineTo(0, R * 0.62); ctx.lineTo(R * 0.9, R * 0.62); ctx.stroke();
    }
    ctx.restore();
    // shear line tick on housing (12 o'clock reference)
    ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - R - 6, cy); ctx.lineTo(cx - R + 8, cy); ctx.stroke();
    ctx.fillStyle = '#e8d29a'; ctx.font = '12px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(st.open ? 'OPEN' : 'plug ' + Math.round(th * 100) + '%', cx, cy + R + 18);
  };

  P.drawGauge = function (ctx) {
    const gx = GAUGE.x, y0 = GAUGE.y0, y1 = GAUGE.y1, t = this.tension;
    ctx.fillStyle = '#e8d29a'; ctx.font = 'italic 12px Georgia'; ctx.textAlign = 'center'; ctx.fillText('tension', gx, y0 - 34);
    ctx.fillStyle = '#26211b'; ctx.strokeStyle = '#6a5a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(gx - 9, y0 - 8, 18, y1 - y0 + 16, 9); ctx.fill(); ctx.stroke();
    const hy = y1 - t * (y1 - y0);
    const gr = ctx.createLinearGradient(0, y1, 0, y0); gr.addColorStop(0, '#6fbf5a'); gr.addColorStop(.5, '#e5c24a'); gr.addColorStop(1, '#d9553a');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(gx - 5, hy, 10, y1 - hy + 4, 4); ctx.fill();
    ctx.fillStyle = '#f0e4c0'; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.roundRect(gx - 17, hy - 7, 34, 14, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a7a5a'; ctx.font = '11px Georgia'; ctx.fillText('light', gx, y1 + 28); ctx.fillText('heavy', gx, y0 - 14);
  };

  P.drawStatus = function (ctx) {
    const st = this.S, L = this.L;
    const n = st.latched.filter(Boolean).length;
    ctx.fillStyle = '#e8d29a'; ctx.font = '14px Georgia'; ctx.textAlign = 'left';
    ctx.fillText('set ' + n + ' / ' + L.n, 740, 300);
    for (let i = 0; i < L.n; i++) { ctx.fillStyle = st.latched[i] ? '#7bd36b' : '#3a3228'; ctx.beginPath(); ctx.arc(748 + i * 22, 322, 7, 0, 6.3); ctx.fill(); }
    if (st.falseSet >= 0 && !st.open) { ctx.fillStyle = '#ff9a5a'; ctx.font = 'italic 14px Georgia'; ctx.fillText('false set — the plug turns, but something is wrong', 560, 456); }
  };

  root.PickView = PickView;
})(window);
