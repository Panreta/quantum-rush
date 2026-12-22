// menu.js - pre-race settings overlay. Public: createMenu, menuShow, menuHide, menuIsOpen, menuSetRivals (+ menu.onLab, menu.suspended).
const MENU_KEY = 'quantumRushSettings';
const MENU_ROWS = ['scene', 'laps', 'music', 'difficulty', 'rivals', 'start'];
// [orchestrator v5.5] difficulty = YOUR car's speed (rivals unchanged)
const MENU_DIFFS = [
  { id: 'easy', name: 'EASY', desc: 'your car 1.3× faster, nitro 1.6×' },
  { id: 'standard', name: 'STANDARD', desc: 'no change' },
  { id: 'hard', name: 'HARD', desc: 'your car 0.8× speed' },
];
const MENU_SCENES = [
  { id: 'alien', name: 'Alien Pass', desc: 'Neon pass under a ringed planet', sw: ['#0b1030', '#38e8ff', '#ff3df0', '#8a4dff', '#ffd36b'] },
  { id: 'moscow_winter', name: 'Moscow', desc: 'Snowy streets, onion domes, red towers', sw: ['#eaf3ff', '#9cc4e8', '#c8283c', '#2f6b4f', '#e8b83c'] },
  { id: 'desert', name: 'Arabian Desert', desc: 'Dunes, cacti, palm oases and mud-brick forts', sw: ['#f2d49b', '#d9a85c', '#7fc4ee', '#5b8a3c', '#a8663a'] },
  { id: 'greatwall', name: 'Great Wall', desc: 'Race along the wall through misty peaks', sw: ['#b9c9cf', '#7d9a8f', '#a58a62', '#4e6b5a', '#d9d2c0'] },
];
// v6: scenes registered by parts/scene_*.js join the list (menu order = registration order)
for (const d of (typeof WORLD_SCENE_LIST !== 'undefined' ? WORLD_SCENE_LIST : [])) {
  if (!MENU_SCENES.some((x) => x.id === d.id)) MENU_SCENES.push({ id: d.id, name: d.name || d.id, desc: d.desc || '', sw: d.sw || ['#888', '#aaa', '#ccc', '#666', '#444'] });
}
function menu_themeId(v) {
  if (v === 'moscow_summer') return 'desert'; return MENU_SCENES.some((x) => x.id === v) ? v : 'alien'; }

function menu_clamp(v, lo, hi, def) {
  v = Math.round(Number(v));
  if (!isFinite(v)) return def;
  return Math.max(lo, Math.min(hi, v));
}

