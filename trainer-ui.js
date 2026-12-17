// trainer-ui.js — Interfaz del entrenador adaptativo (Chess Coach, Fase 3)
// Uso: const tr = createTrainer(elemento, { evaluate(fen, depth) -> {score, best}, patterns, getUser(), isBusy() });
//      tr.ingest(analyses, games, user, depth); tr.show(); tr.leave(); tr.setUser(u); tr.isEvaluating(); tr.destroy();
import { Chess } from './chess.js';
import { createPuzzleBoard } from './puzzleboard.js';
import * as S from './storage.js';
import * as TR from './trainer.js';
import { fmtEval, winPct, stateLabel } from './evaluation.js';

const PIECE_NAME = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stars = d => '★'.repeat(d) + '☆'.repeat(3 - d);
const fmtDate = ts => new Date(ts).toLocaleDateString('es-MX', { dateStyle: 'medium' });
const fmtTime = ms => (ms < 60000 ? Math.round(ms / 1000) + ' s' : Math.floor(ms / 60000) + ' min ' + Math.round((ms % 60000) / 1000) + ' s');
const RESULT_TXT = { correct: 'A la primera', assisted: 'Con ayuda', fail: 'Fallado' };
const facts = m => {
  const f = [];
  if (m.san.includes('#')) f.push('da mate'); else if (m.san.includes('+')) f.push('da jaque');
  if (m.captured) f.push('captura un ' + PIECE_NAME[m.captured]);
  if (m.isKingsideCastle() || m.isQueensideCastle()) f.push('enroca');
  return f;
};

let cssDone = false;
function injectCss() {
  if (cssDone || typeof document === 'undefined') return;
  cssDone = true;
  const st = document.createElement('style');
  st.textContent = `
.tr-wrap{display:grid;gap:12px}
@media(min-width:780px){.tr-wrap.ex{grid-template-columns:minmax(300px,480px) 1fr;align-items:start}}
.tr-boardbox{width:100%;max-width:520px;margin:0 auto}
.tr-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px}
.tr-msg{min-height:52px;padding:10px 12px;background:#10192b;border:1px solid var(--line);border-radius:12px}
.tr-msg.ok{border-color:#38c98a}.tr-msg.no{border-color:#f07178}
.tr-actions{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
.tr-actions button{min-height:48px;flex:1 1 120px}
.tr-actions button[hidden]{display:none}
.tr-teach{padding:12px 14px;background:#10192b;border-left:3px solid var(--accent);border-radius:8px;color:#cbd5e8;font-size:14px}
.tr-teach p{margin:6px 0}
.tr-theme{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:10px 12px;background:#0d1629;border:1px solid var(--line);border-radius:12px;margin:8px 0}
.tr-bar{grid-column:1/-1;height:7px;background:#26334e;border-radius:9px;overflow:hidden;margin-top:4px}
.tr-bar i{display:block;height:100%;background:linear-gradient(90deg,#8395ff,#65d8b0)}
.tr-big{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}
.tr-big button{min-height:50px;flex:1 1 200px}`;
  document.head.appendChild(st);
}

