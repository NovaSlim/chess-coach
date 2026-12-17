// progress.js — Lógica pura de historial y progreso (Chess Coach, Fase 4). Sin DOM ni almacenamiento.
// Se guarda un resumen por partida (id estable de Chess.com). Los bloques de 5 se calculan agrupando partidas DISTINTAS
// por fecha, así que analizar partidas repetidas nunca las cuenta dos veces.
import { SCORE } from './trainer.js';

export const BLOCK_SIZE = 5;
// Diferencia mínima entre bloques para hablar de mejora o empeoramiento (muestras pequeñas: tendencias orientativas).
export const TOL = { blunders: 0.4, mistakes: 0.4, inaccuracies: 0.6, avgLoss: 0.05, patternGames: 0.5, theme: 0.15 };

export const gameKey = g => g.url || [g.end_time, g.white && g.white.username, g.black && g.black.username].join('|');
export const gameId = (user, g) => user.toLowerCase() + '|' + gameKey(g);

// Resumen de una partida analizada con éxito; null si falló, es demo o no hay datos fiables.
export function summarizeGame(res, g, user, depth, now = Date.now()) {
  if (!res || res.status !== 'ok' || !g || g.time_class === 'demo') return null;
  const color = res.color === 'Blancas' ? 'w' : 'b', me = color === 'w' ? g.white : g.black, patterns = {};
  for (const p of res.patterns || []) patterns[p.key] = (patterns[p.key] || 0) + 1;
  return {
    id: gameId(user, g), user: user.toLowerCase(), key: gameKey(g), url: g.url || '', endTime: g.end_time || null, timeClass: g.time_class || '',
    opponent: res.opponent || '', color, rating: me && typeof me.rating === 'number' ? me.rating : null, result: res.result, plies: res.plies, depth,
    counts: { blunder: res.counts.blunder, mistake: res.counts.mistake, inaccuracy: res.counts.inaccuracy }, lossSum: res.lossSum, lossN: res.lossN, patterns, analyzedAt: now
  };
}

function agg(list) {
  const a = { n: list.length, wins: 0, losses: 0, draws: 0, blunders: 0, mistakes: 0, inaccuracies: 0, lossSum: 0, lossN: 0 };
  for (const g of list) {
    if (g.result === 'Victoria') a.wins++; else if (g.result === 'Derrota') a.losses++; else if (g.result === 'Tablas') a.draws++;
    a.blunders += g.counts.blunder; a.mistakes += g.counts.mistake; a.inaccuracies += g.counts.inaccuracy; a.lossSum += g.lossSum; a.lossN += g.lossN;
  }
  const n = a.n || 1;
  return { ...a, perGame: { blunders: a.blunders / n, mistakes: a.mistakes / n, inaccuracies: a.inaccuracies / n }, avgLoss: a.lossN ? a.lossSum / a.lossN : null };
}
function blockStats(gs) {
  const patterns = {}, ratings = {};
  for (const g of gs) {
    for (const [k, c] of Object.entries(g.patterns || {})) { const p = patterns[k] || (patterns[k] = { games: 0, occurrences: 0 }); p.games++; p.occurrences += c; }
    if (g.rating !== null && g.rating !== undefined) { const r = ratings[g.timeClass || '?'] || (ratings[g.timeClass || '?'] = { first: g.rating, last: g.rating, n: 0 }); r.last = g.rating; r.n++; }
  }
  return { ...agg(gs), byColor: { w: agg(gs.filter(g => g.color === 'w')), b: agg(gs.filter(g => g.color === 'b')) }, patterns, ratings, from: gs[0].endTime, to: gs[gs.length - 1].endTime };
}

// Agrupa en bloques cronológicos de `size` partidas. El último puede quedar incompleto y no entra en las tendencias.
export function buildBlocks(games, size = BLOCK_SIZE) {
  const sorted = (games || []).slice().sort((a, b) => (a.endTime || 0) - (b.endTime || 0) || (a.id < b.id ? -1 : 1));
  const blocks = [];
  for (let i = 0; i < sorted.length; i += size) {
    const gs = sorted.slice(i, i + size);
    blocks.push({ index: blocks.length + 1, games: gs, complete: gs.length === size, ...blockStats(gs) });
  }
  return blocks;
}

