// board.js — Tablero interactivo y revisión de partida (Chess Coach, Fase 1)
// Uso: const rv = createReview(elemento, { pgn, userColor:'w'|'b', names, patterns });
//      rv.update(resultadoDelAnalisis | null); rv.pause(); rv.destroy();
import { Chess } from './chess.js';
import { fmtEval, winPct, mateIn, isMate, stateLabel } from './evaluation.js';

const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const FILES = 'abcdefgh';
const PIECE_NAME = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
const SEV = { blunder: 0, mistake: 1, inaccuracy: 2 };
const sig = row => !!(row && row.cls && row.cls !== 'good'); // al menos una imprecisión
const wlOf = r => (r.wl ?? r.loss ?? 0);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const moveNum = j => `${Math.floor(j / 2) + 1}${j % 2 ? '…' : '.'}`;

let cssDone = false;
function injectCss() {
  if (cssDone || typeof document === 'undefined') return;
  cssDone = true;
  const st = document.createElement('style');
  st.textContent = `
.rv{display:grid;gap:12px;margin-top:12px;outline:none}
.rv-left,.rv-right{min-width:0}
@media(min-width:780px){.rv{grid-template-columns:minmax(300px,480px) 1fr;align-items:start}}
.rv-board{display:block;width:100%;height:auto;aspect-ratio:1/1;border-radius:10px;touch-action:manipulation;user-select:none;-webkit-user-select:none}
.rv-board text{font-family:'Noto Sans Symbols 2','Segoe UI Symbol','DejaVu Sans','Apple Symbols',sans-serif}
.rv-board .pw{fill:#fff}
.rv-board .pb{fill:#15171c}
.rv-board .ow{fill:#111;stroke:#111;stroke-width:.9;stroke-linejoin:round}
.rv-board .ob{fill:#f3f3f3;stroke:#f3f3f3;stroke-width:.7;stroke-linejoin:round}
.rv-name{display:flex;justify-content:space-between;font-size:13px;color:var(--muted);padding:4px 2px}
.rv-evbar{height:12px;background:#10192b;border:1px solid var(--line);border-radius:7px;overflow:hidden;margin:6px 0}
.rv-evbar i{display:block;height:100%;background:#e9edf7;width:50%;transition:width .2s}
.rv-ctrl{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
.rv-ctrl button{min-height:48px;font-size:20px;padding:6px 0}
.rv-ctrl button[data-act=play]{font-size:13px}
.rv-cap{margin-top:8px;padding:10px 12px;min-height:48px;background:#10192b;border:1px solid var(--line);border-radius:12px}
.rv-tabs{display:flex;gap:8px;margin-bottom:8px}
.rv-tabs button{flex:1;min-height:44px}
.rv-tabs button[aria-pressed=true]{background:var(--accent);color:#10162b}
.rv-list{position:relative;max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:12px;background:#10192b;padding:6px}
.rv-row{display:grid;grid-template-columns:34px 1fr 1fr;gap:4px;align-items:center}
.rv .mv,.rv .sv{background:transparent;color:var(--text);border:1px solid transparent;border-radius:8px;padding:9px 8px;text-align:left;font-weight:600;min-height:44px}
.rv .sv{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%}
.rv .mv[aria-current=true],.rv .sv[aria-current=true]{background:#2b3a63;border-color:var(--accent)}
.rv .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-left:6px}
.rv .d-blunder{background:#ff8585}.rv .d-mistake{background:#ffd27a}.rv .d-inaccuracy{background:#8b9cff}
.rv-panel{margin-top:10px;padding:12px 14px;background:#10192b;border-left:3px solid var(--accent);border-radius:8px;color:#cbd5e8;font-size:14px}
.rv-panel p{margin:6px 0}
.rv-empty{padding:12px;color:var(--muted)}`;
  document.head.appendChild(st);
}

