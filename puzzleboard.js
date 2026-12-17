// puzzleboard.js — Tablero para ejercicios: el usuario mueve tocando la pieza y la casilla destino (Chess Coach, Fase 3).
// Uso: const b = createPuzzleBoard(elemento, { fen, flip, onMove({uci, san, fenAfter}) });
//      b.setPosition(fen, {flip, last}); b.lock(); b.unlock(); b.setHint('e2'); b.setArrows([{uci:'e2e4', color:'#38c98a'}]); b.destroy();
// Nota: el dibujo de piezas y flechas se parece al de board.js a propósito (no se toca board.js, que ya funciona);
// extraer un módulo común es una mejora pendiente.
import { Chess } from './chess.js';

const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const FILES = 'abcdefgh';
let cssDone = false;
function injectCss() {
  if (cssDone || typeof document === 'undefined') return;
  cssDone = true;
  const st = document.createElement('style');
  st.textContent = `
.pz-board{display:block;width:100%;height:auto;aspect-ratio:1/1;border-radius:10px;touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;cursor:pointer}
.pz-board.locked{cursor:default}
.pz-board text{font-family:'Noto Sans Symbols 2','Segoe UI Symbol','DejaVu Sans','Apple Symbols',sans-serif;pointer-events:none}
.pz-board .pw{fill:#fff}.pz-board .pb{fill:#15171c}
.pz-board .ow{fill:#111;stroke:#111;stroke-width:.9;stroke-linejoin:round}
.pz-board .ob{fill:#f3f3f3;stroke:#f3f3f3;stroke-width:.7;stroke-linejoin:round}`;
  document.head.appendChild(st);
}

export function createPuzzleBoard(root, opts = {}) {
  injectCss();
  const { fen, onMove } = opts;
  root.innerHTML = '<svg class="pz-board" viewBox="0 0 80 80" role="group" aria-label="Tablero del ejercicio. Toca una pieza y después la casilla de destino."></svg>';
  const svg = root.firstElementChild;
  let ch = new Chess(fen), flipped = !!opts.flip, sel = null, targets = [], locked = false, last = null, hintSq = null, arrows = [];

  const xy = sq => { const f = FILES.indexOf(sq[0]), r = Number(sq[1]) - 1; return flipped ? [7 - f, r] : [f, 7 - r]; };
  const center = sq => { const [x, y] = xy(sq); return [x * 10 + 5, y * 10 + 5]; };
  const rect = (sq, fill) => { const [x, y] = xy(sq); return `<rect x="${x * 10}" y="${y * 10}" width="10" height="10" fill="${fill}"/>`; };
  function arrow(uci, color) {
    const [x1, y1] = center(uci.slice(0, 2)), [x2, y2] = center(uci.slice(2, 4));
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, head = 3.4;
    const bx = x2 - ux * head, by = y2 - uy * head, px = -uy * head * 0.55, py = ux * head * 0.55;
    return `<g opacity=".88"><line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/><polygon points="${x2},${y2} ${bx + px},${by + py} ${bx - px},${by - py}" fill="${color}"/></g>`;
  }
  function draw() {
    let s = '';
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const file = flipped ? 7 - f : f, rank = flipped ? r : 7 - r, light = (file + rank) % 2 === 1;
      s += `<rect x="${f * 10}" y="${r * 10}" width="10" height="10" fill="${light ? '#cfd6ee' : '#6f7fb3'}"/>`;
      const tc = light ? '#6f7fb3' : '#cfd6ee';
      if (f === 0) s += `<text x=".7" y="${r * 10 + 2.8}" font-size="2.4" fill="${tc}" font-family="sans-serif">${rank + 1}</text>`;
      if (r === 7) s += `<text x="${f * 10 + 9.4}" y="79.2" font-size="2.4" text-anchor="end" fill="${tc}" font-family="sans-serif">${FILES[file]}</text>`;
    }
    if (last) s += rect(last.from, 'rgba(255,214,102,.55)') + rect(last.to, 'rgba(255,214,102,.55)');
    if (hintSq) s += rect(hintSq, 'rgba(56,201,138,.55)');
    if (sel) s += rect(sel, 'rgba(139,156,255,.65)');
    if (ch.inCheck()) for (const rr of ch.board()) for (const p of rr) if (p && p.type === 'k' && p.color === ch.turn()) s += rect(p.square, 'rgba(255,90,90,.6)');
    for (const rr of ch.board()) for (const p of rr) {
      if (!p) continue;
      const [x, y] = xy(p.square), pos = `x="${x * 10 + 5}" y="${y * 10 + 5}" dy=".35em" font-size="8.6" text-anchor="middle"`, g = GLYPH[p.type] + '\uFE0E';
      s += `<text class="${p.color === 'w' ? 'ow' : 'ob'}" ${pos}>${g}</text><text class="${p.color === 'w' ? 'pw' : 'pb'}" ${pos}>${g}</text>`;
    }
    for (const t of targets) {
      const [cx, cy] = center(t);
      s += ch.get(t) ? `<circle cx="${cx}" cy="${cy}" r="4.4" fill="none" stroke="rgba(56,201,138,.9)" stroke-width="1"/>` : `<circle cx="${cx}" cy="${cy}" r="1.7" fill="rgba(56,201,138,.9)"/>`;
    }
    for (const a of arrows) s += arrow(a.uci, a.color || '#38c98a');
    svg.innerHTML = s;
    svg.classList.toggle('locked', locked);
  }
  function squareAt(e) {
    const r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const c = Math.floor((e.clientX - r.left) / r.width * 8), rw = Math.floor((e.clientY - r.top) / r.height * 8);
    if (c < 0 || c > 7 || rw < 0 || rw > 7) return null;
    return flipped ? FILES[7 - c] + (rw + 1) : FILES[c] + (8 - rw);
  }
  function tryMove(from, to) {
    const p = ch.get(from), promotion = p && p.type === 'p' && (to[1] === '8' || to[1] === '1') ? 'q' : undefined; // se corona dama
    let m; try { m = ch.move({ from, to, promotion }); } catch (e) { return; }
    last = { from, to }; sel = null; targets = []; hintSq = null; arrows = []; locked = true; draw();
    if (onMove) onMove({ uci: from + to + (m.promotion || ''), san: m.san, fenAfter: ch.fen() });
  }
  function onClick(e) {
    if (locked) return;
    const sq = squareAt(e);
    if (!sq) return;
    if (sel && targets.includes(sq)) return tryMove(sel, sq);
    const p = ch.get(sq);
    if (p && p.color === ch.turn() && sq !== sel) { sel = sq; targets = ch.moves({ square: sq, verbose: true }).map(m => m.to); }
    else { sel = null; targets = []; }
    draw();
  }
  svg.addEventListener('click', onClick);
  draw();
  return {
    setPosition(f, o = {}) { ch = new Chess(f); if (o.flip !== undefined) flipped = !!o.flip; sel = null; targets = []; last = o.last || null; hintSq = null; arrows = []; locked = false; draw(); },
    lock() { locked = true; sel = null; targets = []; draw(); },
    unlock() { locked = false; draw(); },
    setHint(sq) { hintSq = sq || null; draw(); },
    setArrows(list) { arrows = list || []; draw(); },
    toggleFlip() { flipped = !flipped; draw(); },
    destroy() { svg.removeEventListener('click', onClick); root.innerHTML = ''; }
  };
}
