// hotspots.js: find where cars fall off the road on a map (Trial 09 follow-up).
// usage: node swarm/tools/hotspots.js <assembled index.html> <sceneId> [seconds=90] [difficulty=standard]   (needs puppeteer-core + Chrome)
// Pass/fail uses STANDARD (the user's request); run with 'easy' as a stress test (1.3x speed, 1.6x nitro, same grip).
// Two views of the same question:
//  A. GEOMETRY: every crest (where the road goes from climbing to falling) and how much the road TURNS in the 80 m after it.
//     A high crest followed by a bend = a car launched over the crest lands outside the bend ("jump into a turn").
//  B. DRIVING (simulated with _test.sim, no rendering): an aggressive automatic driver (chosen difficulty, nitro whenever available) laps the map. Every take-off, landing and
//     off-road moment is logged by track position t, and each off-road moment is tagged "after a jump" if the car was airborne
//     in the 1.5 s before it.
// Output: a ranked list of track positions (t, metres from the start) with the evidence from both views.
// puppeteer-core: $PUPPETEER, else the first install that works (macOS empties /tmp files after ~3 days, so keep fallbacks)
const pp = (() => { for (const m of [process.env.PUPPETEER, '/tmp/orch/pp/node_modules/puppeteer-core', '/tmp/qa/node_modules/puppeteer-core', 'puppeteer-core']) { if (!m) continue; try { return require(m); } catch (e) { /* try the next */ } } throw new Error('puppeteer-core not found: set PUPPETEER=/path/to/node_modules/puppeteer-core'); })();
const [html, id, secs, diffArg] = process.argv.slice(2); const diff = diffArg || 'standard';
(async () => {
  const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, timeout: 180000, protocolTimeout: 900000, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 480, height: 270 });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('quantumRushLab', JSON.stringify({ slots: ['classic', 'classic', 'classic', 'classic', 'classic'] })); });
  await p.goto('file://' + html, { timeout: 300000 }); await new Promise((r) => setTimeout(r, 3000));
  const sl = (ms) => new Promise((r) => setTimeout(r, ms)); const g = (f, a) => p.evaluate(f, a);
  await g(([id, diff]) => { const G = window.__game; G.lab.warmupSeconds = 0; G.startRace({ theme: id, laps: 20, musicVolume: 0, difficulty: diff }); }, [id, diff]);
  while ((await g(() => window.__game.race.state)) !== 'RACING') await sl(300);
  // A. geometry
  const geo = await g(() => {
    const T = window.__game._test, L = T.TRACK.length, N = 1600, P = [];
    for (let i = 0; i < N; i++) P.push(T.trackSample(i / N));
    const ds = L / N, k = Math.max(1, Math.round(15 / ds)), out = [];
    for (let i = 0; i < N; i++) {
      const a = P[(i - k + N) % N], c = P[i], d = P[(i + k) % N];
      const up = (c.y - a.y) / (k * ds), down = (d.y - c.y) / (k * ds);
      if (up > 0.04 && down < -0.02 && up - down > 0.1) { // crest: climbing then falling
        let turn = 0, h0 = Math.atan2(c.dx, c.dz);
        for (let j = 1; j * ds <= 80; j++) { const s = P[(i + j) % N]; let dh = Math.atan2(s.dx, s.dz) - h0; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; turn = Math.max(turn, Math.abs(dh)); }
        out.push({ t: +(i / N).toFixed(3), m: Math.round(i * ds), sharpness: +((up - down) * 100).toFixed(0), turnAfter80m: Math.round(turn * 180 / Math.PI) });
      }
    }
    // merge neighbouring samples of the same crest, keep the sharpest
    const m = []; for (const o of out) { const last = m[m.length - 1]; if (last && o.t - last.t < 0.02) { if (o.sharpness > last.sharpness) Object.assign(last, o); } else m.push(o); }
    return m.map((o) => Object.assign(o, { risk: Math.round(o.sharpness * o.turnAfter80m / 10) })).sort((x, y) => y.risk - x.risk);
  });
  // B. driving: physics is stepped directly with _test.sim (no rendering, so it runs much faster than real time and can't
  // be slowed or crashed by the renderer). 60 steps per simulated second, in chunks so the page stays responsive.
  await g(() => {
    const G = window.__game, T = G._test; G.input.up = true;
    const log = window.__hs = { takeoff: [], landing: [], off: [] }; let wasOff = false, wasAir = false, lastAirT = -9;
    window.__hsDrive = () => {
      const P = G.player, q = T.trackQuery(P.x, P.z), now = G.race.time;
      const s = T.trackSample(q.t + (12 + P.speed * 0.35) / T.TRACK.length); const ex = s.x - P.x, ez = s.z - P.z;
      const left = ex * Math.cos(P.angle) - ez * Math.sin(P.angle); G.input.up = true; G.input.left = left > 0.6; G.input.right = left < -0.6; G.input.nitro = P.nitro > 0;
      if (P.airborne && !wasAir) log.takeoff.push(+q.t.toFixed(3)); if (!P.airborne && wasAir) log.landing.push(+q.t.toFixed(3));
      if (P.airborne) lastAirT = now; wasAir = P.airborne;
      const off = q.dist > T.TRACK.halfWidth + 1.5; if (off && !wasOff) log.off.push({ t: +q.t.toFixed(3), afterJump: now - lastAirT < 1.5, speed: Math.round(P.speed * 3.6) }); wasOff = off;
    };
  });
  const total = Math.round((+secs || 90) * 60);
  for (let done = 0; done < total; done += 600) await g((n) => window.__game._test.sim(n, 1 / 60, window.__hsDrive), Math.min(600, total - done));
  const drv = await g(() => { const G = window.__game; return Object.assign({ laps: +G.player.prog.toFixed(2), resets: G.race.nResets, L: G._test.TRACK.length, hw: G._test.TRACK.halfWidth }, window.__hs); });
  // cluster off-road moments by position
  const cl = []; for (const o of drv.off.slice().sort((a, b) => a.t - b.t)) { const c = cl.find((c) => Math.abs(c.t - o.t) < 0.015); if (c) { c.n++; c.afterJump += o.afterJump ? 1 : 0; } else cl.push({ t: o.t, m: Math.round(o.t * drv.L), n: 1, afterJump: o.afterJump ? 1 : 0, kmh: o.speed }); }
  cl.sort((a, b) => b.n - a.n);
  console.log(JSON.stringify({ scene: id, difficulty: diff, halfWidth: drv.hw, lapsDriven: drv.laps, offRoadEvents: drv.off.length, resets: drv.resets, offRoadHotspots: cl, crestsByRisk: geo.slice(0, 6), takeoffs: drv.takeoff.length, errors: errs.length }, null, 1));
  await b.close();
})();