export function createReview(root, opts) {
  injectCss();
  const { pgn, userColor = 'w', names = {}, patterns = {}, speed = 1000 } = opts;
  const game = new Chess();
  game.loadPgn(pgn); // lanza error si el PGN no es válido
  const plies = game.history({ verbose: true });
  if (!plies.length) throw new Error('El PGN no contiene jugadas.');
  const N = plies.length;
  const fens = [plies[0].before, ...plies.map(m => m.after)];
  let ply = 0, flip = userColor === 'b', view = 'chrono', analysis = null, timer = null;

  const rowAt = j => (analysis && analysis.status === 'ok' && analysis.rows[j]) || null;
  const isUser = j => plies[j].color === userColor;
  const sanOf = (fen, uci) => {
    try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch (e) { return null; }
  };
  const facts = m => {
    const f = [];
    if (m.san.includes('#')) f.push('da mate'); else if (m.san.includes('+')) f.push('da jaque');
    if (m.captured) f.push('captura un ' + PIECE_NAME[m.captured]);
    if (m.isKingsideCastle() || m.isQueensideCastle()) f.push('enroca');
    if (m.promotion) f.push('corona');
    return f;
  };

  root.innerHTML = `<div class="rv" tabindex="0" aria-label="Revisión de la partida. Usa las flechas del teclado para avanzar o retroceder.">
  <div class="rv-left">
    <div class="rv-name" data-top></div>
    <svg class="rv-board" viewBox="0 0 80 80" role="img" aria-label="Tablero"></svg>
    <div class="rv-name" data-bot></div>
    <div class="rv-evbar" role="img" aria-label="Barra de evaluación"><i></i></div>
    <div class="rv-ctrl">
      <button class="secondary" data-act="start" aria-label="Ir al inicio">⏮</button>
      <button class="secondary" data-act="prev" aria-label="Jugada anterior">◀</button>
      <button class="secondary" data-act="next" aria-label="Jugada siguiente">▶</button>
      <button class="secondary" data-act="end" aria-label="Ir al final">⏭</button>
      <button class="secondary" data-act="play" aria-label="Reproducir automáticamente">Auto</button>
      <button class="secondary" data-act="flip" aria-label="Girar el tablero">⇅</button>
    </div>
    <div class="rv-cap" aria-live="polite"></div>
  </div>
  <div class="rv-right">
    <div class="rv-tabs">
      <button class="secondary" data-view="chrono" aria-pressed="true">Cronológico</button>
      <button class="secondary" data-view="sev" aria-pressed="false">Por gravedad</button>
    </div>
    <div class="rv-list"></div>
    <div class="rv-panel"></div>
  </div>
</div>`;
  const $ = s => root.querySelector(s);
  const el = { rv: $('.rv'), svg: $('.rv-board'), top: $('[data-top]'), bot: $('[data-bot]'), bar: $('.rv-evbar i'), cap: $('.rv-cap'), list: $('.rv-list'), panel: $('.rv-panel'), play: $('[data-act=play]') };

  // ---------- tablero ----------
  const xy = sq => { const f = FILES.indexOf(sq[0]), r = Number(sq[1]) - 1; return flip ? [7 - f, r] : [f, 7 - r]; };
  const center = sq => { const [x, y] = xy(sq); return [x * 10 + 5, y * 10 + 5]; };
  function arrowSvg(uci, color) {
    const [x1, y1] = center(uci.slice(0, 2)), [x2, y2] = center(uci.slice(2, 4));
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, head = 3.4;
    const bx = x2 - ux * head, by = y2 - uy * head, px = -uy * head * 0.55, py = ux * head * 0.55;
    return `<g opacity=".88"><line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/><polygon points="${x2},${y2} ${bx + px},${by + py} ${bx - px},${by - py}" fill="${color}"/></g>`;
  }
  function drawBoard() {
    const ch = new Chess(fens[ply]), last = ply > 0 ? plies[ply - 1] : null, row = ply > 0 ? rowAt(ply - 1) : null;
    let s = '';
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const file = flip ? 7 - f : f, rank = flip ? r : 7 - r, light = (file + rank) % 2 === 1;
      s += `<rect x="${f * 10}" y="${r * 10}" width="10" height="10" fill="${light ? '#cfd6ee' : '#6f7fb3'}"/>`;
      const tc = light ? '#6f7fb3' : '#cfd6ee';
      if (f === 0) s += `<text x=".7" y="${r * 10 + 2.8}" font-size="2.4" fill="${tc}" font-family="sans-serif">${rank + 1}</text>`;
      if (r === 7) s += `<text x="${f * 10 + 9.4}" y="79.2" font-size="2.4" text-anchor="end" fill="${tc}" font-family="sans-serif">${FILES[file]}</text>`;
    }
    const hl = (sq, color) => { const [x, y] = xy(sq); return `<rect x="${x * 10}" y="${y * 10}" width="10" height="10" fill="${color}"/>`; };
    if (last) s += hl(last.from, 'rgba(255,214,102,.55)') + hl(last.to, 'rgba(255,214,102,.55)');
    if (ch.inCheck()) for (const rr of ch.board()) for (const p of rr) if (p && p.type === 'k' && p.color === ch.turn()) s += hl(p.square, 'rgba(255,90,90,.6)');
    for (const rr of ch.board()) for (const p of rr) {
      if (!p) continue;
      const [x, y] = xy(p.square);
      const pos = `x="${x * 10 + 5}" y="${y * 10 + 5}" dy=".35em" font-size="8.6" text-anchor="middle"`, g = GLYPH[p.type] + '\uFE0E';
      s += `<text class="${p.color === 'w' ? 'ow' : 'ob'}" ${pos}>${g}</text><text class="${p.color === 'w' ? 'pw' : 'pb'}" data-sq="${p.square}" data-p="${p.color}${p.type}" ${pos}>${g}</text>`;
    }
    if (sig(row) && row.best && row.best !== row.uci && row.loss !== null) s += arrowSvg(row.best, '#38c98a');
    el.svg.innerHTML = s;
    const bottom = flip ? 'b' : 'w', label = c => `<span>${esc(names[c] || (c === 'w' ? 'Blancas' : 'Negras'))}${c === userColor ? ' (tú)' : ''}</span><span>${c === 'w' ? 'Blancas' : 'Negras'}</span>`;
    el.bot.innerHTML = label(bottom); el.top.innerHTML = label(bottom === 'w' ? 'b' : 'w');
    const ev = ply > 0 ? (row ? row.evAfter : null) : (rowAt(0) ? rowAt(0).evBefore : null);
    el.bar.style.width = winPct(ev) + '%';
    el.bar.parentElement.setAttribute('aria-label', 'Evaluación: ' + fmtEval(ev) + ' (a favor de las blancas si es positiva)');
  }

  // ---------- textos ----------
  function caption() {
    if (ply === 0) return '<b>Posición inicial</b><div class="muted">Usa ◀ ▶ o toca una jugada de la lista.</div>';
    const j = ply - 1, m = plies[j], row = rowAt(j);
    let h = `<b>${moveNum(j)} ${esc(m.san)}</b> <span class="muted">· ${isUser(j) ? 'tu jugada' : 'jugada del rival'}</span>`;
    if (row && row.loss !== null) {
      if (isUser(j)) h += ` <span class="tag ${row.cls}">${esc(row.label)}</span>`;
      h += `<div class="muted">Evaluación: ${fmtEval(row.evBefore)} → ${fmtEval(row.evAfter)} · positiva = ventaja de blancas</div>`;
      if (sig(row) && row.best && row.best !== row.uci) h += '<div class="muted">Flecha verde: mejor alternativa de Stockfish.</div>';
    } else h += `<div class="muted">${analysis ? 'Sin evaluación para esta jugada.' : 'Analiza la partida para ver la evaluación.'}</div>`;
    return h;
  }
  function panel() {
    if (ply === 0) return '<p>Selecciona una jugada para ver su explicación.</p>';
    const j = ply - 1, m = plies[j], row = rowAt(j), mine = isUser(j);
    let h = `<p><b>${moveNum(j)} ${esc(m.san)}</b> · ${mine ? 'tu jugada' : 'jugada del rival'}</p>`;
    if (!analysis) return h + '<p class="muted">Pulsa «Analizar» para obtener la evaluación y la explicación de esta jugada.</p>';
    if (analysis.status !== 'ok' || !row || row.loss === null) return h + '<p class="muted">No hay evaluación disponible para esta jugada.</p>';
    h += `<p>Evaluación antes: <b>${fmtEval(row.evBefore)}</b> · después: <b>${fmtEval(row.evAfter)}</b> · pérdida de la jugada: <b>${row.loss.toFixed(2)}</b> peones${row.wl !== undefined ? ` (<b>−${row.wl.toFixed(1)}</b> puntos de probabilidad de ganar)` : ''}. <span class="muted">Positiva = ventaja de blancas. Clasificación orientativa; no es la precisión oficial de Chess.com.</span></p>`;
    const uw = sc => (userColor === 'w' ? winPct(sc) : 100 - winPct(sc));
    if (row.evBefore !== null && row.evAfter !== null) {
      const b0 = stateLabel(uw(row.evBefore)), a0 = stateLabel(uw(row.evAfter));
      h += b0 === a0 ? `<p>Desde tu punto de vista, la posición sigue siendo: <b>${b0}</b>.</p>` : `<p>Desde tu punto de vista pasó de <b>${b0}</b> a <b>${a0}</b>.</p>`;
    }
    const best = row.best ? sanOf(row.fen, row.best) : null;
    if (best && row.best === row.uci) h += '<p>Fue la jugada preferida por Stockfish.</p>';
    else if (best) { const f = facts(best); h += `<p>Mejor alternativa de Stockfish: <b>${esc(best.san)}</b>${f.length ? ' (' + f.join(', ') + ')' : ''}.</p>`; }
    const sgn = v => (v > 0 ? 1 : -1), who = v => (v > 0 ? 'las blancas' : 'las negras');
    if (isMate(row.evAfter) && !(isMate(row.evBefore) && sgn(row.evBefore) === sgn(row.evAfter))) h += `<p>Tras esta jugada Stockfish ve un <b>mate forzado de ${who(row.evAfter)} en ${mateIn(row.evAfter)}</b>.</p>`;
    else if (isMate(row.evBefore) && !isMate(row.evAfter) && sgn(row.evBefore) === (plies[j].color === 'w' ? 1 : -1)) h += `<p>Antes de esta jugada había un <b>mate forzado en ${mateIn(row.evBefore)}</b>${best ? ' con ' + esc(best.san) : ''}.</p>`;
    if (sig(row) && row.reply) {
      const r = sanOf(row.fenAfter, row.reply);
      if (r) {
        const w = [];
        if (r.captured) w.push((mine ? 'captura tu ' : 'captura su ') + PIECE_NAME[r.captured]);
        if (r.san.includes('#')) w.push('da mate'); else if (r.san.includes('+')) w.push('da jaque');
        if (w.length) h += `<p>${mine ? 'Respuesta más fuerte del rival' : 'Tu mejor respuesta'}: <b>${esc(r.san)}</b> (${w.join(', ')}).</p>`;
      }
    }
    if (mine && row.patterns && row.patterns.length) {
      h += row.patterns.map(p => { const d = patterns[p.key] || {}; return `<p><b>${esc(d.name || p.key)}</b> <span class="tag ${d.evidence === 'alta' ? 'good' : 'inaccuracy'}">${d.evidence === 'alta' ? 'evidencia sólida' : 'heurística: probable'}</span><br>${esc(p.text)}.</p>`; }).join('');
      const tip = patterns[row.patterns[0].key] && patterns[row.patterns[0].key].tip;
      if (tip) h += `<p><b>Recomendación:</b> ${esc(tip)}</p>`;
    } else if (mine && (row.cls === 'blunder' || row.cls === 'mistake')) {
      h += '<p><i>Diagnóstico incierto:</i> Stockfish detecta una pérdida de evaluación, pero no hay evidencia suficiente para asignar un patrón concreto. Revisa la posición en el tablero.</p>';
    }
    return h;
  }

  // ---------- lista de jugadas ----------
  const mvBtn = j => {
    const row = rowAt(j), d = (row && row.loss !== null && isUser(j) && row.cls !== 'good') ? `<i class="dot d-${row.cls}"></i>` : '';
    return `<button class="mv" data-ply="${j + 1}">${esc(plies[j].san)}${d}</button>`;
  };
  function drawList() {
    el.rv.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    let h = '';
    if (view === 'chrono') {
      for (let j = 0; j < N; j += 2) h += `<div class="rv-row"><span class="muted">${j / 2 + 1}.</span>${mvBtn(j)}${j + 1 < N ? mvBtn(j + 1) : '<span></span>'}</div>`;
    } else if (!analysis || analysis.status !== 'ok') {
      h = '<div class="rv-empty">Analiza la partida para ver tus errores ordenados por gravedad.</div>';
    } else {
      const items = analysis.rows.map((r, j) => ({ r, j })).filter(({ r, j }) => isUser(j) && r.loss !== null && r.cls !== 'good')
        .sort((a, b) => SEV[a.r.cls] - SEV[b.r.cls] || wlOf(b.r) - wlOf(a.r));
      h = items.length ? items.map(({ r, j }) => `<button class="sv" data-ply="${j + 1}"><span>${moveNum(j)} ${esc(r.san)}</span><span><span class="tag ${r.cls}">${esc(r.label)}</span> −${r.loss.toFixed(2)}</span></button>`).join('')
        : '<div class="rv-empty">No hay errores ni imprecisiones en tus jugadas. ¡Buen trabajo!</div>';
    }
    el.list.innerHTML = h;
    mark();
  }
  function mark() {
    el.list.querySelectorAll('[aria-current]').forEach(e => e.removeAttribute('aria-current'));
    const t = el.list.querySelector(`[data-ply="${ply}"]`);
    if (t) { t.setAttribute('aria-current', 'true'); el.list.scrollTop = Math.max(0, t.offsetTop - el.list.clientHeight / 2 + t.offsetHeight / 2); }
  }

  // ---------- navegación ----------
  function render() { drawBoard(); el.cap.innerHTML = caption(); el.panel.innerHTML = panel(); mark(); }
  function goTo(p) { ply = Math.max(0, Math.min(N, p)); render(); }
  function pause() { if (timer) { clearInterval(timer); timer = null; } el.play.textContent = 'Auto'; el.play.setAttribute('aria-label', 'Reproducir automáticamente'); }
  function play() {
    if (ply >= N) goTo(0);
    el.play.textContent = 'Pausa'; el.play.setAttribute('aria-label', 'Pausar');
    timer = setInterval(() => { if (ply >= N) pause(); else goTo(ply + 1); }, speed);
  }
  const actions = { start: () => { pause(); goTo(0); }, prev: () => { pause(); goTo(ply - 1); }, next: () => { pause(); goTo(ply + 1); }, end: () => { pause(); goTo(N); }, play: () => (timer ? pause() : play()), flip: () => { flip = !flip; render(); } };
  function onClick(e) {
    const a = e.target.closest('[data-act]'), v = e.target.closest('[data-view]'), p = e.target.closest('[data-ply]');
    if (a && actions[a.dataset.act]) actions[a.dataset.act]();
    else if (v) { view = v.dataset.view; drawList(); }
    else if (p) { pause(); goTo(Number(p.dataset.ply)); }
  }
  function onKey(e) {
    const k = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'start', End: 'end' }[e.key];
    if (k) { e.preventDefault(); actions[k](); }
  }
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKey);

  drawList(); render();
  return {
    update(a) { analysis = a; drawList(); render(); },
    pause, goTo,
    state: () => ({ ply, flip, view, playing: !!timer, total: N }),
    destroy() { pause(); root.removeEventListener('click', onClick); root.removeEventListener('keydown', onKey); root.innerHTML = ''; }
  };
}
