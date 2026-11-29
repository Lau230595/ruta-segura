/* =========================================================
   Ruta Segura · Accesibilidad e inclusión
   Diseño inclusivo (ISO 9241-210, WCAG 2.2): el juego debe poder usarse
   con baja visión, con sordera o en el ruido de la feria, por personas
   fotosensibles y por niños o adultos mayores que necesitan más tiempo.
   Opciones (se guardan en el navegador):
     · Leer en voz alta: avisos, semáforo y micro-explicaciones (Web Speech API).
     · Vibración: patrón distinto para acierto, precaución e infracción (móviles).
     · Texto grande: agranda indicadores, avisos y lecciones.
     · Sin destellos ni sacudidas: para personas fotosensibles o con mareo.
     · Alto contraste de interfaz: bordes y textos más marcados.
     · Velocidad del juego: normal, pausada (75 %) o lenta (60 %).
   ========================================================= */
(() => {
'use strict';
const KEY = 'rutaSegura.accesibilidad.v1';
const prefersCalm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEF = { voz: false, vibra: true, grande: false, calma: prefersCalm, contraste: false, velocidad: 1 };
let cfg;
try { cfg = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { cfg = Object.assign({}, DEF); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };

/* ---------- voz ---------- */

/* ---------- voz ---------- */
const canSpeak = 'speechSynthesis' in window;
let voice = null;
let feedbackSpeaking = false;
let signalTimer = null;

function pickVoice() {
  if (!canSpeak) return;

  const vs = speechSynthesis.getVoices();
  voice = vs.find(v => /es[-_]PE/i.test(v.lang))
    || vs.find(v => /es[-_](419|MX|US|CO|AR|CL)/i.test(v.lang))
    || vs.find(v => /^es/i.test(v.lang))
    || null;
}

if (canSpeak) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}

function speak(text, priority = false) {
  if (!cfg.voz || !canSpeak || !text) return;

  // Evita que un aviso normal interrumpa una infracción.
  if (feedbackSpeaking && !priority) return;

  if (priority) feedbackSpeaking = true;
  else feedbackSpeaking = false;

  speechSynthesis.cancel();

  const textoVoz = String(text)
    .replace(/\+(\d+)/g, 'más $1')
    .replace(/[x×]\s*(\d+)/gi, 'por $1')
    .replace(/·/g, ',')
    .replace(/\s+/g, ' ')
    .trim();

    const u = new SpeechSynthesisUtterance(textoVoz);

  u.lang = voice ? voice.lang : 'es-PE';
  if (voice) u.voice = voice;

  // Más rápida para señales; un poco más pausada para infracciones.
  u.rate = priority ? 1.2 : 1.3;

  u.onend = () => {
    if (priority) feedbackSpeaking = false;
  };

  u.onerror = () => {
    if (priority) feedbackSpeaking = false;
  };

  speechSynthesis.speak(u);
}


/* ---------- vibración háptica (canal táctil) ---------- */
const VIB = { ok: [40], warn: [70, 60, 70], bad: [220, 90, 220] };
function vibrate(type) { if (cfg.vibra && navigator.vibrate) { try { navigator.vibrate(VIB[type] || 30); } catch (e) {} } }

/* ---------- ganchos que llama el juego ---------- */

function onFeedback(type, text) {
  vibrate(type);

  // Las infracciones y avisos importantes tienen prioridad.
  speak(text, true);
}

let lastSignal = '';
let lastSpokenStreet = '';

function onSignal(street, text) {
  const t = String(text || '')
    .replace(/\s*\(\d+\s*s\)/, '')
    .trim();

  if (!t || feedbackSpeaking) return;

  let message = '';

  // Identificar primero las situaciones especiales.
    if (/ambulancia|veh[ií]culo de emergencia|emergencia/i.test(t)) {
    message = '¡Atención! Ambulancia. Cede el paso y oríllate a la derecha.';

    } else if (/polic[ií]a/i.test(t)) {

    // Diferenciar las órdenes del policía.
    if (/ALTO|detente/i.test(t)) {
        message = 'Policía indica ALTO. Detente y espera sus instrucciones.';
    } else if (/PASE|avanza/i.test(t)) {
        message = 'Policía indica PASE. Avanza con precaución.';
    } else if (/va a parar|atención/i.test(t)) {
        message = 'Atención. El policía va a cambiar la indicación.';
    } else {
        message = 'Atención. Sigue las indicaciones del policía.';
    }

    } else if (/cinturón/i.test(t)) {
    message = 'Abróchate el cinturón.';

    } else if (/peatones|escolares/i.test(t)) {
    message = 'Atención. Peatones cruzando. Detente.';

    } else if (/PARE/i.test(t)) {
    message = 'Señal de PARE. Detente por completo.';

    } else if (/CEDA EL PASO/i.test(t)) {
    message = 'Ceda el paso. Comprueba que la vía esté libre.';

    } else if (/ROJO|ALTO|detente|espera/i.test(t)) {
    message = 'Semáforo en rojo. Detente.';

    } else if (/VERDE|PASE|vía libre/i.test(t)) {
    message = 'Semáforo en verde. Avanza con precaución.';

    } else if (/ÁMBAR|va a parar|por cambiar/i.test(t)) {
    message = 'Semáforo en ámbar. Prepárate para detenerte.';

    } else {
    message = t;
    }

  // Evitar repetir el mismo estado en cada actualización del HUD.
  const key = `${street}|${message}`;
  if (key === lastSignal) return;

  lastSignal = key;

  // Decir el nombre de la avenida solo cuando cambia.
  const streetName = String(street || '').split(' · ')[0].trim();
  const prefix = streetName && streetName !== lastSpokenStreet
    ? `${streetName}. `
    : '';

  if (streetName) lastSpokenStreet = streetName;

  speak(prefix + message);
}


/* ---------- aplicar ajustes a la interfaz ---------- */
function apply() {
  const b = document.body;
  b.classList.toggle('a11y-big', cfg.grande);
  b.classList.toggle('a11y-calm', cfg.calma);
  b.classList.toggle('a11y-contrast', cfg.contraste);
  document.querySelectorAll('[data-a11y]').forEach(el => {
    const on = !!cfg[el.dataset.a11y];
    el.setAttribute('aria-checked', String(on));
    el.classList.toggle('on', on);

    const state = el.querySelector('.a11y-state');
    if (state) {
    state.textContent = on ? 'Activado' : 'Activar';
    }
  });
  document.querySelectorAll('[data-speed]').forEach(el => {
    const on = Number(el.dataset.speed) === cfg.velocidad;
    el.setAttribute('aria-checked', String(on)); el.classList.toggle('on', on);
  });
  if (!canSpeak) { const v = document.querySelector('[data-a11y="voz"]'); if (v) { v.disabled = true; v.title = 'Este navegador no permite leer en voz alta'; } }
  if (!navigator.vibrate) { const v = document.querySelector('[data-a11y="vibra"]'); if (v) { v.disabled = true; v.title = 'Este dispositivo no vibra'; } }
}
document.querySelectorAll('[data-a11y]').forEach(el => el.addEventListener('click', () => {
  const k = el.dataset.a11y; cfg[k] = !cfg[k]; save(); apply();
  if (k === 'voz' && cfg.voz) speak('Lectura en voz alta activada');
  if (k === 'vibra' && cfg.vibra) vibrate('ok');
}));
document.querySelectorAll('[data-speed]').forEach(el => el.addEventListener('click', () => {
  cfg.velocidad = Number(el.dataset.speed); save(); apply();
  speak(el.textContent.trim());
}));
apply();

window.RSA = {
  get speed() { return cfg.velocidad; },
  get reduceMotion() { return cfg.calma; },
  get voice() { return cfg.voz; },
  speak, onFeedback, onSignal, vibrate
};
})();