function menu_css() {
  if (document.getElementById('menu_style')) return;
  const s = document.createElement('style');
  s.id = 'menu_style';
  s.textContent = `
  #menu_root{position:fixed;inset:0;z-index:50;display:none;opacity:0;transition:opacity .35s ease;align-items:center;justify-content:center;
    background:radial-gradient(ellipse at center,rgba(10,15,30,.35),rgba(4,6,16,.8));backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);
    font-family:ui-monospace,Menlo,Consolas,monospace;color:#e8fbff;user-select:none;pointer-events:auto;text-shadow:0 0 8px rgba(56,232,255,.6);overflow:auto}
  #menu_root.menu_vis{opacity:1}
  #menu_root *{box-sizing:border-box}
  #menu_panel{width:min(520px,94vw);margin:auto;padding:clamp(12px,2.4vh,26px) clamp(14px,4vw,30px);background:linear-gradient(160deg,rgba(14,22,46,.78),rgba(22,10,40,.72));
    backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(56,232,255,.4);border-radius:18px;
    box-shadow:0 0 30px rgba(56,232,255,.2),0 0 60px rgba(255,61,240,.12),inset 0 0 20px rgba(255,61,240,.08)}
  #menu_title{margin:0;text-align:center;font-size:clamp(22px,6vw,38px);font-weight:900;letter-spacing:3px;line-height:1.1;color:#fff;
    text-shadow:0 0 10px #38e8ff,0 0 24px #38e8ff,0 0 44px rgba(56,232,255,.6)}
  #menu_title span{display:block;color:#ff3df0;font-size:.62em;letter-spacing:5px;text-shadow:0 0 10px #ff3df0,0 0 26px rgba(255,61,240,.7)}
  #menu_sub{text-align:center;font-size:clamp(11px,2.8vw,14px);letter-spacing:3px;color:#9fe8ff;margin:clamp(4px,1vh,10px) 0 clamp(8px,2vh,16px);text-transform:uppercase}
  .menu_row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:clamp(6px,1.4vh,12px) clamp(10px,3vw,18px);margin-bottom:clamp(6px,1.2vh,10px);border-radius:12px;
    background:rgba(10,15,30,.55);border:1px solid rgba(56,232,255,.18);cursor:pointer;transition:border-color .15s,box-shadow .15s,background .15s}
  .menu_row.menu_focus{border-color:#38e8ff;background:rgba(20,40,70,.65);box-shadow:0 0 16px rgba(56,232,255,.55),inset 0 0 12px rgba(56,232,255,.15)}
  .menu_lbl{min-width:0}
  .menu_lbl b{display:block;font-size:clamp(13px,3.4vw,16px);letter-spacing:3px;color:#38e8ff}
  .menu_lbl small{display:block;font-size:clamp(10px,2.6vw,12px);color:rgba(200,240,255,.6);margin-top:2px;letter-spacing:1px;text-shadow:none}
  .menu_ctl{display:flex;align-items:center;gap:clamp(6px,2vw,12px)}
  .menu_btn{width:clamp(30px,8vw,38px);height:clamp(30px,8vw,38px);border-radius:10px;border:1px solid #38e8ff;background:rgba(10,15,30,.7);color:#38e8ff;
    font:bold clamp(18px,5vw,22px) ui-monospace,Menlo,monospace;line-height:1;cursor:pointer;padding:0;text-shadow:0 0 6px #38e8ff;transition:background .12s,transform .08s}
  .menu_btn:hover{background:rgba(56,232,255,.25);box-shadow:0 0 12px rgba(56,232,255,.6)}
  .menu_btn:active{transform:scale(.92)}
  #menu_laps{min-width:2ch;text-align:center;font-size:clamp(32px,9vw,46px);font-weight:bold;color:#fff;line-height:1;text-shadow:0 0 12px #38e8ff,0 0 24px rgba(56,232,255,.6)}
  #menu_bar{display:flex;gap:clamp(2px,.8vw,4px)}
  #menu_bar i{display:block;width:clamp(10px,3vw,16px);height:clamp(16px,4.4vw,24px);border-radius:3px;border:1px solid rgba(56,232,255,.4);background:rgba(10,15,30,.6)}
  #menu_bar i.on{background:linear-gradient(#fff,#38e8ff);border-color:#fff;box-shadow:0 0 8px #38e8ff}
  #menu_off{display:none;position:absolute;font-size:12px;color:#ff9af6}
  #menu_start{display:block;width:100%;margin:4px 0 clamp(8px,1.8vh,14px);padding:clamp(10px,2vh,16px);border-radius:14px;border:2px solid #ff3df0;
    background:linear-gradient(90deg,rgba(255,61,240,.3),rgba(56,232,255,.3));color:#fff;font:900 clamp(18px,5vw,26px) ui-monospace,Menlo,monospace;letter-spacing:5px;cursor:pointer;
    text-shadow:0 0 12px #ff3df0,0 0 20px #38e8ff;animation:menu_pulse 1.6s ease-in-out infinite alternate}
  #menu_start.menu_focus{border-color:#fff;outline:2px solid #38e8ff;outline-offset:3px}
  #menu_start:hover{filter:brightness(1.3)}
  @keyframes menu_pulse{from{box-shadow:0 0 10px rgba(255,61,240,.5),0 0 20px rgba(56,232,255,.2)}to{box-shadow:0 0 26px rgba(255,61,240,.95),0 0 48px rgba(56,232,255,.5)}}
  #menu_scene{min-width:0;flex:1;text-align:center;line-height:1.2}
  #menu_sname{font-size:clamp(17px,4.6vw,24px);font-weight:900;color:#fff;text-shadow:0 0 12px #38e8ff,0 0 24px rgba(56,232,255,.6)}
  #menu_sdesc{font-size:clamp(10px,2.5vw,12px);color:rgba(200,240,255,.7);margin-top:3px;text-shadow:none}
  #menu_sw{display:flex;gap:4px;justify-content:center;margin-top:6px}
  #menu_sw i{display:block;width:clamp(18px,5vw,30px);height:clamp(7px,1.4vh,10px);border-radius:3px;border:1px solid rgba(255,255,255,.35)}
  .menu_riv{flex-direction:column;align-items:stretch;gap:8px}
  .menu_rivtop{display:flex;align-items:center;justify-content:space-between;gap:10px}
  #menu_labbtn{border:1px solid #ff3df0;background:rgba(255,61,240,.18);color:#fff;border-radius:10px;padding:7px 12px;font:900 clamp(11px,2.8vw,13px) ui-monospace,Menlo,monospace;
    letter-spacing:2px;cursor:pointer;white-space:nowrap;text-shadow:0 0 8px #ff3df0;transition:background .12s,box-shadow .12s}
  #menu_labbtn:hover{background:rgba(255,61,240,.4);box-shadow:0 0 14px rgba(255,61,240,.7)}
  #menu_chips{display:flex;flex-wrap:wrap;gap:5px}
  .menu_chip{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:999px;border:1px solid var(--c,#38e8ff);background:rgba(10,15,30,.7);
    font-size:clamp(9px,2.3vw,11px);letter-spacing:1px;color:#e8fbff;text-shadow:none;white-space:nowrap}
  .menu_chip i{display:block;width:8px;height:8px;border-radius:50%;background:var(--c,#38e8ff);box-shadow:0 0 6px var(--c,#38e8ff)}
  .menu_chip em{font-style:normal;color:var(--c,#38e8ff);font-weight:bold}
  #menu_best{text-align:center;font-size:clamp(12px,3vw,15px);letter-spacing:3px;color:#ffd36b;margin:2px 0 4px;text-shadow:0 0 8px rgba(255,211,107,.6)}
  #menu_help{border-top:1px solid rgba(56,232,255,.2);padding-top:clamp(8px,1.6vh,12px);text-align:center;font-size:clamp(10px,2.6vw,12px);line-height:1.8;color:rgba(200,240,255,.75);letter-spacing:1px;text-shadow:none}
  #menu_help b{color:#ff9af6}
  `;
  document.head.appendChild(s);
}

