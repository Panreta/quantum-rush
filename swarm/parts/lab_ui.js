// lab_ui.js - AI LAB overlay (compare reinforcement-learning rivals).
// Public: createLab(rl, rivals), labShow, labHide, labIsOpen, labUpdate; ui.onClose, ui.onSlotsChange(ids), ui.warmupSeconds.
// Own persisted key: localStorage 'quantumRushLabUI' ({warmup, x}). Sets window.__quantumLabOpen while open (menu ignores keys then).
const LAB_KEY = 'quantumRushLabUI';
const LAB_WARMS = [0, 2.5, 5]; // user: 10 s and 20 s waits were too long
const LAB_FAMILY = { baseline: 'Baseline', bandit: 'Bandit', tabular: 'Tabular RL', evolution: 'Evolution', 'policy gradient': 'Policy gradient', 'value network': 'Value network' };

function lab_esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function lab_num(v, d) { return typeof v === 'number' && isFinite(v) ? v : (d == null ? null : d); }
function lab_big(v) {
  v = lab_num(v); if (v == null) return '—';
  if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (v >= 1e4) return (v / 1e3).toFixed(0) + 'k';
  if (v >= 1e3) return (v / 1e3).toFixed(1) + 'k';
  return String(Math.round(v));
}
function lab_time(t) {
  t = lab_num(t); if (t == null) return '—';
  const m = Math.floor(t / 60); const s = t - m * 60;
  return (m ? m + ':' + (s < 10 ? '0' : '') : '') + s.toFixed(m ? 1 : 2) + (m ? '' : ' s');
}
function lab_algos() {
  const o = (typeof RL_ALGOS !== 'undefined' && RL_ALGOS) ? RL_ALGOS : {};
  return Object.keys(o).map((id) => o[id].def || o[id]).filter((d) => d && d.id);
}

