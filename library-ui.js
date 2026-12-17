// library-ui.js — Pestaña Biblioteca: lecciones por nivel, recomendaciones personales y ejemplos en tablero (Chess Coach, Fase 5)
// Uso: const lb = createLibrary(elemento, { getUser(), patterns });
//      lb.show(); lb.open({ theme } | { lessonId }); lb.setUser(u); lb.destroy();
// Emite eventos (burbujean desde el elemento): 'cc:train' { theme } cuando el usuario pulsa «Practicar este tema».
import { Chess } from './chess.js';
import { createPuzzleBoard } from './puzzleboard.js';
import * as S from './storage.js';
import * as TR from './trainer.js';
import * as L from './lessons.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BADGE = { good: '<span class="tag good">✓ buena jugada</span>', bad: '<span class="tag blunder">✗ error</span>', info: '' };

let cssDone = false;
function injectCss() {
  if (cssDone || typeof document === 'undefined') return;
  cssDone = true;
  const st = document.createElement('style');
  st.textContent = `
.lb-card{display:grid;gap:4px;padding:12px 14px;background:#0d1629;border:1px solid var(--line);border-radius:12px;margin:8px 0}
.lb-card.rec{border-color:#8b9cff}.lb-card button{min-height:46px;margin-top:6px}
.lb-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.lb-board{width:100%;max-width:520px;margin:8px auto}
.lb-nav{display:flex;gap:8px;max-width:520px;margin:6px auto}.lb-nav button{flex:1;min-height:48px;font-size:18px}.lb-nav button:disabled{opacity:.35}
.lb-step{padding:10px 12px;background:#10192b;border:1px solid var(--line);border-radius:12px;min-height:58px;max-width:520px;margin:6px auto}
.lb-step.good{border-color:#38c98a}.lb-step.bad{border-color:#f07178}
.lb-steps{list-style:none;padding:0;margin:8px auto;display:flex;flex-wrap:wrap;gap:6px;max-width:520px}
.lb-steps button{min-height:40px;padding:6px 10px;background:#273653;color:var(--text);border:1px solid #3b4b6b;font-weight:600}
.lb-steps button[aria-current=true]{background:var(--accent);color:#10162b}
.lb-list{padding-left:20px;margin:6px 0}.lb-list li{margin:4px 0}
.lb-actions{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0}.lb-actions button{min-height:50px;flex:1 1 200px}`;
  document.head.appendChild(st);
}

