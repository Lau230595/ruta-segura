/* =========================================================
   Ruta Segura · Evaluación con usuarios (feria)
   Mide dos cosas con cada participante, de forma anónima:
     1) Aprendizaje: 5 preguntas de situaciones viales ANTES y DESPUÉS de jugar
        (pre-test / post-test) → ganancia = aciertos post − aciertos pre.
     2) Usabilidad: System Usability Scale (SUS, Brooke 1996), 10 ítems Likert 1–5.
        Puntaje SUS = 2,5 × [Σ(ítems impares − 1) + Σ(5 − ítems pares)], de 0 a 100.
        Interpretación con la escala de adjetivos de Bangor, Kortum y Miller (2009);
        68 es el promedio de referencia.
   Se activa en Datos IHC → "Modo evaluación de feria". Sin activarlo, al terminar
   una partida se ofrece responder solo el SUS (opcional).
   ========================================================= */
(() => {
'use strict';
const RS = window.RS;
if (!RS) return;
const $ = id => document.getElementById(id);
const KEY = 'rutaSegura.evaluaciones.v1', MODE_KEY = 'rutaSegura.evalModo.v1';

const PREGUNTAS = [
  { q: 'Estás en la vereda y el semáforo peatonal muestra la figura roja de pie. ¿Qué haces?',
    o: ['Espero en la vereda hasta que aparezca la figura verde', 'Cruzo rápido si no veo autos cerca', 'Cruzo por fuera de la cebra para llegar antes', 'Bajo a la pista y espero ahí el verde'] },
  { q: 'Tienes luz verde para cruzar y se acerca una ambulancia con sirena. ¿Qué haces?',
    o: ['Me quedo en la vereda y le cedo el paso', 'Cruzo, porque yo tengo la luz verde', 'Corro para cruzar antes que llegue', 'Me detengo en medio de la pista'] },
  { q: 'El semáforo está en verde, pero el policía de tránsito te indica ALTO. ¿A quién obedeces?',
    o: ['Al policía: su indicación prevalece sobre el semáforo', 'Al semáforo, porque está en verde', 'A ninguno, cruzo si no vienen autos', 'Al conductor que esté más cerca'] },
  { q: 'Manejas frente a un colegio (zona escolar). ¿Cuál es la velocidad máxima?',
    o: ['30 km/h', '50 km/h', '40 km/h', '60 km/h'] },
  { q: 'Llegas manejando a una señal PARE y no ves ningún auto. ¿Qué haces?',
    o: ['Me detengo por completo antes de la línea y luego avanzo si es seguro', 'Reduzco la velocidad y paso sin detenerme', 'Toco el claxon y continúo', 'Acelero para cruzar rápido'] }
];
const SUS = [
  'Creo que me gustaría usar este juego con frecuencia.',
  'Encontré el juego innecesariamente complejo.',
  'Pensé que el juego era fácil de usar.',
  'Creo que necesitaría el apoyo de otra persona para poder usar este juego.',
  'Encontré que las distintas partes del juego estaban bien integradas.',
  'Pensé que había demasiada inconsistencia en el juego.',
  'Imagino que la mayoría de las personas aprendería a usar este juego muy rápido.',
  'Encontré el juego muy incómodo de usar.',
  'Me sentí muy seguro/a usando el juego.',
  'Necesité aprender muchas cosas antes de poder usar este juego.'
];
const LIKERT = ['Totalmente en desacuerdo', 'En desacuerdo', 'Neutral', 'De acuerdo', 'Totalmente de acuerdo'];

const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
const store = list => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} };
let evalOn = false; try { evalOn = localStorage.getItem(MODE_KEY) === '1'; } catch (e) {}
function susScore(r) { let s = 0; r.forEach((v, i) => { s += i % 2 === 0 ? v - 1 : 5 - v; }); return s * 2.5; }
function adjetivo(s) { return s >= 85.5 ? 'Excelente' : s >= 72.6 ? 'Bueno' : s >= 52 ? 'Aceptable' : s >= 39 ? 'Pobre' : 'Muy pobre'; }

/* ---------- estado del participante ---------- */
let part = null;        // { id, t0, pre:[], post:[], sus:[], juego:{} }
let flow = null;        // { steps:[...], i, done:fn }