function lab_css() {
  if (document.getElementById('lab_style')) return;
  const s = document.createElement('style');
  s.id = 'lab_style';
  s.textContent = `
  #lab_root{position:fixed;inset:0;z-index:60;display:none;opacity:0;transition:opacity .3s ease;background:radial-gradient(ellipse at 50% 0%,rgba(20,18,60,.9),rgba(4,6,16,.96));
    font-family:ui-monospace,Menlo,Consolas,monospace;color:#dff6ff;overflow:auto;user-select:none;pointer-events:auto}
  #lab_root.lab_vis{opacity:1}
  #lab_root *{box-sizing:border-box}
  #lab_wrap{max-width:1240px;margin:0 auto;padding:18px 22px 40px}
  #lab_head{display:flex;align-items:center;gap:16px;margin-bottom:14px}
  #lab_head h1{margin:0;font-size:clamp(20px,3vw,30px);letter-spacing:4px;color:#fff;text-shadow:0 0 10px #38e8ff,0 0 24px rgba(56,232,255,.6)}
  #lab_head h1 span{color:#ff3df0;text-shadow:0 0 10px #ff3df0,0 0 24px rgba(255,61,240,.6)}
  #lab_scene{flex:1;font-size:12px;letter-spacing:2px;color:#9fe8ff;text-transform:uppercase}
  .lab_btn{font:bold 12px ui-monospace,Menlo,monospace;letter-spacing:1px;color:#38e8ff;background:rgba(10,15,30,.8);border:1px solid rgba(56,232,255,.7);border-radius:8px;padding:7px 12px;cursor:pointer;transition:background .12s,box-shadow .12s,opacity .12s}
  .lab_btn:hover:not(:disabled){background:rgba(56,232,255,.22);box-shadow:0 0 10px rgba(56,232,255,.5)}
  .lab_btn:disabled{opacity:.35;cursor:default}
  .lab_btn.lab_pink{color:#ff9af6;border-color:#ff3df0}
  .lab_btn.lab_pink:hover:not(:disabled){background:rgba(255,61,240,.25);box-shadow:0 0 10px rgba(255,61,240,.5)}
  .lab_btn.lab_on{background:rgba(56,232,255,.3);color:#fff;box-shadow:0 0 10px rgba(56,232,255,.5)}
  .lab_btn.lab_stop{color:#ffd36b;border-color:#ffd36b}
  .lab_btn.lab_stop:hover:not(:disabled){background:rgba(255,211,107,.2);box-shadow:0 0 10px rgba(255,211,107,.5)}
  .lab_grid{display:grid;grid-template-columns:minmax(330px,420px) 1fr;gap:14px;margin-bottom:14px}
  @media(max-width:980px){.lab_grid{grid-template-columns:1fr}}
  .lab_card{background:linear-gradient(160deg,rgba(14,22,46,.78),rgba(22,10,40,.72));border:1px solid rgba(56,232,255,.3);border-radius:14px;padding:12px 14px;
    box-shadow:0 0 22px rgba(56,232,255,.1),inset 0 0 18px rgba(255,61,240,.05);margin-bottom:14px;min-width:0}
  .lab_grid .lab_card{margin-bottom:0}
  .lab_card h2{margin:0 0 9px;font-size:12px;letter-spacing:3px;color:#38e8ff;font-weight:900;display:flex;align-items:center;justify-content:space-between;gap:8px}
  .lab_card h2 small{font-size:10px;letter-spacing:1px;color:rgba(200,240,255,.55);font-weight:normal}
  .lab_col{display:flex;flex-direction:column;gap:14px;min-width:0}
  .lab_slot{display:flex;align-items:center;gap:9px;margin-bottom:6px;padding:5px 8px;border-radius:9px;background:rgba(8,12,26,.6);border:1px solid rgba(56,232,255,.14)}
  .lab_swatch{width:14px;height:14px;border-radius:50%;flex:none}
  .lab_slot b{width:84px;font-size:12px;letter-spacing:1px;flex:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .lab_slot select{flex:1;min-width:0;background:#0a1226;color:#e8fbff;border:1px solid rgba(56,232,255,.5);border-radius:6px;padding:5px 6px;font:12px ui-monospace,Menlo,monospace;cursor:pointer}
  .lab_slot em{font-style:normal;font-size:10px;color:rgba(200,240,255,.55);width:78px;text-align:right;flex:none}
  .lab_checks{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
  .lab_chk{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;border:1px solid var(--c);font-size:11px;cursor:pointer;background:rgba(8,12,26,.6);opacity:.55;transition:opacity .12s,background .12s}
  .lab_chk.lab_on{opacity:1;background:rgba(255,255,255,.1);box-shadow:0 0 8px var(--c)}
  .lab_chk i{width:9px;height:9px;border-radius:50%;background:var(--c);display:block}
  .lab_chk:hover{opacity:1}
  .lab_btns{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;align-items:center}
  .lab_lbl{font-size:10px;letter-spacing:2px;color:rgba(200,240,255,.6);margin:8px 0 5px}
  #lab_prog{margin-top:8px;font-size:12px;color:#e8fbff;min-height:34px}
  #lab_bar{height:6px;border-radius:4px;background:rgba(56,232,255,.15);overflow:hidden;margin-top:5px}
  #lab_bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#38e8ff,#ff3df0);transition:width .25s}
  #lab_bar.lab_ind i{width:35%;animation:lab_ind 1.4s linear infinite}
  @keyframes lab_ind{from{margin-left:-35%}to{margin-left:100%}}
  .lab_note{font-size:11px;line-height:1.5;color:rgba(200,240,255,.65)}
  #lab_chartbox{position:relative;width:100%;height:340px}
  #lab_chart{position:absolute;inset:0;width:100%;height:100%;display:block}
  #lab_legend{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:6px;font-size:11px}
  #lab_legend span{display:inline-flex;align-items:center;gap:5px;cursor:pointer;padding:1px 4px;border-radius:5px}
  #lab_legend span:hover,#lab_legend span.lab_sel{background:rgba(255,255,255,.12)}
  #lab_legend i{width:14px;height:3px;border-radius:2px;display:block}
  #lab_tablewrap{overflow-x:auto}
  #lab_table{border-collapse:collapse;width:100%;font-size:12px;min-width:760px}
  #lab_table th,#lab_table td{padding:5px 8px;text-align:right;border-bottom:1px solid rgba(56,232,255,.1);white-space:nowrap}
  #lab_table th:first-child,#lab_table td:first-child{text-align:left;color:rgba(200,240,255,.7);position:sticky;left:0;background:#0d1328;z-index:1}
  #lab_table thead th{border-bottom:2px solid rgba(56,232,255,.3);cursor:pointer;font-size:12px}
  #lab_table td.lab_best{color:#7dffb0;font-weight:bold;background:rgba(125,255,176,.1);text-shadow:0 0 6px rgba(125,255,176,.5)}
  #lab_table td.lab_dim{color:rgba(200,240,255,.35)}
  #lab_table td.lab_selc,#lab_table th.lab_selc{box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}
  #lab_table tr.lab_sep td{border-top:2px solid rgba(56,232,255,.2)}
  #lab_about{display:grid;grid-template-columns:1fr 1fr;gap:16px}
  @media(max-width:900px){#lab_about{grid-template-columns:1fr}}
  #lab_about h3{margin:0 0 5px;font-size:16px;letter-spacing:2px}
  #lab_about h3 small{font-size:11px;color:rgba(200,240,255,.55);letter-spacing:1px;margin-left:8px;font-weight:normal}
  #lab_about p{margin:0 0 8px;font-size:13px;line-height:1.55;color:#e8fbff}
  #lab_about p.lab_note{font-size:12px}
  #lab_about b{color:#ff9af6}
  `;
  document.head.appendChild(s);
}