export function createLibrary(root, deps) {
  injectCss();
  const { getUser, patterns = {} } = deps;
  let user = (getUser() || '').toLowerCase(), read = new Set(), games = [], attempts = [], loading = null, category = '', current = null, exs = [];
  const themeLabel = t => (patterns[t] && patterns[t].name) || t;
  const killBoards = () => { for (const e of exs) e.board && e.board.destroy(); exs = []; };

  async function load() {
    user = (getUser() || '').toLowerCase();
    try {
      const [r, g, a] = await Promise.all([S.loadLessonsRead(user), S.loadGames(user), S.loadAttempts(user)]);
      read = new Set(r); games = g; attempts = a; return true;
    } catch (e) { killBoards(); root.innerHTML = `<div class="panel"><h2 style="margin-top:0">Biblioteca</h2><div class="note">No se pudieron leer tus datos guardados: ${esc(e.message)}. Recarga la página.</div></div>`; return false; }
  }

  function recommendations() {
    const patternGames = {};
    for (const g of games) for (const k of Object.keys(g.patterns || {})) patternGames[k] = (patternGames[k] || 0) + 1;
    return L.recommend({ patternGames, totalGames: games.length, mastery: TR.themeStats(attempts), read });
  }

  // ---------- inicio ----------
  function home() {
    killBoards(); current = null;
    const rec = recommendations(), visible = L.LESSONS.filter(l => !category || l.category === category);
    let h = '<div class="panel"><h2 style="margin:0 0 6px">Biblioteca de aprendizaje</h2><p class="muted" style="margin-top:0">Lecciones cortas en español, con ejemplos en el tablero. Las posiciones de ejemplo están comprobadas con Stockfish.</p>';
    if (rec.length) {
      h += '<h3>Recomendado para ti</h3><p class="muted" style="margin-top:0">Según tus partidas analizadas y tus ejercicios reales.</p>';
      for (const r of rec) { const l = L.byId(r.lessonId); h += `<div class="lb-card rec"><b>${esc(l.title)}</b><span class="muted">${esc(themeLabel(r.theme))} · ${l.minutes} min${r.review ? ' · ya la leíste: repaso' : ''}</span><span>${r.reasons.map(esc).join(' ')}</span><button data-a="open" data-id="${esc(l.id)}">${r.review ? 'Repasar la lección' : 'Estudiar la lección'}</button></div>`; }
    } else {
      h += '<div class="note">Todavía no tengo datos tuyos para recomendarte lecciones. Analiza tus partidas y practica en el Entrenador; mientras tanto, un buen punto de partida es «Los tres principios de la apertura».</div>';
    }
    h += `<h3>Todas las lecciones</h3><div class="row" style="margin-bottom:6px"><label class="muted" for="lbCat">Categoría:</label><select id="lbCat" aria-label="Filtrar por categoría"><option value="">Todas</option>${L.CATEGORIES.map(c => `<option${c === category ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></div>`;
    for (const lv of Object.keys(L.LEVELS)) {
      const list = visible.filter(l => String(l.level) === lv);
      if (!list.length) continue;
      h += `<h3 style="margin-bottom:0">${esc(L.LEVELS[lv])}</h3>`;
      for (const l of list) h += `<div class="lb-card"><div class="lb-top"><b>${esc(l.title)}</b>${read.has(l.id) ? '<span class="tag good">leída ✓</span>' : ''}</div><span class="muted">${esc(l.category)} · ${l.minutes} min${l.themes.length ? ' · relacionada con: ' + l.themes.map(themeLabel).map(esc).join(', ') : ''}</span><span>${esc(l.goal)}</span><button class="secondary" data-a="open" data-id="${esc(l.id)}">Abrir lección</button></div>`;
    }
    if (!visible.length) h += '<p class="muted">No hay lecciones en esa categoría.</p>';
    root.innerHTML = h + '</div>';
  }

  // ---------- lección ----------
  function positions(ex) {
    const ch = ex.fen ? new Chess(ex.fen) : new Chess();
    let last = null;
    for (const m of ex.pre || []) { const mv = ch.move(m); last = { from: mv.from, to: mv.to }; }
    const pos = [{ fen: ch.fen(), last }], labels = [];
    for (const s of ex.steps) {
      const num = ch.moveNumber(), turn = ch.turn(), mv = ch.move(s.san);
      labels.push((turn === 'w' ? num + '. ' : num + '… ') + mv.san);
      pos.push({ fen: ch.fen(), last: { from: mv.from, to: mv.to } });
    }
    return { pos, labels };
  }
  function lesson(l) {
    killBoards(); current = l;
    let h = `<div class="panel"><button class="secondary" data-a="back" style="min-height:44px">← Biblioteca</button>
<h2 style="margin:12px 0 4px">${esc(l.title)}</h2>
<div class="lb-top"><span class="tag inaccuracy" style="margin-left:0">${esc(L.LEVELS[l.level])}</span><span class="tag inaccuracy">${esc(l.category)}</span><span class="muted">${l.minutes} min</span>${read.has(l.id) ? '<span class="tag good">leída ✓</span>' : ''}</div>
<div class="note"><b>Objetivo:</b> ${esc(l.goal)}</div>${l.body.map(p => `<p>${esc(p)}</p>`).join('')}
<h3>Checklist antes de mover</h3><ul class="lb-list">${l.checklist.map(c => `<li>${esc(c)}</li>`).join('')}</ul><h3>Ejemplos en el tablero</h3>`;
    l.examples.forEach((ex, i) => {
      const { labels } = positions(ex);
      h += `<section data-ex="${i}"><h4 style="margin:14px 0 0">${esc(ex.title)}</h4><div class="lb-board"></div>
<div class="lb-nav"><button class="secondary" data-a="nav" data-ex="${i}" data-to="first" aria-label="Ir al inicio">⏮</button><button class="secondary" data-a="nav" data-ex="${i}" data-to="prev" aria-label="Jugada anterior">◀</button><button data-a="nav" data-ex="${i}" data-to="next" aria-label="Jugada siguiente">▶</button><button class="secondary" data-a="nav" data-ex="${i}" data-to="last" aria-label="Ir al final">⏭</button></div>
<div class="lb-step" role="status" aria-live="polite"></div>
<ul class="lb-steps">${labels.map((lb, k) => `<li><button data-a="goto" data-ex="${i}" data-i="${k + 1}">${esc(lb)}</button></li>`).join('')}</ul></section>`;
    });
    h += `<div class="lb-actions"><button data-a="read">${read.has(l.id) ? 'Marcar como no leída' : '✓ Marcar como leída'}</button>${l.themes.length ? '<button class="secondary" data-a="train">Practicar este tema en el Entrenador</button>' : ''}</div></div>`;
    root.innerHTML = h;
    l.examples.forEach((ex, i) => {
      const { pos, labels } = positions(ex), el = root.querySelector(`section[data-ex="${i}"]`);
      const e = { ex, pos, labels, idx: 0, el, board: createPuzzleBoard(el.querySelector('.lb-board'), { fen: pos[0].fen, flip: ex.orientation === 'b' }) };
      e.board.lock(); exs[i] = e; go(i, 0);
    });
    window.scrollTo?.({ top: 0 });
  }
  function go(i, to) {
    const e = exs[i]; if (!e) return;
    e.idx = Math.max(0, Math.min(e.pos.length - 1, to));
    const p = e.pos[e.idx], step = e.idx ? e.ex.steps[e.idx - 1] : null;
    e.board.setPosition(p.fen, { flip: e.ex.orientation === 'b', last: p.last }); e.board.lock();
    const box = e.el.querySelector('.lb-step');
    box.className = 'lb-step' + (step && step.kind !== 'info' ? ' ' + step.kind : '');
    box.innerHTML = step ? `<b>${esc(e.labels[e.idx - 1])}</b> ${BADGE[step.kind]}<br>${esc(step.note)}` : 'Posición inicial. Pulsa ▶ para ver la primera jugada.';
    const set = (to2, dis) => { const b = e.el.querySelector(`[data-to="${to2}"]`); if (b) b.disabled = dis; };
    set('first', e.idx === 0); set('prev', e.idx === 0); set('next', e.idx === e.pos.length - 1); set('last', e.idx === e.pos.length - 1);
    e.el.querySelectorAll('[data-a="goto"]').forEach(b => b.setAttribute('aria-current', String(Number(b.dataset.i) === e.idx)));
  }

  async function onClick(ev) {
    const a = ev.target.closest('[data-a]'); if (!a) return;
    switch (a.dataset.a) {
      case 'open': { const l = L.byId(a.dataset.id); if (l) lesson(l); break; }
      case 'back': home(); window.scrollTo?.({ top: 0 }); break;
      case 'nav': { const i = Number(a.dataset.ex), e = exs[i]; if (!e) break; const m = { first: 0, prev: e.idx - 1, next: e.idx + 1, last: e.pos.length - 1 }; go(i, m[a.dataset.to]); break; }
      case 'goto': go(Number(a.dataset.ex), Number(a.dataset.i)); break;
      case 'read': {
        if (!current) break;
        const now = !read.has(current.id); now ? read.add(current.id) : read.delete(current.id);
        a.textContent = now ? 'Marcar como no leída' : '✓ Marcar como leída';
        try { await S.setLessonRead(user, current.id, now); } catch (e) { a.textContent = 'No se pudo guardar'; }
        break;
      }
      case 'train': if (current && current.themes.length) root.dispatchEvent(new CustomEvent('cc:train', { bubbles: true, detail: { theme: current.themes[0] } })); break;
    }
  }
  function onChange(ev) { if (ev.target.id === 'lbCat') { category = ev.target.value; home(); } }
  root.addEventListener('click', onClick); root.addEventListener('change', onChange);

  return {
    async show() { if (await load()) { if (current) lesson(current); else home(); } },
    async open({ theme, lessonId } = {}) {
      if (!(await load())) return;
      let l = lessonId ? L.byId(lessonId) : null;
      if (!l && theme) { const list = L.lessonsForTheme(theme).slice().sort((a, b) => a.level - b.level); l = list.find(x => !read.has(x.id)) || list[0] || null; }
      if (l) lesson(l); else home();
    },
    setUser(u) { const n = (u || '').toLowerCase(); if (n !== user) { user = n; current = null; } },
    destroy() { root.removeEventListener('click', onClick); root.removeEventListener('change', onChange); killBoards(); root.innerHTML = ''; }
  };
}