export function createTrainer(root, deps) {
  injectCss();
  const { evaluate, patterns = {}, getUser, isBusy = () => false } = deps;
  let user = (getUser() || '').toLowerCase(), exercises = [], attempts = [], loaded = false, loading = null;
  let session = null, cur = null, board = null, evaluating = false, persistent = true, visible = false, saveError = false;
  const themeName = k => (k === TR.GENERAL ? 'Error sin patrón claro' : (patterns[k] && patterns[k].name) || k);
  const q = s => root.querySelector(s), btn = n => root.querySelector(`[data-a="${n}"]`);
  const msg = (html, cls = '') => { const m = q('#trMsg'); if (m) { m.className = 'tr-msg ' + cls; m.innerHTML = html; } };
  const killBoard = () => { if (board) { board.destroy(); board = null; } };

  async function refresh() {
    if (loading) return loading;
    loading = (async () => {
      user = (getUser() || '').toLowerCase();
      try {
        [exercises, attempts] = await Promise.all([S.loadExercises(user), S.loadAttempts(user)]);
        persistent = await S.isPersistent();
        loaded = true;
      } catch (e) {
        root.innerHTML = `<div class="panel"><h2 style="margin-top:0">Entrenador</h2><div class="note">No se pudieron leer tus datos guardados: ${esc(e.message)}. Recarga la página.</div></div>`;
        return;
      }
      if (!session) home();
    })().finally(() => { loading = null; });
    return loading;
  }

  // ---------- inicio ----------
  function home() {
    killBoard(); session = null; cur = null;
    const now = Date.now(), due = exercises.filter(e => (e.due || 0) <= now).length, stats = TR.themeStats(attempts);
    const first = attempts.filter(a => a.result === 'correct').length, themes = [...new Set(exercises.map(e => e.theme))];
    const busy = isBusy(), nd = TR.nextDue(exercises, now);
    let h = '<div class="panel"><h2 style="margin:0 0 6px">Entrenador personal</h2>';
    if (!persistent) h += '<div class="note">Tu navegador no permite guardar datos (¿modo privado?). Tu progreso se perderá al cerrar la pestaña.</div>';
    if (!exercises.length) {
      h += `<p class="muted">Aún no hay ejercicios para <b>${esc(user || 'tu usuario')}</b>. Analiza tus partidas en la pestaña «Análisis»: con tus blunders y errores graves confirmados por Stockfish se crean ejercicios de «encuentra la mejor jugada». No se inventan posiciones.</p></div>`;
      root.innerHTML = h; return;
    }
    h += `<p class="muted" style="margin-top:0">Sesiones cortas con posiciones de tus propias partidas. La dificultad se ajusta a tus resultados reales.</p>
<div class="cards"><div class="metric"><b>${exercises.length}</b><span>Ejercicios guardados</span></div><div class="metric"><b>${due}</b><span>Pendientes de repaso</span></div><div class="metric"><b>${attempts.length}</b><span>Ejercicios resueltos</span></div><div class="metric"><b>${attempts.length ? Math.round(first / attempts.length * 100) + '%' : '—'}</b><span>Aciertos a la primera</span></div></div>
<h3>Tus temas</h3>`;
    for (const t of themes) {
      const st = stats[t], lvl = TR.levelOf(st), n = exercises.filter(e => e.theme === t).length;
      h += `<div class="tr-theme"><b>${esc(themeName(t))}</b><span class="tag ${lvl === 'dominado' ? 'good' : lvl === 'débil' ? 'blunder' : 'inaccuracy'}">${lvl}</span><span class="muted">${n} ejercicio${n === 1 ? '' : 's'}${st ? ' · ' + st.n + ' resuelto' + (st.n === 1 ? '' : 's') : ''} · dificultad objetivo ${stars(TR.targetDifficulty(st))}</span>${st ? `<span class="muted">${Math.round(st.mastery * 100)}%</span><div class="tr-bar"><i style="width:${Math.round(st.mastery * 100)}%"></i></div>` : ''}</div>`;
    }
    h += '<div class="tr-big">';
    if (busy) h += '<div class="note">El análisis de partidas está en curso. Cuando termine podrás entrenar.</div>';
    else if (due) h += `<button data-a="start">Empezar sesión (${Math.min(10, due)} ejercicio${Math.min(10, due) === 1 ? '' : 's'})</button>`;
    else h += `<div class="note">No tienes ejercicios pendientes${nd ? '. Próximo repaso: ' + fmtDate(nd) : ''}.</div><button data-a="force">Practicar de todos modos</button>`;
    h += '</div><button class="secondary" data-a="clear">Borrar mis datos de entrenamiento</button></div>';
    root.innerHTML = h;
  }

  function startSession(opts = {}) {
    if (isBusy() || evaluating) return;
    const list = TR.buildSession(exercises, attempts, { size: 10, ...opts });
    if (!list.length) { home(); return; }
    session = { list, idx: 0, results: [] };
    showExercise();
  }

  // ---------- ejercicio ----------
  function showExercise() {
    killBoard();
    const ex = session.list[session.idx];
    cur = { ex, tries: 0, hinted: false, t0: performance.now(), done: false, lastAnswer: null };
    root.innerHTML = `<div class="panel"><div class="tr-wrap ex">
<div><div class="tr-boardbox" id="trBoard"></div></div>
<div>
 <div class="tr-head"><b>Ejercicio ${session.idx + 1} de ${session.list.length}</b><span class="tag inaccuracy">${esc(themeName(ex.theme))}</span><span class="muted" title="Dificultad estimada">${stars(ex.difficulty)}</span></div>
 <p style="margin:6px 0">Juegan <b>${ex.color === 'w' ? 'blancas' : 'negras'}</b>. Encuentra la mejor jugada: toca la pieza y luego su casilla de destino.</p>
 <div class="tr-msg" id="trMsg" role="status" aria-live="polite">Tu turno.</div>
 <div class="tr-actions"><button class="secondary" data-a="hint" hidden>💡 Pista</button><button class="secondary" data-a="giveup">Ver solución</button><button data-a="next" hidden>Siguiente</button><button class="secondary" data-a="flip" aria-label="Girar el tablero">⇅</button><button class="secondary" data-a="exit">Salir</button></div>
 <div class="tr-teach" id="trTeach" hidden></div>
</div></div></div>`;
    board = createPuzzleBoard(q('#trBoard'), { fen: ex.fen, flip: ex.color === 'b', onMove });
  }
  function retryBoard(text) { board.setPosition(cur.ex.fen, { flip: cur.ex.color === 'b' }); msg(text, 'no'); }

  async function onMove(m) {
    if (!cur || cur.done || evaluating) return;
    const ex = cur.ex;
    if (isBusy()) { retryBoard('El análisis de partidas está en curso. Espera a que termine para evaluar tu jugada.'); return; }
    cur.tries++; cur.lastAnswer = m.uci; evaluating = true;
    msg('Stockfish está evaluando tu jugada…');
    const mates = m.san.includes('#');
    let evAfter = null, reply = null;
    try {
      if (m.uci === ex.best || mates) { /* no hace falta el motor */ }
      else if (m.uci === ex.played) { evAfter = ex.evAfter; reply = ex.reply; } // ya evaluada durante el análisis
      else { const r = await evaluate(m.fenAfter, ex.depth); evAfter = r.score; reply = r.best; }
    } catch (e) { evAfter = null; }
    evaluating = false;
    if (!cur || cur.ex !== ex) return; // saliste mientras se evaluaba
    const g = TR.gradeMove(ex, m.uci, evAfter, { mates });
    if (g.verdict === 'unknown') { cur.tries--; retryBoard('No pude evaluar esa jugada (el motor no respondió). Inténtalo de nuevo.'); return; }
    if (g.correct) return finish(true, m, g, reply);
    if (cur.tries >= 2) return finish(false, m, g, reply);
    retryBoard(wrongText(ex, m, g, reply) + '<br>Inténtalo otra vez (te queda 1 intento).');
    btn('hint').hidden = false;
  }
  function wrongText(ex, m, g, reply) {
    let h = m.uci === ex.played ? 'Esa fue la jugada de tu partida. ' : '';
    h += g.verdict === 'weak' ? `<b>${esc(m.san)}</b> es jugable, pero hay una opción mejor.` : `<b>${esc(m.san)}</b> es legal, pero no es la mejor.`;
    if (g.wl !== null) h += ` Te cuesta <b>${g.wl.toFixed(1)}</b> puntos de probabilidad de ganar.`;
    const r = reply ? TR.sanOf(m.fenAfter, reply) : null;
    if (r) {
      const w = [];
      if (r.captured) w.push('captura tu ' + PIECE_NAME[r.captured]);
      if (r.san.includes('#')) w.push('da mate'); else if (r.san.includes('+')) w.push('da jaque');
      h += ` Stockfish respondería <b>${esc(r.san)}</b>${w.length ? ' (' + w.join(', ') + ')' : ''}.`;
    }
    return h;
  }

  async function finish(correct, m, g, reply) {
    cur.done = true;
    const ex = cur.ex, timeMs = Math.round(performance.now() - cur.t0), result = TR.resultOf(correct, cur.tries, cur.hinted);
    const ex2 = TR.applyResult(ex, result), att = TR.makeAttempt(ex, { answer: cur.lastAnswer, tries: cur.tries, hinted: cur.hinted, timeMs, result });
    exercises = exercises.map(e => (e.id === ex.id ? ex2 : e)); attempts.push(att);
    session.list[session.idx] = ex2; session.results.push({ id: ex.id, theme: ex.theme, result, timeMs });
    if (correct) {
      board.lock();
      const extra = g.verdict === 'best' ? `Es la jugada de Stockfish (<b>${esc(ex.bestSan)}</b>).` : `Buena jugada: Stockfish prefiere <b>${esc(ex.bestSan)}</b>, pero la tuya mantiene casi la misma evaluación.`;
      msg(`✅ ¡Correcto! ${extra}${result === 'assisted' ? ' (con ayuda: se repasará pronto)' : ''}`, 'ok');
    } else {
      board.setPosition(ex.fen, { flip: ex.color === 'b' }); board.lock();
      board.setArrows([{ uci: ex.best, color: '#38c98a' }]);
      msg(`${m ? wrongText(ex, m, g, reply) + '<br>' : ''}❌ Esta vez no salió. La solución es <b>${esc(ex.bestSan)}</b> (flecha verde). Volverá a aparecer en la próxima sesión.`, 'no');
    }
    btn('hint').hidden = true; btn('giveup').hidden = true;
    const next = btn('next'); next.hidden = false; next.textContent = session.idx + 1 < session.list.length ? 'Siguiente' : 'Ver resumen';
    const t = q('#trTeach'); t.innerHTML = teachHtml(ex); t.hidden = false;
    try { await S.putExercise(ex2); await S.addAttempt(att); } catch (e) { saveError = true; msg(q('#trMsg').innerHTML + '<br><i>No se pudo guardar este resultado en el dispositivo.</i>', q('#trMsg').className.replace('tr-msg ', '')); }
  }

  // Modo profesor: explicación basada en la posición real y en la evaluación del motor.
  function teachHtml(ex) {
    const best = TR.sanOf(ex.fen, ex.best), f = best ? facts(best) : [];
    const uw = sc => (ex.color === 'w' ? winPct(sc) : 100 - winPct(sc));
    let h = `<p><b>Mejor jugada: ${esc(ex.bestSan)}</b>${f.length ? ' (' + f.join(', ') + ')' : ''}.</p>`;
    h += `<p>En tu partida jugaste <b>${esc(ex.playedSan)}</b>: la evaluación pasó de <b>${fmtEval(ex.evBefore)}</b> a <b>${fmtEval(ex.evAfter)}</b> (positiva = ventaja de blancas) y perdiste <b>${ex.wl.toFixed(0)}</b> puntos de probabilidad de ganar. Desde tu punto de vista pasaste de <b>${stateLabel(uw(ex.evBefore))}</b> a <b>${stateLabel(uw(ex.evAfter))}</b>.</p>`;
    const d = patterns[ex.theme];
    if (d && ex.themeText) {
      h += `<p><b>${esc(d.name)}</b> <span class="tag ${d.evidence === 'alta' ? 'good' : 'inaccuracy'}">${d.evidence === 'alta' ? 'evidencia sólida' : 'heurística: probable'}</span><br>${esc(ex.themeText)}.</p><p>${esc(d.explain)}</p><p><b>Cómo evitarlo:</b> ${esc(d.tip)}</p><p><button class="secondary" data-a="lesson" data-theme="${esc(ex.theme)}">📖 Estudiar este tema en la Biblioteca</button></p>`;
    } else h += '<p><i>Diagnóstico incierto:</i> Stockfish detecta la pérdida de evaluación, pero no hay evidencia suficiente para asignar un patrón concreto. Compara tu jugada con la mejor y busca qué cambia.</p>';
    if (ex.source && /^https:\/\//.test(ex.source.url || '')) h += `<p class="muted">Origen: ${ex.source.endTime ? fmtDate(ex.source.endTime * 1000) + ' · ' : ''}<a href="${esc(ex.source.url)}" target="_blank" rel="noopener">partida en Chess.com</a></p>`;
    return h;
  }

  // ---------- resumen ----------
  function summary() {
    killBoard();
    const r = session.results, c = k => r.filter(x => x.result === k).length, failed = r.filter(x => x.result === 'fail');
    const by = {};
    for (const x of r) { const t = by[x.theme] || (by[x.theme] = { n: 0, ok: 0 }); t.n++; if (x.result !== 'fail') t.ok++; }
    let h = `<div class="panel"><h2 style="margin:0 0 10px">Sesión terminada</h2>
<div class="cards"><div class="metric"><b>${c('correct')}</b><span>A la primera</span></div><div class="metric"><b>${c('assisted')}</b><span>Con ayuda</span></div><div class="metric"><b>${failed.length}</b><span>Fallados</span></div><div class="metric"><b>${fmtTime(r.reduce((s, x) => s + x.timeMs, 0))}</b><span>Tiempo total</span></div></div><h3>Por tema</h3>`;
    for (const [t, v] of Object.entries(by)) h += `<div class="tr-theme"><b>${esc(themeName(t))}</b><span>${v.ok}/${v.n}</span></div>`;
    h += `<p class="muted">Los ejercicios fallados o resueltos con ayuda volverán antes; los resueltos a la primera se espaciarán más.</p><div class="tr-big">`;
    if (failed.length) h += '<button data-a="redo">Repasar los fallados ahora</button>';
    h += '<button class="secondary" data-a="home">Volver al entrenador</button></div></div>';
    root.innerHTML = h;
    window.scrollTo?.({ top: 0 });
  }

  // ---------- eventos ----------
  async function onClick(e) {
    const a = e.target.closest('[data-a]');
    if (!a) return;
    switch (a.dataset.a) {
      case 'start': startSession(); break;
      case 'force': startSession({ force: true }); break;
      case 'redo': startSession({ ids: session.results.filter(x => x.result === 'fail').map(x => x.id) }); break;
      case 'home': home(); break;
      case 'lesson': root.dispatchEvent(new CustomEvent('cc:lesson', { bubbles: true, detail: { theme: a.dataset.theme } })); break;
      case 'exit': if (!evaluating) home(); break;
      case 'flip': board?.toggleFlip(); break;
      case 'hint':
        if (!cur || cur.done) break;
        cur.hinted = true; board.setHint(cur.ex.best.slice(0, 2)); a.hidden = true;
        msg('Pista: la pieza que debes mover está marcada en verde. ¿Dónde la llevas?'); break;
      case 'giveup': if (cur && !cur.done && !evaluating) finish(false, null, { wl: null }, null); break;
      case 'next':
        if (session.idx + 1 < session.list.length) { session.idx++; showExercise(); } else summary(); break;
      case 'clear':
        if (confirm('¿Borrar todos tus ejercicios y resultados de entrenamiento guardados en este dispositivo?')) { await S.clearUser(user); loaded = false; await refresh(); }
        break;
    }
  }
  root.addEventListener('click', onClick);

  return {
    async show() { visible = true; if (session) return; if (!loaded || user !== (getUser() || '').toLowerCase()) await refresh(); else home(); },
    leave() { visible = false; },
    setUser(u) { const n = (u || '').toLowerCase(); if (n !== user) { user = n; loaded = false; if (visible && !session) refresh(); } },
    async ingest(analyses, games, u, depth) {
      const list = TR.buildExercises(analyses, games, u, depth);
      const added = await S.addNewExercises(list);
      loaded = false;
      return { candidates: list.length, added, persistent: await S.isPersistent() };
    },
    isEvaluating: () => evaluating,
    destroy() { root.removeEventListener('click', onClick); killBoard(); root.innerHTML = ''; }
  };
}