function createLab(rl, rivals) {
  rivals = Array.isArray(rivals) ? rivals : [];
  const ui = { rl, rivals, open: false, onClose: null, onSlotsChange: null, warmupSeconds: 5, rivalStrength: 1, xMode: 'steps', selected: null, hover: null,
    run: null, checked: {}, touched: false, _last: 0, _cache: {}, _vis: {}, _rate: 0, _prev: null };
  try {
    const st = JSON.parse(localStorage.getItem(LAB_KEY) || 'null');
    if (st && typeof st === 'object') {
      ui.freshEachRace = st.fresh === true; // [orchestrator v5.3] wipe learning brains before every race
      if ([1, 0.9, 0.8].indexOf(st.strength) >= 0) ui.rivalStrength = st.strength; // [orchestrator v5.4]
      if (LAB_WARMS.indexOf(st.warmup) >= 0) ui.warmupSeconds = st.warmup;
      if (st.x === 'ms') ui.xMode = 'ms';
    }
  } catch (e) {}
  lab_css();
  const root = document.createElement('div');
  root.id = 'lab_root';
  root.innerHTML = `<div id="lab_wrap">
    <div id="lab_head"><h1>AI <span>LAB</span></h1><div id="lab_scene"></div><button class="lab_btn lab_pink" id="lab_close" type="button">CLOSE  · ESC</button></div>
    <div class="lab_grid">
      <div class="lab_col">
        <div class="lab_card"><h2>RIVALS <small>who drives each rival car</small></h2><div id="lab_slots"></div></div>
        <div class="lab_card"><h2>TRAIN <small>equal compute time for each ticked algorithm</small></h2>
          <div class="lab_checks" id="lab_checks"></div>
          <div class="lab_btns" id="lab_tbtns">
            <button class="lab_btn" data-t="10" type="button">10 s</button><button class="lab_btn" data-t="30" type="button">30 s</button><button class="lab_btn" data-t="60" type="button">60 s</button>
            <button class="lab_btn" data-t="inf" type="button">Until stopped</button>
            <button class="lab_btn lab_stop" data-t="stop" type="button">Stop</button>
            <button class="lab_btn lab_pink" data-t="bench" type="button">Benchmark lap</button>
          </div>
          <div class="lab_note">Seconds are compute time for EACH ticked algorithm. Benchmark = one greedy lap from the start line.</div>
          <div id="lab_prog"><div id="lab_ptxt">Idle.</div><div id="lab_bar"><i></i></div></div>
          <div class="lab_lbl">WARM-UP BEFORE EACH RACE (untrained rivals)</div>
          <div class="lab_btns" id="lab_warm"></div>
          <div class="lab_lbl">BEFORE EACH RACE (learning rivals)</div>
          <div class="lab_btns" id="lab_fresh"><button class="lab_btn" data-fresh="0" type="button">Keep what they learned</button><button class="lab_btn" data-fresh="1" type="button">Start from scratch</button></div>
          <div class="lab_note" id="lab_freshnote"></div>
          <div class="lab_lbl">RIVAL TOP SPEED (difficulty, all rivals)</div>
          <div class="lab_btns" id="lab_str"><button class="lab_btn" data-str="1" type="button">100%</button><button class="lab_btn" data-str="0.9" type="button">90%</button><button class="lab_btn" data-str="0.8" type="button">80%</button></div>
          <div class="lab_note">Scales every rival's top speeds (road, nitro, downhill). Your car and their learning are unchanged.</div>
          <div class="lab_note"><a href="https://github.com/Panreta/quantum-rush/blob/main/RL_MODELS.md" target="_blank" rel="noopener" style="color:#38e8ff">How each model works ↗</a></div>
        </div>
      </div>
      <div class="lab_card"><h2>LEARNING CURVES <small id="lab_xsw"></small></h2>
        <div id="lab_chartbox"><canvas id="lab_chart"></canvas></div><div id="lab_legend"></div></div>
    </div>
    <div class="lab_card"><h2>COMPARISON <small>green = best in the row · click a name to read about it</small></h2><div id="lab_tablewrap"><table id="lab_table"></table></div></div>
    <div class="lab_card"><h2>ABOUT</h2><div id="lab_about"></div></div>
  </div>`;
  document.body.appendChild(root);
  ui.root = root;
  const $ = (q) => root.querySelector(q);
  ui.el = { slots: $('#lab_slots'), checks: $('#lab_checks'), tb: $('#lab_tbtns'), ptxt: $('#lab_ptxt'), bar: $('#lab_bar'), warm: $('#lab_warm'), canvas: $('#lab_chart'),
    legend: $('#lab_legend'), table: $('#lab_table'), about: $('#lab_about'), scene: $('#lab_scene'), xsw: $('#lab_xsw') };

  function save() { try { localStorage.setItem(LAB_KEY, JSON.stringify({ warmup: ui.warmupSeconds, x: ui.xMode, fresh: !!ui.freshEachRace, strength: ui.rivalStrength })); } catch (e) {} }
  ui._save = save;

  // warm-up buttons
  LAB_WARMS.forEach((w) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'lab_btn'; b.dataset.w = w; b.textContent = w ? w + ' s' : 'Off';
    ui.el.warm.appendChild(b);
  });
  // x-axis switch
  ui.el.xsw.innerHTML = 'x axis: <a data-x="steps" style="cursor:pointer">env steps</a> | <a data-x="ms" style="cursor:pointer">compute s</a>';

  root.addEventListener('click', (e) => {
    const t = e.target.closest('button,a[data-x],.lab_chk,[data-sel],[data-reset]');
    if (!t) return;
    if (t.id === 'lab_close') { labHide(ui); return; }
    if (t.dataset.w != null) { ui.warmupSeconds = +t.dataset.w; save(); lab_syncStatic(ui); return; }
    if (t.dataset.str != null) { ui.rivalStrength = +t.dataset.str; save(); lab_syncStatic(ui); return; }
    if (t.dataset.fresh != null) { ui.freshEachRace = t.dataset.fresh === '1'; save(); lab_syncStatic(ui); return; }
    if (t.dataset.x) { ui.xMode = t.dataset.x; save(); lab_syncStatic(ui); lab_draw(ui, true); return; }
    if (t.dataset.reset) { if (!lab_busy(ui)) { try { rlResetBrain(ui.rl, t.dataset.reset); } catch (er) {} ui._cache = {}; lab_draw(ui, true); } return; }
    if (t.classList.contains('lab_chk')) { ui.touched = true; ui.checked[t.dataset.id] = !ui.checked[t.dataset.id]; ui.selected = t.dataset.id; lab_syncStatic(ui); return; }
    if (t.dataset.sel) { ui.selected = t.dataset.sel; ui._cache = {}; lab_draw(ui, true); return; }
    if (t.dataset.t) lab_trainBtn(ui, t.dataset.t);
  });
  root.addEventListener('mouseover', (e) => {
    const t = e.target.closest('[data-sel],.lab_chk,.lab_slot');
    const id = t ? (t.dataset.sel || t.dataset.id || (t.querySelector('select') || {}).value) : null;
    if (id !== ui.hover) { ui.hover = id || null; lab_drawAbout(ui); }
  });
  root.addEventListener('mouseleave', () => { ui.hover = null; lab_drawAbout(ui); });
  ui.el.slots.addEventListener('change', (e) => {
    const sel = e.target.closest('select'); if (!sel) return;
    const ids = lab_slotIds(ui); ids[+sel.dataset.i] = sel.value;
    try { rlSetSlots(ui.rl, ids); } catch (er) {}
    ui.selected = sel.value; ui.touched = false;
    if (typeof ui.onSlotsChange === 'function') ui.onSlotsChange(lab_slotIds(ui));
    lab_syncStatic(ui); lab_draw(ui, true);
  });
  window.addEventListener('keydown', (e) => {
    if (!ui.open) return;
    if (e.key === 'Escape') { labHide(ui); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && (e.target.tagName === 'SELECT' || e.key === 'Tab')) { e.stopImmediatePropagation(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  window.addEventListener('resize', () => { if (ui.open) lab_draw(ui, true); });
  return ui;
}

function lab_slotIds(ui) {
  let ids = [];
  try { ids = rlGetSlots(ui.rl).slice(); } catch (e) {}
  while (ids.length < 5) ids.push('classic');
  return ids.slice(0, 5);
}
function lab_busy(ui) { try { return !!rlIsBusy(ui.rl); } catch (e) { return false; } }
function lab_stats(ui) { try { return rlGetStats(ui.rl) || {}; } catch (e) { return {}; } }

function lab_defaultChecks(ui) {
  const sl = lab_slotIds(ui); const algos = lab_algos();
  algos.forEach((d) => { ui.checked[d.id] = sl.indexOf(d.id) >= 0 && d.id !== 'classic'; });
}

function lab_trainBtn(ui, t) {
  const ids = lab_algos().map((d) => d.id).filter((id) => ui.checked[id]);
  const stats = lab_stats(ui);
  if (t === 'stop') { try { rlTrainStop(ui.rl); } catch (e) {} return; }
  if (lab_busy(ui)) return;
  const baseline = () => { const b = {}; ids.forEach((id) => { const a = stats.algos && stats.algos[id]; b[id] = a ? lab_num(a.computeMs, 0) : 0; }); return b; };
  if (t === 'bench') {
    const bids = ids.slice(); if (bids.indexOf('classic') < 0 && lab_algos().some((d) => d.id === 'classic')) bids.unshift('classic');
    if (!bids.length) return;
    try { rlBenchStart(ui.rl, bids); } catch (e) { return; }
    ui.run = { mode: 'bench', ids: bids, t0: performance.now() };
  } else {
    const tids = ids.filter((id) => id !== 'classic'); if (!tids.length) return;
    const secs = t === 'inf' ? Infinity : +t;
    try { rlTrainStart(ui.rl, tids, secs); } catch (e) { return; }
    ui.run = { mode: 'train', ids: tids, secs, t0: performance.now(), base: (function () { const b = {}; tids.forEach((id) => { const a = stats.algos && stats.algos[id]; b[id] = a ? lab_num(a.computeMs, 0) : 0; }); return b; })(), lastMs: {}, cur: null, curT: 0 };
  }
  ui._rate = 0; ui._prev = null;
  lab_syncStatic(ui); lab_update(ui, true);
}

// re-render the parts with controls (called only when something relevant changed)
function lab_syncStatic(ui) {
  const el = ui.el; const algos = lab_algos(); const sl = lab_slotIds(ui); const busy = lab_busy(ui);
  // slots (rebuild only if structure differs, to keep an open <select> alive)
  const sig = sl.join(',') + '|' + algos.map((d) => d.id).join(',');
  if (ui._slotSig !== sig) {
    ui._slotSig = sig;
    el.slots.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const r = ui.rivals[i] || { name: 'Rival ' + (i + 1), color: '#888' };
      const row = document.createElement('div'); row.className = 'lab_slot';
      const sel = document.createElement('select'); sel.dataset.i = i;
      algos.forEach((d) => { const o = document.createElement('option'); o.value = d.id; o.textContent = d.name; if (d.id === sl[i]) o.selected = true; sel.appendChild(o); });
      if (!algos.length) { const o = document.createElement('option'); o.textContent = '(no algorithms loaded)'; sel.appendChild(o); }
      const def = algos.find((d) => d.id === sl[i]);
      row.innerHTML = '<span class="lab_swatch" style="background:' + lab_esc(r.color) + ';box-shadow:0 0 8px ' + lab_esc(r.color) + '"></span><b style="color:' + lab_esc(r.color) + '">' + lab_esc(r.name) + '</b>';
      row.appendChild(sel);
      const em = document.createElement('em'); em.textContent = def ? (LAB_FAMILY[def.family] || def.family || '') : ''; row.appendChild(em);
      el.slots.appendChild(row);
    }
  }
  // checkboxes
  if (!ui.touched) lab_defaultChecks(ui);
  const csig = algos.map((d) => d.id + (ui.checked[d.id] ? '1' : '0')).join(',');
  if (ui._chkSig !== csig) {
    ui._chkSig = csig;
    el.checks.innerHTML = algos.map((d) => '<span class="lab_chk' + (ui.checked[d.id] ? ' lab_on' : '') + '" data-id="' + lab_esc(d.id) + '" style="--c:' + lab_esc(d.color) + '"><i></i>' + (ui.checked[d.id] ? '✓ ' : '') + lab_esc(d.name) + '</span>').join('') || '<span class="lab_note">No algorithms loaded.</span>';
  }
  el.tb.querySelectorAll('button').forEach((b) => { b.disabled = b.dataset.t === 'stop' ? !busy : busy; });
  el.warm.querySelectorAll('button').forEach((b) => b.classList.toggle('lab_on', +b.dataset.w === ui.warmupSeconds));
  const fr = ui.root.querySelector('#lab_fresh'), fn = ui.root.querySelector('#lab_freshnote');
  const sr = ui.root.querySelector('#lab_str');
  if (sr) sr.querySelectorAll('button').forEach((b) => b.classList.toggle('lab_on', +b.dataset.str === ui.rivalStrength));
  if (fr) fr.querySelectorAll('button').forEach((b) => b.classList.toggle('lab_on', (b.dataset.fresh === '1') === !!ui.freshEachRace));
  if (fn) fn.textContent = !ui.freshEachRace ? 'Brains are kept between races (and saved per scene).'
    : ui.warmupSeconds > 0 ? 'Every race: all learning rivals are wiped, then learn for ' + ui.warmupSeconds + ' s each in the warm-up. A fair "who learns fastest" contest.'
    : 'Warm-up is Off, so wiped rivals will race completely untrained.';
  el.xsw.querySelectorAll('a').forEach((a) => { const on = a.dataset.x === ui.xMode; a.style.color = on ? '#fff' : '#38e8ff'; a.style.textDecoration = on ? 'underline' : 'none'; });
}

function labShow(ui) {
  if (!ui) return;
  ui.open = true; window.__quantumLabOpen = true;
  ui.root.style.display = 'block'; void ui.root.offsetWidth; ui.root.classList.add('lab_vis');
  ui.touched = false; ui._slotSig = null; ui._chkSig = null; ui._cache = {};
  const sl = lab_slotIds(ui);
  if (!ui.selected) ui.selected = sl.find((id) => id !== 'classic') || sl[0] || null;
  lab_syncStatic(ui);
  lab_update(ui, true);
  ui.root.scrollTop = 0;
}
function labHide(ui) {
  if (!ui || !ui.open) return;
  ui.open = false; window.__quantumLabOpen = false;
  ui.root.classList.remove('lab_vis');
  clearTimeout(ui._hideT);
  ui._hideT = setTimeout(() => { if (!ui.open) ui.root.style.display = 'none'; }, 320);
  if (typeof ui.onClose === 'function') ui.onClose();
}
function labIsOpen(ui) { return !!(ui && ui.open); }
function labUpdate(ui) {
  if (!ui || !ui.open) return;
  const now = performance.now();
  if (now - ui._last < 250) return;
  lab_update(ui, false);
}

function lab_update(ui, force) {
  const now = performance.now(); const dt = Math.max(0.001, (now - (ui._last || now - 250)) / 1000); ui._last = now;
  const stats = lab_stats(ui); const busy = lab_busy(ui);
  const ids = Object.keys(stats.algos || {});
  // progress
  let total = 0; ids.forEach((id) => { total += lab_num(stats.algos[id].steps, 0); });
  if (ui._prev != null && busy) { const r = Math.max(0, total - ui._prev) / dt; ui._rate = ui._rate ? ui._rate * 0.6 + r * 0.4 : r; }
  ui._prev = total;
  const run = ui.run; let txt = 'Idle. Tick algorithms, then press a time button.', prog = 0, ind = false;
  if (run && busy) {
    const rows = run.ids.map((id) => stats.algos && stats.algos[id]).filter(Boolean);
    if (run.mode === 'train') {
      run.ids.forEach((id) => { const a = stats.algos && stats.algos[id]; if (!a) return; const ms = lab_num(a.computeMs, 0); if (run.lastMs[id] != null && ms > run.lastMs[id]) { run.cur = id; run.curT = now; } run.lastMs[id] = ms; });
      if (ui.rl && ui.rl.train && ui.rl.train.current) run.cur = ui.rl.train.current;
      const def = lab_algos().find((d) => d.id === run.cur);
      let done = 0; run.ids.forEach((id) => { const a = stats.algos && stats.algos[id]; done += a ? Math.max(0, lab_num(a.computeMs, 0) - run.base[id]) : 0; });
      if (isFinite(run.secs)) { prog = Math.min(1, done / (run.secs * 1000 * run.ids.length)); txt = 'Training ' + (def ? def.name : run.ids.map((id) => (lab_algos().find((d) => d.id === id) || { name: id }).name).join(', ')) + '… ' + Math.round(prog * 100) + '%'; }
      else { ind = true; txt = 'Training ' + (def ? def.name : 'all ticked') + '… ' + (done / 1000).toFixed(0) + ' s compute so far (until stopped)'; }
      txt += '  ·  ' + lab_big(ui._rate) + ' env steps/s';
    } else {
      const doneN = rows.filter((a) => a.bench && a.bench.done).length;
      prog = doneN / Math.max(1, run.ids.length); txt = 'Benchmark lap… ' + doneN + ' / ' + run.ids.length + ' done';
    }
  } else if (run) {
    txt = run.mode === 'train' ? 'Training finished.' : 'Benchmark finished: see the table.';
    prog = 1; ui.run = null; ui._finished = txt; lab_syncStatic(ui);
  } else if (ui._finished) txt = ui._finished;
  if (busy && !ui._wasBusy) lab_syncStatic(ui);
  if (!busy && ui._wasBusy) lab_syncStatic(ui);
  ui._wasBusy = busy;
  if (busy && !run) txt = 'Working… (started elsewhere)';
  if (ui.el.ptxt.textContent !== txt) ui.el.ptxt.textContent = txt;
  ui.el.bar.classList.toggle('lab_ind', ind);
  ui.el.bar.firstChild.style.width = ind ? '' : Math.round(prog * 100) + '%';
  ui.el.scene.textContent = stats.theme ? 'Scene: ' + String(stats.theme).replace(/_/g, ' ') + ' · brains are per scene' : '';
  lab_draw(ui, force, stats);
}

function lab_draw(ui, force, stats) {
  stats = stats || lab_stats(ui);
  const algos = lab_algos();
  if (ui.selected == null && algos.length) ui.selected = algos[0].id;
  lab_drawChart(ui, stats, algos);
  lab_drawTable(ui, stats, algos);
  lab_drawAbout(ui);
}

function lab_nice(max, n) {
  if (!(max > 0)) return { max: 1, step: 0.25 };
  const raw = max / n; const p = Math.pow(10, Math.floor(Math.log10(raw))); const f = raw / p;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  return { max: Math.ceil(max / step) * step, step };
}
function lab_smooth(a, w) {
  if (w <= 1) return a.slice();
  return a.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - w + 1); j <= i; j++) { s += a[j]; n++; } return s / n; });
}

