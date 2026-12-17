// storage.js — Persistencia local (IndexedDB) con respaldo en memoria (Chess Coach, Fase 3)
// Guarda ejercicios y resultados. Si el navegador no permite IndexedDB (p. ej. modo privado), usa memoria y lo avisa.
// Los datos viven solo en este dispositivo; no se envía nada a ningún servidor.
const DB_NAME = 'chess-coach', DB_VERSION = 3;
let dbp = null, mem = { exercises: new Map(), attempts: [], games: new Map(), lessons: new Map() }, persistent = null;

function getDb() {
  if (dbp) return dbp;
  dbp = new Promise(resolve => {
    if (typeof indexedDB === 'undefined') { persistent = false; return resolve(null); }
    let rq;
    try { rq = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { persistent = false; return resolve(null); }
    rq.onupgradeneeded = () => {
      const db = rq.result;
      if (!db.objectStoreNames.contains('exercises')) db.createObjectStore('exercises', { keyPath: 'id' }).createIndex('user', 'user');
      if (!db.objectStoreNames.contains('attempts')) db.createObjectStore('attempts', { keyPath: 'key', autoIncrement: true }).createIndex('user', 'user');
      if (!db.objectStoreNames.contains('games')) db.createObjectStore('games', { keyPath: 'id' }).createIndex('user', 'user'); // v2: historial de partidas
      if (!db.objectStoreNames.contains('lessons')) db.createObjectStore('lessons', { keyPath: 'id' }).createIndex('user', 'user'); // v3: lecciones leídas
    };
    rq.onsuccess = () => { persistent = true; rq.result.onversionchange = () => { rq.result.close(); dbp = null; }; resolve(rq.result); };
    rq.onerror = rq.onblocked = () => { persistent = false; resolve(null); };
  });
  return dbp;
}
const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const txDone = t => new Promise((res, rej) => { t.oncomplete = () => res(); t.onabort = () => rej(t.error || new Error('Transacción abortada')); });

export async function isPersistent() { await getDb(); return persistent === true; }

export async function loadExercises(user) {
  const db = await getDb();
  if (!db) return [...mem.exercises.values()].filter(e => e.user === user);
  return reqP(db.transaction('exercises').objectStore('exercises').index('user').getAll(user));
}
export async function loadAttempts(user) {
  const db = await getDb();
  if (!db) return mem.attempts.filter(a => a.user === user);
  return reqP(db.transaction('attempts').objectStore('attempts').index('user').getAll(user));
}
// Inserta solo ejercicios que no existían (así se conserva el progreso de los ya guardados). Devuelve cuántos se añadieron.
export async function addNewExercises(list) {
  const db = await getDb();
  if (!db) { let n = 0; for (const e of list) if (!mem.exercises.has(e.id)) { mem.exercises.set(e.id, e); n++; } return n; }
  const t = db.transaction('exercises', 'readwrite'), st = t.objectStore('exercises');
  let added = 0;
  for (const e of list) { const r = st.add(e); r.onsuccess = () => { added++; }; r.onerror = ev => { ev.preventDefault(); ev.stopPropagation(); }; } // ya existe: se ignora sin abortar
  await txDone(t);
  return added;
}
export async function putExercise(ex) {
  const db = await getDb();
  if (!db) { mem.exercises.set(ex.id, ex); return; }
  const t = db.transaction('exercises', 'readwrite'); t.objectStore('exercises').put(ex); await txDone(t);
}
export async function addAttempt(a) {
  const db = await getDb();
  if (!db) { mem.attempts.push({ ...a }); return; }
  const t = db.transaction('attempts', 'readwrite'); t.objectStore('attempts').add({ ...a }); await txDone(t);
}
// Historial: un resumen por partida (id estable). Guardar de nuevo la misma partida la reemplaza, nunca la duplica.
export async function loadGames(user) {
  const db = await getDb();
  if (!db) return [...mem.games.values()].filter(g => g.user === user);
  return reqP(db.transaction('games').objectStore('games').index('user').getAll(user));
}
export async function saveGames(list) {
  const db = await getDb();
  if (!db) { for (const g of list) mem.games.set(g.id, g); return list.length; }
  const t = db.transaction('games', 'readwrite'), st = t.objectStore('games');
  for (const g of list) st.put(g);
  await txDone(t);
  return list.length;
}
// Biblioteca: ids de las lecciones que el usuario marcó como leídas.
export async function loadLessonsRead(user) {
  const db = await getDb();
  if (!db) return [...mem.lessons.values()].filter(r => r.user === user).map(r => r.lessonId);
  return (await reqP(db.transaction('lessons').objectStore('lessons').index('user').getAll(user))).map(r => r.lessonId);
}
export async function setLessonRead(user, lessonId, read) {
  const db = await getDb(), id = user + '|' + lessonId;
  if (!db) { if (read) mem.lessons.set(id, { id, user, lessonId, readAt: Date.now() }); else mem.lessons.delete(id); return; }
  const t = db.transaction('lessons', 'readwrite'), st = t.objectStore('lessons');
  if (read) st.put({ id, user, lessonId, readAt: Date.now() }); else st.delete(id);
  await txDone(t);
}
// Borra datos de un usuario. Por defecto solo el entrenamiento (ejercicios y resultados); el historial se borra aparte con ['games'] y las lecciones leídas con ['lessons'].
export async function clearUser(user, stores = ['exercises', 'attempts']) {
  const db = await getDb();
  if (!db) {
    if (stores.includes('exercises')) for (const [k, e] of mem.exercises) if (e.user === user) mem.exercises.delete(k);
    if (stores.includes('attempts')) mem.attempts = mem.attempts.filter(a => a.user !== user);
    if (stores.includes('games')) for (const [k, g] of mem.games) if (g.user === user) mem.games.delete(k);
    if (stores.includes('lessons')) for (const [k, r] of mem.lessons) if (r.user === user) mem.lessons.delete(k);
    return;
  }
  const t = db.transaction(stores, 'readwrite');
  for (const name of stores) {
    const st = t.objectStore(name), cur = st.index('user').openKeyCursor(IDBKeyRange.only(user));
    cur.onsuccess = () => { const c = cur.result; if (c) { st.delete(c.primaryKey); c.continue(); } };
  }
  await txDone(t);
}