/* ---------- motor de pasos (una pregunta por pantalla, botones grandes) ---------- */
function open() { RS.setState('eval'); RS.show(null); $('sEval').classList.add('show'); }
function closeEval() { $('sEval').classList.remove('show'); }
function run(steps, done) { flow = { steps, i: 0, done }; open(); renderStep(); }
function renderStep() {
  const st = flow.steps[flow.i];
  $('evKicker').textContent = st.kicker || '';
  $('evTitle').textContent = st.title;
  $('evProg').style.width = (flow.i / flow.steps.length * 100) + '%';
  const body = $('evBody'); body.textContent = '';
  if (st.text) { const p = document.createElement('p'); p.className = 'evtext'; p.textContent = st.text; body.appendChild(p); }
  const box = document.createElement('div'); box.className = st.likert ? 'evlikert' : 'evopts';
  (st.options || []).forEach((label, k) => {
    const b = document.createElement('button'); b.className = st.likert ? 'evl' : 'exopt';
    const n = document.createElement('span'); n.className = 'n'; n.textContent = k + 1;
    const t = document.createElement('span'); t.textContent = label;
    b.append(n, t); b.onclick = () => answer(k); box.appendChild(b);
  });
  body.appendChild(box);
  (st.buttons || []).forEach(([label, fn, primary]) => {
    const b = document.createElement('button'); b.className = 'btn' + (primary ? ' primary' : ''); if (primary) b.style.margin = '0';
    b.textContent = label; b.onclick = fn; body.appendChild(b);
  });
  setTimeout(() => { const f = body.querySelector('button'); if (f) f.focus({ preventScroll: true }); }, 30);
}
function answer(k) {
  const st = flow.steps[flow.i];
  RS.SFX.click();
  if (st.onAnswer) st.onAnswer(k);
  next();
}
function next() { if (flow.i < flow.steps.length - 1) { flow.i++; renderStep(); } else { const d = flow.done; flow = null; d && d(); } }

function testSteps(kicker, target) {
  return shuffle(PREGUNTAS).map((p, n) => {
    const opts = shuffle(p.o.map((txt, k) => ({ txt, ok: k === 0 })));
    return { kicker, title: `Pregunta ${n + 1} de ${PREGUNTAS.length}`, text: p.q, options: opts.map(o => o.txt),
      onAnswer: k => target.push(opts[k].ok ? 1 : 0) };
  });
}
function susSteps(target) {
  return SUS.map((txt, i) => ({ kicker: 'TU OPINIÓN SOBRE EL JUEGO (SUS)', title: `Afirmación ${i + 1} de 10`, text: txt, options: LIKERT, likert: true,
    onAnswer: k => { target[i] = k + 1; } }));
}

/* ---------- ganchos llamados por el juego ---------- */
// Antes de jugar: si el modo evaluación está activo y no hay participante, consentimiento + pre-test.
function gate(go) {
  if (!evalOn || part) return false;
  const nuevo = { id: 'P-' + Date.now().toString(36).toUpperCase(), t0: Date.now(), pre: [], post: [], sus: [] };
  run([{ kicker: 'EVALUACIÓN DE FERIA · ANÓNIMA', title: 'Antes de jugar: 5 preguntas rápidas',
    text: 'Responde 5 situaciones viales (menos de 1 minuto). Al terminar el juego responderás las mismas y nos darás tu opinión. No pedimos tu nombre: solo medimos si el juego ayuda a aprender.',
    buttons: [['Empezar (1 min)', () => { part = nuevo; flow.steps = flow.steps.concat(testSteps('ANTES DE JUGAR', nuevo.pre)); next(); }, true],
              ['Jugar sin evaluar', () => { flow = null; closeEval(); go(); }]] }],
    () => { closeEval(); RS.toMenu(); setTimeout(go, 60); });
  return true;
}
// Al terminar la partida: botón para cerrar la evaluación (o SUS opcional).
function afterGame(info) {
  const row = document.querySelector('#sResults .btnrow');
  const old = $('evResBtn'); if (old) old.remove();
  if (!row) return;
  const b = document.createElement('button'); b.id = 'evResBtn'; b.className = 'btn';
  if (part) {
    part.juego = info;
    b.classList.add('primary'); b.style.margin = '0';
    b.textContent = 'Terminar evaluación (2 min)';
    b.onclick = () => postTest();
    row.insertBefore(b, row.firstChild);
    setTimeout(() => b.focus({ preventScroll: true }), 120);
  } else {
    b.textContent = 'Opinar (1 min)';
    b.onclick = () => susOnly(info);
    row.appendChild(b);
  }
}
function postTest() {
  const p = part;
  run(testSteps('DESPUÉS DE JUGAR', p.post).concat(susSteps(p.sus)), () => saveAndThank(p, true));
}
function susOnly(info) {
  const p = { id: 'S-' + Date.now().toString(36).toUpperCase(), t0: Date.now(), pre: [], post: [], sus: [], juego: info, soloSus: true };
  run(susSteps(p.sus), () => saveAndThank(p, false));
}
function saveAndThank(p, conTest) {
  const pre = p.pre.reduce((a, b) => a + b, 0), post = p.post.reduce((a, b) => a + b, 0), sus = susScore(p.sus);
  const list = load();
  list.push({ id: p.id, fecha: new Date().toISOString(), tipo: conTest ? 'pre_post_sus' : 'solo_sus',
    dispositivo: document.body.classList.contains('touch') ? 'tactil' : 'teclado',
    modo_jugado: (p.juego && p.juego.modo) || '', nivel: (p.juego && p.juego.nivel) || '', resultado: p.juego ? (p.juego.won ? 'meta' : 'no_meta') : '',
    pre: conTest ? pre : '', post: conTest ? post : '', ganancia: conTest ? post - pre : '', sus, sus_items: p.sus.join(' '),
    duracion_s: Math.round((Date.now() - p.t0) / 1000) });
  store(list);
  if (conTest) part = null;
  flow = null;
  const steps = [{ kicker: '¡GRACIAS POR PARTICIPAR!', title: conTest ? `Antes: ${pre}/5 · Después: ${post}/5` : `Tu evaluación: ${sus} / 100`,
    text: conTest
      ? (post > pre ? `¡Mejoraste ${post - pre} respuesta(s) después de jugar! ` : post === pre ? 'Mantuviste tu puntaje. ' : 'Revisa las micro-lecciones para reforzar. ')
        + `Tu evaluación de usabilidad (SUS): ${sus}/100 · ${adjetivo(sus)}.`
      : `Usabilidad (SUS): ${adjetivo(sus)}. El promedio de referencia es 68. ¡Gracias por ayudarnos a mejorar Ruta Segura!`,
    buttons: [['Volver al menú', () => { flow = null; closeEval(); RS.toMenu(); }, true]] }];
  flow = { steps, i: 0, done: null }; renderStep();
  $('evProg').style.width = '100%';
  RS.SFX.win();
}