export function trend(prev, cur, tol, lowerIsBetter = true) {
  if (prev === null || prev === undefined || cur === null || cur === undefined) return null;
  const d = cur - prev;
  if (Math.abs(d) < tol) return 'igual';
  return (d < 0) === lowerIsBetter ? 'mejora' : 'empeora';
}

// Compara los dos últimos bloques COMPLETOS. Devuelve null si no hay al menos dos (no se muestran tendencias ni gráficas).
export function compareBlocks(blocks) {
  const cb = blocks.filter(b => b.complete);
  if (cb.length < 2) return null;
  const prev = cb[cb.length - 2], cur = cb[cb.length - 1];
  const m = (name, p, c, tol) => ({ prev: p, cur: c, trend: trend(p, c, tol) });
  const metrics = {
    blunders: m('blunders', prev.perGame.blunders, cur.perGame.blunders, TOL.blunders),
    mistakes: m('mistakes', prev.perGame.mistakes, cur.perGame.mistakes, TOL.mistakes),
    inaccuracies: m('inaccuracies', prev.perGame.inaccuracies, cur.perGame.inaccuracies, TOL.inaccuracies),
    avgLoss: m('avgLoss', prev.avgLoss, cur.avgLoss, TOL.avgLoss)
  };
  const byColor = {};
  for (const c of ['w', 'b']) {
    const p = prev.byColor[c], q = cur.byColor[c], ok = p.n > 0 && q.n > 0;
    byColor[c] = { prevGames: p.n, curGames: q.n, avgLoss: ok ? m('avgLoss', p.avgLoss, q.avgLoss, TOL.avgLoss) : null, blunders: ok ? m('blunders', p.perGame.blunders, q.perGame.blunders, TOL.blunders) : null };
  }
  const patterns = {};
  for (const k of new Set([...Object.keys(prev.patterns), ...Object.keys(cur.patterns)])) {
    const p = prev.patterns[k] ? prev.patterns[k].games : 0, c = cur.patterns[k] ? cur.patterns[k].games : 0;
    patterns[k] = { prev: p, cur: c, trend: p === 0 && c > 0 ? 'nuevo' : trend(p, c, TOL.patternGames) };
  }
  return { prevIndex: prev.index, curIndex: cur.index, metrics, byColor, patterns };
}

// Estadísticas de entrenamiento a partir de los intentos guardados.
export function trainingStats(attempts) {
  const list = (attempts || []).slice().sort((a, b) => a.date - b.date), n = list.length;
  const out = { total: n, correct: 0, assisted: 0, fail: 0, okRate: null, firstRate: null, avgTimeMs: null, byTheme: {} };
  if (!n) return out;
  for (const a of list) if (a.result in SCORE) out[a.result]++;
  out.okRate = (out.correct + out.assisted) / n; out.firstRate = out.correct / n;
  const timed = list.filter(a => typeof a.timeMs === 'number');
  if (timed.length) out.avgTimeMs = timed.reduce((s, a) => s + a.timeMs, 0) / timed.length;
  const by = {};
  for (const a of list) (by[a.theme] || (by[a.theme] = [])).push(a);
  const mean = xs => xs.reduce((s, a) => s + (SCORE[a.result] ?? 0), 0) / xs.length;
  for (const [t, xs] of Object.entries(by)) {
    const h = Math.floor(xs.length / 2), enough = xs.length >= 6;
    out.byTheme[t] = { n: xs.length, rate: mean(xs), early: enough ? mean(xs.slice(0, h)) : null, late: enough ? mean(xs.slice(xs.length - h)) : null, trend: enough ? trend(mean(xs.slice(0, h)), mean(xs.slice(xs.length - h)), TOL.theme, false) : null };
  }
  return out;
}
