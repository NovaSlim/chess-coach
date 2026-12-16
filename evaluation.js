// evaluation.js — Matemática de evaluación compartida (Chess Coach, Fase 2)
// Las puntuaciones están en peones, desde el punto de vista de las blancas.
// |score| >= 50 codifica un mate (ver evaluateFen en index.html).

export const T = { inaccuracy: 10, mistake: 20, blunder: 30 }; // umbrales en puntos de probabilidad de ganar
export const EVAL_CAP = 10;
export const capEval = v => Math.max(-EVAL_CAP, Math.min(EVAL_CAP, v));
export const isMate = v => v !== null && v !== undefined && Math.abs(v) >= 50;
export const mateIn = v => Math.max(1, Math.round((100 - Math.abs(v)) * 100));

// Probabilidad de ganar (0-100) para las blancas, con la curva logística de Lichess.
export function winPct(score) {
  if (score === null || score === undefined) return 50;
  const cp = capEval(score) * 100;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

// Puntos de probabilidad de ganar que pierde quien mueve (color 'w' | 'b'). Nunca negativo.
export function winLoss(before, after, color) {
  if (before === null || before === undefined || after === null || after === undefined) return null;
  const d = color === 'w' ? winPct(before) - winPct(after) : winPct(after) - winPct(before);
  return Math.max(0, d);
}

export function classify(wl) {
  if (wl >= T.blunder) return ['Blunder', 'blunder'];
  if (wl >= T.mistake) return ['Error', 'mistake'];
  if (wl >= T.inaccuracy) return ['Imprecisión', 'inaccuracy'];
  return ['Sin error grave', 'good'];
}

export function fmtEval(s) {
  if (s === null || s === undefined) return '—';
  if (isMate(s)) return (s > 0 ? '+' : '−') + 'M' + mateIn(s);
  return (s > 0 ? '+' : s < 0 ? '−' : '') + Math.abs(s).toFixed(2);
}

// Descripción cualitativa a partir de la probabilidad de ganar de un jugador (0-100).
export function stateLabel(wp) {
  if (wp >= 85) return 'posición ganadora';
  if (wp >= 65) return 'ventaja clara';
  if (wp >= 55) return 'ligera ventaja';
  if (wp > 45) return 'posición igualada';
  if (wp > 35) return 'ligera desventaja';
  if (wp > 15) return 'desventaja clara';
  return 'posición perdida';
}
