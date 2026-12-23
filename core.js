/* Shear Line — core model of a pin tumbler lock (pure, node-testable).
 *
 * Units: pin lift in "units" (1 unit ~ 0.6 depth step). Plug angle θ is normalised: 0 = rest, 1 = open.
 * Each chamber i has a bottom pin whose tip is lifted by the pick, a driver pin above it, and a spring.
 * d  = lift needed to bring the bottom/driver split to the shear line.
 * u  = lift - d (negative = underset, positive = overset).
 * Because chambers are bored a hair off line, rotating the plug jams ONE pin first (lowest θb): the binding pin.
 * Security pins (spool, mushroom, serrated) add zones where the plug can turn further (false set) but the pin
 * cannot be lifted until the plug is eased back (counter-rotation).
 */
(function (root) {
  'use strict';
  function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  const T0 = 0.14;        // tension at which the plug neither advances nor returns
  const KF = 2.6, KB = 3.0;
  const THETA_HOLD = 0.03, THETA_LATCH = 0.04;
  const FALL = 11;        // spring return, units/s
  const MAXLIFT = 8.4;
  const DEPTH_MIN = 1, DEPTH_MAX = 9;
  const liftFor = c => 1.0 + (DEPTH_MAX - c) * 0.6;     // depth c (1 shallow … 9 deep) -> lift required
  const depthFor = d => Math.round(DEPTH_MAX - (d - 1.0) / 0.6);

  // zone definitions relative to u (lift - d). exit factor: plug must be <= exit*θb to move the pin inside.
  function zonesFor(type, thetaB) {
    switch (type) {
      case 'spool': return [{ lo: -1.75, hi: -0.75, limit: 0.34, exit: thetaB * 0.78 }];
      case 'mushroom': return [{ lo: -1.25, hi: -0.55, limit: 0.22, exit: thetaB * 0.85 }];
      case 'serrated': return [-0.6, -1.15, -1.7].map(c => ({ lo: c - 0.17, hi: c + 0.17, limit: thetaB + 0.07, exit: thetaB * 0.97 }));
      default: return [];
    }
  }

  /* spec: {n, types:[…] or {std,spool,...} counts, seed, tol, xray, bitting?:[depth…]} */
  function makeLock(spec) {
    const r = rng(spec.seed || 1), n = spec.n;
    let types = spec.types;
    if (!Array.isArray(types)) { types = new Array(n).fill('std'); }
    types = types.slice(0, n);
    while (types.length < n) types.push('std');
    const bitting = spec.bitting ? spec.bitting.slice() : [];
    if (!spec.bitting) {
      for (let i = 0; i < n; i++) {
        let c, tries = 0;
        do { c = 1 + Math.floor(r() * 9); tries++; } while (i > 0 && Math.abs(c - bitting[i - 1]) > 7 && tries < 50);
        bitting.push(c);
      }
    }
    const ranks = shuffle([...Array(n).keys()], r);
    const pins = [];
    for (let i = 0; i < n; i++) {
      const thetaB = 0.08 + 0.025 * ranks[i];
      const type = types[i];
      pins.push({
        type, depth: bitting[i], d: liftFor(bitting[i]), rank: ranks[i], thetaB,
        tmax: (type === 'std' ? 0.52 : 0.44) - 0.02 * (ranks[i] % 3) + (spec.easy ? 0.1 : 0),
        zones: zonesFor(type, thetaB),
      });
    }
    return { n, pins, tol: spec.tol || 0.3, xray: !!spec.xray, seed: spec.seed, bitting };
  }

  function newState(L) {
    return { theta: 0, lift: new Array(L.n).fill(0), latched: new Array(L.n).fill(false), open: false, events: [], time: 0, falseSet: -1 };
  }

  function zoneOf(L, i, u) {
    const p = L.pins[i];
    for (const z of p.zones) if (u >= z.lo && u <= z.hi) return z;
    return null;
  }
  function limitOf(L, S, i) {
    const p = L.pins[i];
    if (S.latched[i]) return 1;
    const u = S.lift[i] - p.d;
    if (Math.abs(u) <= L.tol) return 1;
    const z = zoneOf(L, i, u);
    if (z) return z.limit;
    return p.thetaB;
  }
  // which pin is the binding pin right now (the one pinning θ at its limit), or -1
  function bindingPin(L, S) {
    let best = -1, bl = 1;
    for (let i = 0; i < L.n; i++) { const l = limitOf(L, S, i); if (l < bl - 1e-9) { bl = l; best = i; } }
    return best;
  }

  /* One step. input: {tension 0..1, picks:[{i, y}] }, y = pick tip height in lift units */
  function step(L, S, dt, input) {
    S.time += dt; S.events = [];
    if (S.open) return S;
    const tension = Math.max(0, Math.min(1, input.tension || 0));
    // plug motion
    let lim = 1;
    for (let i = 0; i < L.n; i++) lim = Math.min(lim, limitOf(L, S, i));
    let dth = tension > T0 ? KF * (tension - T0) * dt : -KB * (T0 - tension) * dt;
    const th0 = S.theta;
    S.theta = Math.max(0, Math.min(lim, S.theta + dth));
    if (S.theta < THETA_HOLD && th0 >= THETA_HOLD) {
      if (S.latched.some(x => x)) { S.events.push({ t: 'reset' }); S.latched.fill(false); }
    }
    if (S.theta < THETA_HOLD) { /* nothing held */ }
    const th = S.theta;
    // pins
    const pushed = new Array(L.n).fill(-1);
    for (const pk of (input.picks || [])) pushed[pk.i] = Math.max(pushed[pk.i], pk.y);
    for (let i = 0; i < L.n; i++) {
      const p = L.pins[i];
      let lift = S.lift[i];
      const u = lift - p.d;
      const l = limitOf(L, S, i);
      const bound = !S.latched[i] && l < 1 && l <= th + 1e-6;
      const z = S.latched[i] ? null : zoneOf(L, i, u);
      let blocked = false;
      if (!S.latched[i]) {
        if (bound && tension > p.tmax) blocked = true;
        if (z && th > z.exit + 1e-6) blocked = true;
      }
      const target = pushed[i];
      let nl = lift;
      const held = !S.latched[i] && ((bound && tension > T0 + 0.04) || (z && th > z.exit + 1e-6));
      if (target > lift) { if (!blocked) nl = Math.min(target, MAXLIFT); }
      else if (!held) nl = Math.max(target >= 0 ? target : 0, lift - FALL * dt);
      // grit events when a bound pin is dragged
      if (Math.abs(nl - lift) > 1e-9 && bound && !blocked) S.events.push({ t: 'grit', i });
      S.lift[i] = nl;
      // zone entry / exit events (clicks)
      const un = nl - p.d, zn = S.latched[i] ? null : zoneOf(L, i, un);
      if (zn !== z && !S.latched[i]) S.events.push({ t: zn ? 'zonein' : 'zoneout', i, spool: true });
    }
    // latch: pin in the window while the plug has turned
    for (let i = 0; i < L.n; i++) {
      if (S.latched[i]) continue;
      const u = S.lift[i] - L.pins[i].d;
      if (Math.abs(u) <= L.tol && S.theta >= THETA_LATCH) {
        S.latched[i] = true; S.events.push({ t: 'set', i });
      }
    }
    // re-evaluate plug limit after latching and advance (no overshoot)
    lim = 1; for (let i = 0; i < L.n; i++) lim = Math.min(lim, limitOf(L, S, i));
    if (S.theta > lim) S.theta = lim;
    // false set indicator: plug turned notably but a security pin is in its zone and is the limiter
    S.falseSet = -1;
    if (S.theta > 0.15 && S.theta < 0.99) {
      const b = bindingPin(L, S);
      if (b >= 0 && zoneOf(L, b, S.lift[b] - L.pins[b].d)) S.falseSet = b;
    }
    if (S.theta >= 0.999) { S.open = true; S.events.push({ t: 'open' }); }
    S.binding = bindingPin(L, S);
    return S;
  }

  /* ---------- master keying ---------- */
  // A lock is described by per-chamber sets of accepted cut depths: acc[i] = Set of depths.
  function acceptedKeys(acc) {
    let out = [[]];
    for (const s of acc) { const nx = []; for (const k of out) for (const d of s) nx.push(k.concat(d)); out = nx; }
    return out;
  }
  function opens(acc, key) { return acc.every((s, i) => s.has(key[i])); }
  function countKeys(acc) { return acc.reduce((a, s) => a * s.size, 1); }
  function macsOK(key, macs) { for (let i = 1; i < key.length; i++) if (Math.abs(key[i] - key[i - 1]) > macs) return false; return true; }
  // The pin stack for chamber i of a lock keyed with keys (array of key arrays that must open it)
  function stackFor(keys, i) { const ds = [...new Set(keys.map(k => k[i]))].sort((a, b) => a - b); return ds; }


  /* Evaluate a keying system.
   * sys: {n, macs, locks:[{name,key}], masters:[{name,opens:[lockIdx…]}]}; mk: master key bittings (array of arrays)
   * returns {acc, keys, matrix, problems, ghosts, per:[{count,intended}], valid}
   */
  function evalSystem(sys, mk) {
    const nL = sys.locks.length, n = sys.n;
    const keys = sys.locks.map(l => l.key).concat(mk);
    const intendedOpen = keys.map((k, ki) => ki < nL ? new Set([ki]) : new Set(sys.masters[ki - nL].opens));
    const acc = sys.locks.map((l, L) => {
      const a = []; for (let i = 0; i < n; i++) { const s = new Set([l.key[i]]); sys.masters.forEach((m, j) => { if (m.opens.includes(L)) s.add(mk[j][i]); }); a.push(s); }
      return a;
    });
    const matrix = keys.map(k => acc.map(a => opens(a, k)));
    const problems = [];
    keys.forEach((k, ki) => {
      const nm = ki < nL ? sys.locks[ki].name + ' key' : sys.masters[ki - nL].name;
      acc.forEach((a, L) => {
        const o = matrix[ki][L], want = intendedOpen[ki].has(L);
        if (o && !want) problems.push({ t: 'extra', key: ki, lock: L, msg: nm + ' also opens ' + sys.locks[L].name });
        if (!o && want) problems.push({ t: 'missing', key: ki, lock: L, msg: nm + ' does not open ' + sys.locks[L].name });
      });
      if (ki >= nL && !macsOK(k, sys.macs || 7)) problems.push({ t: 'macs', key: ki, msg: nm + ' breaks the adjacent-cut rule (neighbouring cuts may differ by at most ' + (sys.macs || 7) + ')' });
    });
    for (let a = 0; a < keys.length; a++) for (let b = a + 1; b < keys.length; b++) {
      if (keys[a].every((v, i) => v === keys[b][i])) {
        const nm = k => k < nL ? sys.locks[k].name + ' key' : sys.masters[k - nL].name;
        problems.push({ t: 'dup', key: b, msg: nm(a) + ' and ' + nm(b) + ' are cut identically' });
      }
    }
    let ghosts = 0; const per = acc.map((a, L) => {
      const count = countKeys(a);
      const intended = new Set(); keys.forEach((k, ki) => { if (intendedOpen[ki].has(L)) intended.add(k.join(',')); });
      ghosts += count - intended.size; return { count, intended: intended.size };
    });
    return { acc, keys, matrix, problems, ghosts, per, valid: problems.length === 0 };
  }

  root.Shear = { evalSystem, rng, shuffle, makeLock, newState, step, bindingPin, limitOf, zoneOf, liftFor, depthFor, acceptedKeys, opens, countKeys, macsOK, stackFor, T0, THETA_HOLD, MAXLIFT, DEPTH_MIN, DEPTH_MAX };
  if (typeof module !== 'undefined') module.exports = root.Shear;
})(typeof window !== 'undefined' ? window : globalThis);