function createMenu(initial) {
  initial = initial || {};
  let laps = menu_clamp(initial.laps, 1, 10, 3);
  let step = menu_clamp(initial.musicVolume == null ? 0.6 : initial.musicVolume * 10, 0, 10, 6);
  let diff = 'standard';
  try {
    const st = JSON.parse(localStorage.getItem(MENU_KEY) || 'null');
    if (st && typeof st === 'object') {
      laps = menu_clamp(st.laps, 1, 10, laps);
      step = menu_clamp(st.musicStep, 0, 10, step);
      if (MENU_DIFFS.some((x) => x.id === st.difficulty)) diff = st.difficulty;
    }
  } catch (e) {}

  let theme = menu_themeId(initial.theme);
  try { const t = JSON.parse(localStorage.getItem(MENU_KEY) || 'null'); if (t && typeof t === 'object') theme = menu_themeId(t.theme == null ? theme : t.theme); } catch (e) {}

  menu_css();
  const root = document.createElement('div');
  root.id = 'menu_root';
  root.innerHTML = `
    <div id="menu_panel">
      <h1 id="menu_title">QUANTUM RUSH</h1>
      <div id="menu_sub"></div>
      <div class="menu_row" data-row="0">
        <div class="menu_lbl"><b>SCENE</b></div>
        <div class="menu_ctl" style="flex:1;justify-content:flex-end"><button class="menu_btn" data-act="sc-" type="button" tabindex="-1">‹</button><div id="menu_scene"><div id="menu_sname"></div><div id="menu_sdesc"></div><div id="menu_sw"></div></div><button class="menu_btn" data-act="sc+" type="button" tabindex="-1">›</button></div>
      </div>
      <div class="menu_row" data-row="1">
        <div class="menu_lbl"><b>LAPS</b><small>rounds per race</small></div>
        <div class="menu_ctl"><button class="menu_btn" data-act="laps-" type="button" tabindex="-1">−</button><div id="menu_laps"></div><button class="menu_btn" data-act="laps+" type="button" tabindex="-1">+</button></div>
      </div>
      <div class="menu_row" data-row="2">
        <div class="menu_lbl"><b>MUSIC</b><small id="menu_mtxt"></small></div>
        <div class="menu_ctl"><button class="menu_btn" data-act="mus-" type="button" tabindex="-1">−</button><div id="menu_bar"></div><button class="menu_btn" data-act="mus+" type="button" tabindex="-1">+</button></div>
      </div>
      <div class="menu_row" data-row="3">
        <div class="menu_lbl"><b>DIFFICULTY</b><small id="menu_dtxt"></small></div>
        <div class="menu_ctl"><button class="menu_btn" data-act="dif-" type="button" tabindex="-1">‹</button><div id="menu_diff" style="min-width:104px;text-align:center;font-weight:bold;letter-spacing:1px"></div><button class="menu_btn" data-act="dif+" type="button" tabindex="-1">›</button></div>
      </div>
      <div class="menu_row menu_riv" data-row="4">
        <div class="menu_rivtop"><div class="menu_lbl"><b>RIVALS</b><small>who you race against</small></div><button id="menu_labbtn" data-act="lab" type="button" tabindex="-1">AI LAB ›</button></div>
        <div id="menu_chips"></div>
      </div>
      <div id="menu_best"></div>
      <button id="menu_start" data-row="5" type="button" tabindex="-1">START RACE</button>
      <div id="menu_help"><b>↑↓←→</b> drive · <b>SHIFT/N</b> nitro · <b>R</b> restart · <b>ESC</b> pause · <b>M</b> mute music</div>
    </div>`;
  document.body.appendChild(root);

  const m = { root, theme, highScores: {}, laps, musicStep: step, difficulty: diff, focus: 5, open: false, suspended: false, rivals: [], onChange: null, onStart: null, onLab: null, _timer: 0 };
  const $ = (id) => root.querySelector(id);
  const sname = $('#menu_sname'), sdesc = $('#menu_sdesc'), sw = $('#menu_sw'), sub = $('#menu_sub'), best = $('#menu_best');
  for (let i = 0; i < 5; i++) sw.appendChild(document.createElement('i'));
  const lapsEl = $('#menu_laps'), barEl = $('#menu_bar'), mtxt = $('#menu_mtxt');
  for (let i = 0; i < 10; i++) barEl.appendChild(document.createElement('i'));
  const rows = [$('[data-row="0"]'), $('[data-row="1"]'), $('[data-row="2"]'), $('[data-row="3"]'), $('[data-row="4"]'), $('#menu_start')];
  const diffEl = $('#menu_diff'), dtxt = $('#menu_dtxt');
  const chipsEl = $('#menu_chips');

  function settings() { return { theme: m.theme, laps: m.laps, musicVolume: m.musicStep / 10, difficulty: m.difficulty }; }
  function render() {
    const sc = MENU_SCENES.find((x) => x.id === m.theme) || MENU_SCENES[0];
    sname.textContent = sc.name; sdesc.textContent = sc.desc;
    [...sw.children].forEach((el, i) => { el.style.background = sc.sw[i]; });
    sub.textContent = sc.name + ' · 6 racers';
    const hs = m.highScores && m.highScores[m.theme + '-' + m.laps + (m.difficulty === 'standard' ? '' : '-' + m.difficulty)];
    const dd = MENU_DIFFS.find((x) => x.id === m.difficulty) || MENU_DIFFS[1];
    diffEl.textContent = dd.name; dtxt.textContent = dd.desc;
    diffEl.style.color = m.difficulty === 'easy' ? '#5dff8a' : m.difficulty === 'hard' ? '#ff5a5a' : '#38e8ff';
    best.textContent = 'BEST: ' + (typeof hs === 'number' && isFinite(hs) ? Math.round(hs).toLocaleString('en-US') : 'none');
    lapsEl.textContent = m.laps;
    [...barEl.children].forEach((el, i) => el.classList.toggle('on', i < m.musicStep));
    mtxt.textContent = m.musicStep === 0 ? 'OFF' : 'volume ' + m.musicStep + '/10';
    chipsEl.textContent = '';
    (m.rivals || []).forEach((r) => {
      const c = document.createElement('span'); c.className = 'menu_chip'; c.style.setProperty('--c', r.color || '#38e8ff');
      const dot = document.createElement('i'); const nm = document.createElement('span'); nm.textContent = String(r.name || '').toUpperCase() + ' \u00b7 ';
      const al = document.createElement('em'); al.textContent = String(r.short || r.algo || '?').toUpperCase();
      c.appendChild(dot); c.appendChild(nm); c.appendChild(al); chipsEl.appendChild(c);
    });
    rows.forEach((r, i) => r.classList.toggle('menu_focus', i === m.focus));
  }
  function save() {
    try { localStorage.setItem(MENU_KEY, JSON.stringify({ theme: m.theme, laps: m.laps, musicStep: m.musicStep, difficulty: m.difficulty })); } catch (e) {}
  }
  function change(which, d) {
    if (which === 0) {
      const i = MENU_SCENES.findIndex((x) => x.id === m.theme);
      m.theme = MENU_SCENES[(i + d + MENU_SCENES.length) % MENU_SCENES.length].id;
    } else if (which === 1) {
      const v = menu_clamp(m.laps + d, 1, 10, m.laps);
      if (v === m.laps) return;
      m.laps = v;
    } else if (which === 2) {
      const v = menu_clamp(m.musicStep + d, 0, 10, m.musicStep);
      if (v === m.musicStep) return;
      m.musicStep = v;
    } else if (which === 3) {
      const i = MENU_DIFFS.findIndex((x) => x.id === m.difficulty);
      const j = Math.max(0, Math.min(MENU_DIFFS.length - 1, i + d));
      if (j === i) return;
      m.difficulty = MENU_DIFFS[j].id;
    } else return;
    render(); save();
    if (typeof m.onChange === 'function') m.onChange(settings());
  }
  function start() {
    save();
    if (typeof m.onStart === 'function') m.onStart(settings());
  }
  function openLab() { save(); if (typeof m.onLab === 'function') m.onLab(); }
  m._start = start;
  m._render = render;

  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    const row = e.target.closest('[data-row]');
    if (row) { m.focus = +row.dataset.row; }
    if (btn) {
      const a = btn.dataset.act;
      if (a === 'sc-') change(0, -1); else if (a === 'sc+') change(0, 1);
      else if (a === 'laps-') change(1, -1); else if (a === 'laps+') change(1, 1);
      else if (a === 'mus-') change(2, -1); else if (a === 'mus+') change(2, 1);
      else if (a === 'dif-') change(3, -1); else if (a === 'dif+') change(3, 1);
      else if (a === 'lab') { render(); openLab(); return; }
    } else if (e.target.closest('#menu_start')) { render(); start(); return; }
    render();
  });

  window.addEventListener('keydown', (e) => {
    if (!m.open || m.suspended || window.__quantumLabOpen) return;
    let k = e.key;
    const map = { w: 'ArrowUp', W: 'ArrowUp', s: 'ArrowDown', S: 'ArrowDown', a: 'ArrowLeft', A: 'ArrowLeft', d: 'ArrowRight', D: 'ArrowRight' };
    if (map[k]) k = map[k];
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'ArrowUp' || k === 'ArrowDown') {
      m.focus = (m.focus + (k === 'ArrowUp' ? 5 : 1)) % 6; render();
    } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
      change(m.focus, k === 'ArrowLeft' ? -1 : 1);
    } else if (k === 'Enter' || k === ' ' || k === 'Spacebar') {
      if (m.focus === 4) openLab(); else start();
    } else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  render();
  return m;
}