/* ---------- panel en Datos IHC ---------- */
function avg(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; }
function renderPanel() {
  const sw = $('evSwitch'); if (!sw) return;
  sw.setAttribute('aria-checked', String(evalOn)); sw.classList.toggle('on', evalOn);
  const list = load(), full = list.filter(r => r.tipo === 'pre_post_sus'), susAll = list.map(r => r.sus);
  const preA = avg(full.map(r => r.pre)), postA = avg(full.map(r => r.post)), susA = avg(susAll);
  const mej = full.length ? Math.round(full.filter(r => r.ganancia > 0).length / full.length * 100) : null;
  const m = [
    [list.length, 'Evaluaciones registradas'],
    [susA == null ? '—' : susA.toFixed(1), susA == null ? 'SUS promedio (0–100)' : `SUS promedio · ${adjetivo(susA)} (ref. 68)`],
    [preA == null ? '—' : `${preA.toFixed(1)} → ${postA.toFixed(1)}`, 'Aciertos antes → después (de 5)'],
    [mej == null ? '—' : mej + '%', 'Participantes que mejoraron']
  ];
  const box = $('evMetrics'); box.textContent = '';
  m.forEach(([v, l]) => { const d = document.createElement('div'); d.className = 'metric'; const b = document.createElement('b'); b.textContent = v; const s = document.createElement('span'); s.textContent = l; d.append(b, s); box.appendChild(d); });
  const bars = $('evBars');
  if (preA == null) { bars.style.display = 'none'; return; }
  bars.style.display = 'grid';
  $('evBarPre').style.width = (preA / 5 * 100) + '%'; $('evBarPreV').textContent = preA.toFixed(1) + ' / 5';
  $('evBarPost').style.width = (postA / 5 * 100) + '%'; $('evBarPostV').textContent = postA.toFixed(1) + ' / 5';
}
function csvCell(v) { v = v == null ? '' : String(v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function exportCsv() {
  const cols = ['id', 'fecha', 'tipo', 'dispositivo', 'modo_jugado', 'nivel', 'resultado', 'pre', 'post', 'ganancia', 'sus', 'sus_items', 'duracion_s'];
  const text = '﻿' + [cols].concat(load().map(r => cols.map(c => r[c]))).map(r => r.map(csvCell).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = 'ruta_segura_evaluaciones.csv'; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}
$('evSwitch').onclick = () => { evalOn = !evalOn; try { localStorage.setItem(MODE_KEY, evalOn ? '1' : '0'); } catch (e) {} renderPanel(); };
$('evExport').onclick = exportCsv;
$('dataBtn').addEventListener('click', renderPanel);
addEventListener('keydown', e => {
  if (RS.getState() !== 'eval' || !flow) return;
  const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3, Numpad5: 4 }[e.code];
  const st = flow.steps[flow.i];
  if (n != null && st.options && n < st.options.length) { e.preventDefault(); answer(n); }
});
renderPanel();

window.RSE = { gate, afterGame, get activo() { return evalOn; } };
})();
