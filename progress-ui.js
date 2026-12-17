// progress-ui.js — Pestaña Progreso: historial por bloques de 5 partidas, tendencias y evolución del entrenamiento (Chess Coach, Fase 4)
// Uso: const pr = createProgress(elemento, { getUser(), patterns });
//      pr.ingest(analyses, games, user, depth); pr.show(); pr.setUser(u); pr.destroy();
import * as S from './storage.js';
import * as P from './progress.js';
import * as TR from './trainer.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDay = ts => (ts ? new Date(ts * 1000).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) : '—');
const f2 = v => (v === null || v === undefined ? '—' : v.toFixed(2));
const pct = v => (v === null || v === undefined ? '—' : Math.round(v * 100) + '%');
const fmtMs = ms => (ms === null ? '—' : ms < 60000 ? Math.round(ms / 1000) + ' s' : Math.round(ms / 60000) + ' min');
const TAG = { mejora: ['good', 'mejora'], igual: ['inaccuracy', 'igual'], empeora: ['blunder', 'empeora'], nuevo: ['blunder', 'nuevo'] };
const tag = t => (t && TAG[t] ? `<span class="tag ${TAG[t][0]}">${TAG[t][1]}</span>` : '<span class="tag inaccuracy">sin datos</span>');

// Gráfica de líneas mínima en SVG (solo se dibuja con ≥2 puntos reales).
function lineChart(title, labels, values, fmt) {
  const W = 320, H = 150, L = 30, R = 14, T = 22, B = 26, n = values.length;
  let lo = Math.min(...values), hi = Math.max(...values);
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.15; lo = Math.max(0, lo - pad); hi += pad;
  const x = i => L + (n === 1 ? 0 : (i * (W - L - R)) / (n - 1)), y = v => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const desc = labels.map((l, i) => `${l}: ${fmt(values[i])}`).join('; ');
  return `<figure style="margin:8px 0"><figcaption class="muted" style="margin-bottom:4px">${esc(title)}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}. ${esc(desc)}" style="width:100%;max-width:480px;height:auto;background:#0d1629;border:1px solid var(--line);border-radius:12px">
<polyline points="${pts}" fill="none" stroke="#8b9cff" stroke-width="2" stroke-linejoin="round"/>${values.map((v, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3.4" fill="#65d8b0"/><text x="${x(i).toFixed(1)}" y="${(y(v) - 7).toFixed(1)}" font-size="9" text-anchor="middle" fill="#cbd5e8">${fmt(v)}</text><text x="${x(i).toFixed(1)}" y="${H - 8}" font-size="9" text-anchor="middle" fill="#a6b3cc">${esc(labels[i])}</text>`).join('')}</svg></figure>`;
}

let cssDone = false;
function injectCss() {
  if (cssDone || typeof document === 'undefined') return;
  cssDone = true;
  const st = document.createElement('style');
  st.textContent = `.tr-theme{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:10px 12px;background:#0d1629;border:1px solid var(--line);border-radius:12px;margin:8px 0}
.tr-big{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}.tr-big button{min-height:50px;flex:1 1 200px}`;
  document.head.appendChild(st);
}

export function createProgress(root, deps) {
  injectCss();
  const { getUser, patterns = {} } = deps;
  let user = (getUser() || '').toLowerCase(), loaded = false, loading = null;
  const themeName = k => (k === TR.GENERAL ? 'Error sin patrón claro' : (patterns[k] && patterns[k].name) || k);

  function render(games, attempts) {
    const blocks = P.buildBlocks(games), cmp = P.compareBlocks(blocks), complete = blocks.filter(b => b.complete), ts = P.trainingStats(attempts);
    let h = '<div class="panel"><h2 style="margin:0 0 6px">Tu progreso</h2>';
    if (!games.length && !attempts.length) {
      root.innerHTML = h + `<p class="muted">Todavía no hay historial para <b>${esc(user || 'tu usuario')}</b>. Cada vez que analices tus partidas en la pestaña «Análisis» se guarda un resumen de cada una (no se inventan datos del pasado: el historial empieza desde tu próximo análisis).</p></div>`;
      return;
    }
    // Elo registrado: último por ritmo (los ritmos no se mezclan)
    const last = {};
    for (const g of games) if (g.rating !== null && g.rating !== undefined) { const k = g.timeClass || '?'; if (!last[k] || (g.endTime || 0) >= (last[k].endTime || 0)) last[k] = g; }
    const elo = Object.entries(last).map(([k, g]) => `${esc(k)} ${g.rating}`).join(' · ');
    h += `<p class="muted" style="margin-top:0">Los bloques agrupan tus partidas analizadas, de 5 en 5 por fecha. Una partida repetida nunca se cuenta dos veces. Las tendencias son orientativas: con 5 partidas por bloque hay ruido.</p>
<div class="cards"><div class="metric"><b>${games.length}</b><span>Partidas analizadas guardadas</span></div><div class="metric"><b>${complete.length}</b><span>Bloques completos de 5</span></div><div class="metric"><b style="font-size:17px">${elo || '—'}</b><span>Elo registrado (último por ritmo)</span></div></div>`;

    // Bloques
    h += '<h3>Bloques de partidas</h3>';
    if (!games.length) h += '<p class="muted">Aún no hay partidas analizadas guardadas.</p>';
    for (const b of blocks.slice().reverse()) {
      const rt = Object.entries(b.ratings).map(([k, r]) => `${esc(k)} ${r.last}`).join(' · ') || '—';
      h += `<div class="tr-theme" style="grid-template-columns:1fr"><div><b>Bloque ${b.index}</b> <span class="muted">· ${fmtDay(b.from)} – ${fmtDay(b.to)} · ${b.n} partida${b.n === 1 ? '' : 's'}</span>${b.complete ? '' : ' <span class="tag inaccuracy">incompleto ' + b.n + '/5</span>'}</div>
<div class="muted">${b.wins}–${b.losses}–${b.draws} (V–D–T) · Elo: ${rt}<br>Por partida: <b>${f2(b.perGame.blunders)}</b> blunders · <b>${f2(b.perGame.mistakes)}</b> errores · <b>${f2(b.perGame.inaccuracies)}</b> imprecisiones<br>Pérdida media: <b>${f2(b.avgLoss)}</b> peones/jugada${b.complete ? '' : '<br><i>No entra en las tendencias hasta completar 5 partidas.</i>'}</div></div>`;
    }

    // Tendencias y gráficas: solo con ≥2 bloques completos
    h += '<h3>Evolución</h3>';
    if (!cmp) {
      h += `<div class="note">Para mostrar tendencias y gráficas necesito al menos <b>2 bloques completos</b> de 5 partidas distintas (ahora hay ${complete.length}). No se muestran gráficas con datos insuficientes.</div>`;
    } else {
      const lab = complete.map(b => 'B' + b.index);
      h += lineChart('Blunders por partida (menos es mejor)', lab, complete.map(b => b.perGame.blunders), v => v.toFixed(1));
      h += lineChart('Pérdida media por jugada, en peones (menos es mejor)', lab, complete.map(b => b.avgLoss ?? 0), v => v.toFixed(2));
      const row = (name, m, d = f2) => `<tr><td>${name}</td><td>${d(m.prev)} → ${d(m.cur)}</td><td>${tag(m.trend)}</td></tr>`;
      h += `<p class="muted">Comparación del bloque ${cmp.prevIndex} con el bloque ${cmp.curIndex} (los dos últimos completos):</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><tbody>${row('Blunders/partida', cmp.metrics.blunders)}${row('Errores/partida', cmp.metrics.mistakes)}${row('Imprecisiones/partida', cmp.metrics.inaccuracies)}${row('Pérdida media', cmp.metrics.avgLoss)}</tbody></table></div>`;
      h += '<h3>Blancas y negras</h3>';
      for (const [c, name] of [['w', '♙ Blancas'], ['b', '♟ Negras']]) {
        const x = cmp.byColor[c], all = complete.reduce((a, b) => a + b.byColor[c].n, 0);
        h += `<div class="tr-theme"><b>${name}</b><span class="muted">${all} partidas en bloques completos</span>${x.avgLoss ? `<span class="muted">Pérdida media: ${f2(x.avgLoss.prev)} → ${f2(x.avgLoss.cur)}</span>${tag(x.avgLoss.trend)}` : '<span class="muted" style="grid-column:1/-1">Sin partidas con este color en ambos bloques: no se puede comparar.</span>'}</div>`;
      }
      h += '<h3>Problemas recurrentes</h3>';
      const keys = Object.keys(cmp.patterns).sort((a, b) => cmp.patterns[b].cur - cmp.patterns[a].cur || cmp.patterns[b].prev - cmp.patterns[a].prev);
      h += keys.length ? keys.map(k => { const p = cmp.patterns[k]; return `<div class="tr-theme"><b>${esc(patterns[k] ? patterns[k].name : k)}</b>${tag(p.trend)}<span class="muted" style="grid-column:1/-1">Partidas con este patrón: ${p.prev}/5 → ${p.cur}/5${patterns[k] && patterns[k].evidence !== 'alta' ? ' · heurística: probable' : ''}</span></div>`; }).join('') : '<p class="muted">No se detectaron patrones en estos bloques.</p>';
    }

    // Entrenamiento
    h += '<h3>Entrenamiento</h3>';
    if (!ts.total) h += '<p class="muted">Aún no has resuelto ejercicios en la pestaña «Entrenador».</p>';
    else {
      h += `<div class="cards"><div class="metric"><b>${ts.total}</b><span>Ejercicios resueltos</span></div><div class="metric"><b>${pct(ts.okRate)}</b><span>Respuestas correctas (con o sin ayuda)</span></div><div class="metric"><b>${pct(ts.firstRate)}</b><span>Correctas a la primera</span></div><div class="metric"><b>${fmtMs(ts.avgTimeMs)}</b><span>Tiempo medio por ejercicio</span></div></div><h3>Evolución por tema</h3>`;
      h += Object.entries(ts.byTheme).sort((a, b) => b[1].n - a[1].n).map(([t, v]) => `<div class="tr-theme"><b>${esc(themeName(t))}</b>${v.trend ? tag(v.trend) : '<span class="tag inaccuracy">datos insuficientes</span>'}<span class="muted" style="grid-column:1/-1">${v.n} intentos · rendimiento ${pct(v.rate)}${v.trend ? ` · primera mitad ${pct(v.early)} → segunda mitad ${pct(v.late)}` : ` · se necesitan 6 intentos para ver la tendencia (${v.n}/6)`}</span></div>`).join('');
    }
    h += '<div class="tr-big"><button class="secondary" data-a="clearHist">Borrar mi historial de partidas</button></div></div>';
    root.innerHTML = h;
  }

  async function refresh() {
    if (loading) return loading;
    loading = (async () => {
      user = (getUser() || '').toLowerCase();
      try {
        const [games, attempts] = await Promise.all([S.loadGames(user), S.loadAttempts(user)]);
        render(games, attempts); loaded = true;
      } catch (e) { root.innerHTML = `<div class="panel"><h2 style="margin-top:0">Progreso</h2><div class="note">No se pudo leer el historial: ${esc(e.message)}. Recarga la página.</div></div>`; }
    })().finally(() => { loading = null; });
    return loading;
  }
  async function onClick(e) {
    const a = e.target.closest('[data-a="clearHist"]');
    if (a && confirm('¿Borrar el historial de partidas analizadas de este dispositivo? Tus ejercicios y resultados del entrenador no se borran.')) { await S.clearUser(user, ['games']); loaded = false; await refresh(); }
  }
  root.addEventListener('click', onClick);

  return {
    async show() { await refresh(); }, // siempre relee: así aparecen los análisis y ejercicios recién guardados
    setUser(u) { const n = (u || '').toLowerCase(); if (n !== user) { user = n; loaded = false; } },
    async ingest(analyses, games, u, depth) {
      const list = (analyses || []).map((a, i) => P.summarizeGame(a, games && games[i], u, depth)).filter(Boolean);
      const have = new Set((await S.loadGames(u.toLowerCase())).map(g => g.id));
      await S.saveGames(list);
      loaded = false;
      return { saved: list.length, added: list.filter(g => !have.has(g.id)).length, persistent: await S.isPersistent() };
    },
    destroy() { root.removeEventListener('click', onClick); root.innerHTML = ''; }
  };
}