function menuShow(menu) {
  clearTimeout(menu._timer);
  menu.open = true;
  menu.focus = 5;
  menu.root.style.display = 'flex';
  void menu.root.offsetWidth;
  menu.root.classList.add('menu_vis');
  // refresh focus highlight
  menu.root.querySelectorAll('.menu_focus').forEach((el) => el.classList.remove('menu_focus'));
  menu.root.querySelector('#menu_start').classList.add('menu_focus');
  if (menu._render) menu._render();
}

function menuHide(menu) {
  menu.open = false;
  menu.root.classList.remove('menu_vis');
  clearTimeout(menu._timer);
  menu._timer = setTimeout(() => { if (!menu.open) menu.root.style.display = 'none'; }, 380);
}

function menuIsOpen(menu) {
  return !!(menu && menu.open);
}

function menuGetSettings(menu) {
  return { theme: menu.theme, laps: menu.laps, musicVolume: menu.musicStep / 10, difficulty: menu.difficulty || 'standard' };
}

function menuSetRivals(menu, rivals) {
  menu.rivals = Array.isArray(rivals) ? rivals : [];
  if (menu._render) menu._render();
}

function menuSetHighScores(menu, map) {
  menu.highScores = map && typeof map === 'object' ? map : {};
  if (menu._render) menu._render();
}
