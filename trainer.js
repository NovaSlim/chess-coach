// trainer.js — Lógica pura del entrenador adaptativo (Chess Coach, Fase 3). Sin DOM ni motor.
// Genera ejercicios desde tus errores reales, califica respuestas y elige qué practicar según tu rendimiento.
import { Chess } from './chess.js';
import { T, winPct, winLoss } from './evaluation.js';

export const DAY = 86400000;
export const INTERVALS_DAYS = [0, 1, 3, 7, 14]; // repaso espaciado por "caja": 0 = pendiente ya
export const GOOD_WL = 5;                        // ≤5 puntos de probabilidad perdidos frente a la mejor = jugada buena
export const GENERAL = 'general';                // error sin patrón claro (diagnóstico incierto)
export const SCORE = { correct: 1, assisted: 0.5, fail: 0 };

export const fenKey = fen => fen.split(' ').slice(0, 4).join(' ');
export const exerciseId = (user, fen) => user.toLowerCase() + '|' + fenKey(fen);
const toMove = uci => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
export function sanOf(fen, uci) { try { return new Chess(fen).move(toMove(uci)); } catch (e) { return null; } }

// Dificultad estimada (1-3) a partir de la posición: una jugada forzada (captura, jaque, mate) y una pérdida grande
// son más fáciles de ver; una jugada tranquila con pérdida moderada es más sutil. Es una heurística, no una medición.
export function estimateDifficulty(forcing, wl) {
  let d = 2;
  if (forcing) d -= 1;
  if (wl < 25) d += 1;
  return Math.max(1, Math.min(3, d));
}

// Crea ejercicios solo con TUS blunders y errores confirmados por el motor, de partidas analizadas con éxito.
export function buildExercises(analyses, games, user, depth, now = Date.now()) {
  const out = [], seen = new Set();
  (analyses || []).forEach((a, gi) => {
    const g = games && games[gi];
    if (!a || a.status !== 'ok' || !g || g.time_class === 'demo') return;
    const color = a.color === 'Blancas' ? 'w' : 'b';
    for (const r of a.mine || []) {
      if (r.loss === null || r.wl === undefined || (r.cls !== 'blunder' && r.cls !== 'mistake')) continue;
      if (!r.best || r.best === r.uci || r.evBefore === null || r.evBefore === undefined) continue;
      const uw = color === 'w' ? winPct(r.evBefore) : 100 - winPct(r.evBefore);
      if (uw < 10) continue; // posición ya perdida: ejercicio poco útil
      const best = sanOf(r.fen, r.best);
      if (!best) continue;
      const id = exerciseId(user, r.fen);
      if (seen.has(id)) continue;
      seen.add(id);
      const p = (r.patterns && r.patterns[0]) || null;
      out.push({
        id, user: user.toLowerCase(), color, fen: r.fen, best: r.best, bestSan: best.san,
        bestFacts: { capture: best.captured || null, check: best.san.includes('+') || best.san.includes('#'), mate: best.san.includes('#') },
        played: r.uci, playedSan: r.san, reply: r.reply || null, evBefore: r.evBefore, evAfter: r.evAfter, wl: r.wl, depth,
        theme: p ? p.key : GENERAL, themeText: p ? p.text : null,
        difficulty: estimateDifficulty(!!(best.captured || best.san.includes('+') || best.san.includes('#')), r.wl),
        moveNo: r.n, source: { url: g.url || '', endTime: g.end_time || null, game: gi },
        box: 0, due: now, seen: 0, createdAt: now
      });
    }
  });
  return out;
}

// Califica una jugada: distingue "legal" de "buena". evAfter = evaluación (blancas, en peones) tras la jugada del usuario.
export function gradeMove(ex, uci, evAfter, opts = {}) {
  if (uci === ex.best || opts.mates) return { verdict: 'best', correct: true, wl: 0 };
  if (evAfter === null || evAfter === undefined) return { verdict: 'unknown', correct: false, wl: null };
  const wl = winLoss(ex.evBefore, evAfter, ex.color);
  if (wl <= GOOD_WL) return { verdict: 'good', correct: true, wl };
  return { verdict: wl >= T.inaccuracy ? 'bad' : 'weak', correct: false, wl };
}