function lab_drawChart(ui, stats, algos) {
  const cv = ui.el.canvas; const box = cv.parentNode;
  const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const xk = ui.xMode === 'ms' ? 'ms' : 'steps';
  const series = []; let xmax = 0, ymax = 0;
  algos.forEach((d) => {
    const a = stats.algos && stats.algos[d.id]; const cu = a && Array.isArray(a.curve) ? a.curve : [];
    if (d.id === 'classic' || !cu.length) return;
    const pts = cu.map((p) => ({ x: lab_num(p[xk], 0) / (xk === 'ms' ? 1000 : 1), y: lab_num(p.pace, 0) })).filter((p) => isFinite(p.x) && isFinite(p.y));
    if (!pts.length) return;
    const w = Math.max(1, Math.min(9, Math.round(pts.length / 25)));
    const sm = lab_smooth(pts.map((p) => p.y), w);
    series.push({ d, pts, sm });
    pts.forEach((p, i) => { xmax = Math.max(xmax, p.x); ymax = Math.max(ymax, p.y, sm[i]); });
  });
  const ca = stats.algos && stats.algos.classic; let cpace = null;
  if (ca) cpace = lab_num(ca.recentPace) || lab_num(ca.bestPace);
  if (!cpace && ca && ca.bench && lab_num(ca.bench.lapTime) > 0 && typeof TRACK !== 'undefined' && TRACK.length) cpace = TRACK.length / ca.bench.lapTime;
  if (cpace) ymax = Math.max(ymax, cpace);
  const L = 54, R = 14, T = 12, B = 36; const pw = W - L - R, ph = H - T - B;
  const yn = lab_nice(ymax * 1.08, 5); const xn = lab_nice(xmax || (xk === 'ms' ? 10 : 1000), 6);
  const X = (v) => L + (v / xn.max) * pw, Y = (v) => T + ph - (v / yn.max) * ph;
  g.font = '11px ui-monospace,Menlo,monospace'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(6,10,24,.55)'; g.fillRect(L, T, pw, ph);
  g.strokeStyle = 'rgba(56,232,255,.12)'; g.lineWidth = 1; g.fillStyle = 'rgba(200,240,255,.7)';
  g.textAlign = 'right';
  for (let v = 0; v <= yn.max + 1e-9; v += yn.step) {
    const y = Math.round(Y(v)) + .5; g.beginPath(); g.moveTo(L, y); g.lineTo(L + pw, y); g.stroke(); g.fillText(+v.toFixed(2) + '', L - 6, y);
  }
  g.textAlign = 'center'; g.textBaseline = 'top';
  for (let v = 0; v <= xn.max + 1e-9; v += xn.step) {
    const x = Math.round(X(v)) + .5; g.beginPath(); g.moveTo(x, T); g.lineTo(x, T + ph); g.stroke();
    g.fillText(xk === 'ms' ? +v.toFixed(1) + '' : lab_big(v), x, T + ph + 5);
  }
  g.fillStyle = 'rgba(200,240,255,.55)'; g.fillText(xk === 'ms' ? 'compute seconds' : 'env steps (training experience)', L + pw / 2, H - 14);
  g.save(); g.translate(13, T + ph / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillText('pace (m/s along track)', 0, 0); g.restore();
  g.strokeStyle = 'rgba(56,232,255,.5)'; g.strokeRect(L + .5, T + .5, pw, ph);
  if (!series.length && !cpace) {
    g.fillStyle = 'rgba(200,240,255,.6)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '13px ui-monospace,Menlo,monospace';
    g.fillText('No training data yet for this scene.', L + pw / 2, T + ph / 2 - 10);
    g.fillText('Tick algorithms and press a Train button.', L + pw / 2, T + ph / 2 + 12);
  }
  g.save(); g.beginPath(); g.rect(L, T, pw, ph); g.clip();
  if (cpace) {
    g.setLineDash([7, 5]); g.strokeStyle = (ca.def && ca.def.color) || '#cfd8dc'; g.lineWidth = 1.5; g.globalAlpha = .9;
    g.beginPath(); g.moveTo(L, Y(cpace)); g.lineTo(L + pw, Y(cpace)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
  series.forEach((s) => {
    const sel = s.d.id === ui.selected; g.strokeStyle = s.d.color; g.lineJoin = 'round';
    g.globalAlpha = .2; g.lineWidth = 1; g.beginPath(); s.pts.forEach((p, i) => { i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)); }); g.stroke();
    g.globalAlpha = 1; g.lineWidth = sel ? 3 : 2; g.shadowColor = s.d.color; g.shadowBlur = sel ? 10 : 4;
    g.beginPath(); s.pts.forEach((p, i) => { i ? g.lineTo(X(p.x), Y(s.sm[i])) : g.moveTo(X(p.x), Y(s.sm[i])); }); g.stroke(); g.shadowBlur = 0;
    const lp = s.pts[s.pts.length - 1]; g.fillStyle = s.d.color; g.beginPath(); g.arc(X(lp.x), Y(s.sm[s.sm.length - 1]), 3.5, 0, 7); g.fill();
  });
  g.restore();
  const lg = series.map((s) => '<span data-sel="' + lab_esc(s.d.id) + '"' + (s.d.id === ui.selected ? ' class="lab_sel"' : '') + '><i style="background:' + lab_esc(s.d.color) + ';box-shadow:0 0 6px ' + lab_esc(s.d.color) + '"></i>' + lab_esc(s.d.name) + '</span>');
  if (cpace) lg.push('<span data-sel="classic"><i style="background:repeating-linear-gradient(90deg,' + ((ca.def && ca.def.color) || '#cfd8dc') + ' 0 5px,transparent 5px 8px)"></i>Classic baseline ' + cpace.toFixed(1) + ' m/s</span>');
  lg.push('<span style="cursor:default;color:rgba(200,240,255,.5)">thin = raw, thick = smoothed</span>');
  const lh = lg.join('');
  if (ui._cache.legend !== lh) { ui._cache.legend = lh; ui.el.legend.innerHTML = lh; }
}

function lab_drawTable(ui, stats, algos) {
  const A = stats.algos || {}; const busy = lab_busy(ui);
  const get = (id) => A[id] || {};
  const cols = algos.map((d) => ({ d, a: get(d.id) }));
  const trained = (a) => lab_num(a.episodes, 0) > 0;
  const M = [
    { k: 'Family', f: (a, d) => LAB_FAMILY[d.family] || d.family || '—', plain: 1 },
    { k: 'Episodes', f: (a) => lab_big(a.episodes), sep: 1 },
    { k: 'Env steps', f: (a) => lab_big(a.steps) },
    { k: 'Compute s', f: (a) => (lab_num(a.computeMs) != null ? (a.computeMs / 1000).toFixed(a.computeMs < 10000 ? 1 : 0) : '—') },
    { k: 'Recent pace m/s', f: (a, d) => (lab_num(a.recentPace) > 0 && (trained(a) || d.id === 'classic') ? a.recentPace.toFixed(1) : '—'), v: (a, d) => (lab_num(a.recentPace) > 0 && (trained(a) || d.id === 'classic') ? a.recentPace : null), best: 1, sep: 1 },
    { k: 'Best pace m/s', f: (a) => (lab_num(a.bestPace) > 0 ? a.bestPace.toFixed(1) : '\u2014'), v: (a) => (lab_num(a.bestPace) > 0 ? a.bestPace : null), best: 1 },
    { k: 'Fail %', f: (a) => (lab_num(a.failRate) != null && trained(a) ? Math.round(a.failRate * 100) + '%' : '—'), v: (a) => (lab_num(a.failRate) != null && trained(a) ? a.failRate : null), best: -1 },
    { k: 'Benchmark lap', f: (a) => (!a.bench ? '—' : lab_num(a.bench.lapTime) != null ? lab_time(a.bench.lapTime) + (a.bench.resets ? ' (' + a.bench.resets + ' resp.)' : '') : a.bench.done ? 'DNF' : '…'), v: (a) => (a.bench ? lab_num(a.bench.lapTime) : null), best: -1, sep: 1 },
    { k: 'Races', f: (a) => (a.race ? lab_big(a.race.races) : '—') },
    { k: 'Wins', f: (a) => (a.race ? lab_big(a.race.wins) : '—'), v: (a) => (a.race && a.race.races ? a.race.wins : null), best: 1 },
    { k: 'Avg place', f: (a) => (a.race && lab_num(a.race.avgPlace) != null && a.race.races ? a.race.avgPlace.toFixed(2) : '—'), v: (a) => (a.race && a.race.races ? lab_num(a.race.avgPlace) : null), best: -1 },
    { k: 'Best race lap', f: (a) => (a.race ? lab_time(a.race.bestLap) : '—'), v: (a) => (a.race ? lab_num(a.race.bestLap) : null), best: -1 },
    { k: 'Learned numbers', f: (a, d) => (d.id === 'classic' ? '0 (hand-coded)' : lab_num(a.params) != null ? lab_big(a.params) : '—'), sep: 1 },
  ];
  let html = '<thead><tr><th>' + (ui.warm ? '' : '') + 'Metric</th>' + cols.map((c) => '<th data-sel="' + lab_esc(c.d.id) + '" class="' + (c.d.id === ui.selected ? 'lab_selc' : '') + '" style="color:' + lab_esc(c.d.color) + ';text-shadow:0 0 8px ' + lab_esc(c.d.color) + '">' + lab_esc(c.d.name) + '</th>').join('') + '</tr></thead><tbody>';
  M.forEach((m) => {
    let bestV = null;
    if (m.best) {
      cols.forEach((c) => { const v = m.v(c.a, c.d); if (v == null) return; if (bestV == null || (m.best > 0 ? v > bestV : v < bestV)) bestV = v; });
      const n = cols.filter((c) => m.v(c.a, c.d) != null).length; if (n < 2) bestV = null;
    }
    html += '<tr' + (m.sep ? ' class="lab_sep"' : '') + '><td>' + m.k + '</td>' + cols.map((c) => {
      const txt = m.f(c.a, c.d); const v = m.best ? m.v(c.a, c.d) : null;
      const cls = (v != null && bestV != null && v === bestV ? 'lab_best ' : '') + (txt === '—' ? 'lab_dim ' : '') + (c.d.id === ui.selected ? 'lab_selc' : '');
      return '<td class="' + cls + '">' + lab_esc(txt) + '</td>';
    }).join('') + '</tr>';
  });
  html += '<tr class="lab_sep"><td>Brain</td>' + cols.map((c) => '<td>' + (c.d.id === 'classic' ? '<span class="lab_dim">—</span>' : '<button class="lab_btn" data-reset="' + lab_esc(c.d.id) + '" type="button"' + (busy ? ' disabled' : '') + '>Reset</button>') + '</td>').join('') + '</tr></tbody>';
  if (ui._cache.table !== html) { ui._cache.table = html; ui.el.table.innerHTML = html; }
}

function lab_drawAbout(ui) {
  const algos = lab_algos(); const id = ui.hover || ui.selected;
  const d = algos.find((x) => x.id === id) || algos[0];
  const html = (d ? '<div><h3 style="color:' + lab_esc(d.color) + ';text-shadow:0 0 10px ' + lab_esc(d.color) + '">' + lab_esc(d.name) + '<small>' + lab_esc(LAB_FAMILY[d.family] || d.family || '') + '</small></h3>' +
    '<p>' + lab_esc(d.desc) + '</p><p class="lab_note"><b>How it learns:</b> ' + lab_esc(d.how) + '</p></div>'
    : '<div><p>No algorithms are loaded.</p></div>') +
    '<div><p class="lab_note"><b>Pace</b> = metres of track progress per second of simulated driving; higher is faster. <b>Env steps</b> = how many driving decisions (15 per simulated second) the algorithm has practised on; learning curves plot pace against it, so you can see which method learns more from the same experience. ' +
    '<b>Benchmark</b> = one greedy lap from the start line with the race rules (off-track respawns cost time), so it is a fair single number. <b>Compute s</b> = real computer time spent training.</p>' +
    '<p class="lab_note"><b>Races are fair tests:</b> rivals never learn during a race, they drive with whatever they learned in the Lab or in the pre-race warm-up. Brains are kept separately for every scene.</p></div>';
  if (ui._cache.about !== html) { ui._cache.about = html; ui.el.about.innerHTML = html; }
}