// Resultado del ejercicio: 'correct' (a la primera y sin pista), 'assisted' (con segundo intento o pista), 'fail'.
export const resultOf = (correct, tries, hinted) => (!correct ? 'fail' : tries === 1 && !hinted ? 'correct' : 'assisted');

// Actualiza la "caja" de repaso espaciado del ejercicio.
export function applyResult(ex, result, now = Date.now()) {
  let box = ex.box || 0;
  if (result === 'correct') box = Math.min(INTERVALS_DAYS.length - 1, box + 1);
  else if (result === 'fail') box = 0;
  return { ...ex, box, due: now + INTERVALS_DAYS[box] * DAY, seen: (ex.seen || 0) + 1, last: result, lastAt: now };
}

export function makeAttempt(ex, { answer, tries, hinted, timeMs, result }, now = Date.now()) {
  return { user: ex.user, exerciseId: ex.id, theme: ex.theme, difficulty: ex.difficulty, answer, correctAnswer: ex.best, timeMs, attempts: tries, hinted: !!hinted, result, date: now };
}

// Dominio por tema: media ponderada de los últimos 10 intentos (los recientes pesan más).
export function themeStats(attempts) {
  const by = {};
  for (const a of attempts || []) (by[a.theme] || (by[a.theme] = [])).push(a);
  const out = {};
  for (const [t, list] of Object.entries(by)) {
    list.sort((x, y) => x.date - y.date);
    let w = 0, s = 0;
    list.slice(-10).forEach((a, i) => { const k = Math.pow(1.25, i); w += k; s += k * (SCORE[a.result] ?? 0); });
    out[t] = { n: list.length, mastery: s / w, correct: list.filter(a => a.result === 'correct').length };
  }
  return out;
}
export function levelOf(st) {
  if (!st || st.n < 3) return 'sin datos';
  return st.mastery >= 0.8 ? 'dominado' : st.mastery >= 0.5 ? 'en progreso' : 'débil';
}
// Dificultad objetivo según rendimiento real: sin datos suficientes se empieza por lo sencillo.
export const targetDifficulty = st => (!st || st.n < 3 ? 1 : st.mastery < 0.4 ? 1 : st.mastery < 0.75 ? 2 : 3);

// Elige la sesión: prioriza temas débiles, ejercicios vencidos y dificultad acorde al dominio; se ordena de fácil a difícil.
export function buildSession(exs, attempts, { now = Date.now(), size = 10, force = false, ids = null } = {}) {
  const stats = themeStats(attempts);
  let pool = ids ? exs.filter(e => ids.includes(e.id)) : force ? exs.slice() : exs.filter(e => (e.due || 0) <= now);
  const scored = pool.map(e => {
    const st = stats[e.theme], weak = 1 - (st ? st.mastery : 0.5), over = Math.min(1, Math.max(0, (now - (e.due || 0)) / DAY) / 7);
    return { e, score: weak * 3 + over - Math.abs(e.difficulty - targetDifficulty(st)) * 0.8 - (e.box || 0) * 0.3 };
  }).sort((a, b) => b.score - a.score || (a.e.id < b.e.id ? -1 : 1));
  const cap = Math.max(2, Math.ceil(size / 2)), cnt = {}, pick = [];
  for (const { e } of scored) { if (pick.length >= size) break; if ((cnt[e.theme] || 0) >= cap) continue; cnt[e.theme] = (cnt[e.theme] || 0) + 1; pick.push(e); }
  for (const { e } of scored) { if (pick.length >= size) break; if (!pick.includes(e)) pick.push(e); }
  return pick.sort((a, b) => a.difficulty - b.difficulty); // orden estable: mantiene la prioridad dentro de cada dificultad
}
export const nextDue = (exs, now = Date.now()) => exs.reduce((m, e) => ((e.due || 0) > now && (m === null || e.due < m) ? e.due : m), null);
