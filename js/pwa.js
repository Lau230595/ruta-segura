/* =========================================================
   Ruta Segura · Disponibilidad y difusión
   · Funciona sin internet (service worker) y se instala como app.
   · Indicador "Sin conexión: puedes seguir jugando".
   · Botón Compartir resultado (Web Share API; si no hay, copia al portapapeles).
   ========================================================= */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const URL_JUEGO = 'https://ruta-segura-woad.vercel.app';

/* ---------- service worker (no funciona abriendo el archivo con doble clic) ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

/* ---------- instalar como app ---------- */
let deferred = null;
const inst = $('installBtn');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (inst) inst.hidden = false; });
addEventListener('appinstalled', () => { deferred = null; if (inst) inst.hidden = true; toast('Ruta Segura quedó instalada'); });
if (inst) inst.onclick = async () => {
  if (!deferred) return;
  deferred.prompt();
  try { await deferred.userChoice; } catch (e) {}
  deferred = null; inst.hidden = true;
};

/* ---------- indicador sin conexión ---------- */
const off = $('offline');
function net() { if (off) off.hidden = navigator.onLine; }
addEventListener('online', net); addEventListener('offline', net); net();

/* ---------- compartir resultado ---------- */
function toast(msg) {
  const t = $('shareToast'); if (!t) return;
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.tm); toast.tm = setTimeout(() => t.classList.remove('on'), 2600);
}
const share = $('shareBtn');
if (share) share.onclick = async () => {
  const lvl = ($('rLevel').textContent || '').trim(), title = ($('rTitle').textContent || '').trim();
  const stars = ($('rStars').getAttribute('aria-label') || '').trim(), pts = ($('rScore').textContent || '').trim();
  const text = `${title} · ${lvl} · ${pts} pts · ${stars}. ¿Te atreves a cruzar Arequipa respetando las normas de tránsito? Juega Ruta Segura:`;
  if (window.RS) window.RS.SFX.click();
  try {
    if (navigator.share) { await navigator.share({ title: 'Ruta Segura · Arequipa', text, url: URL_JUEGO }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + ' ' + URL_JUEGO); toast('Resultado copiado: pégalo en WhatsApp o redes'); }
  catch (e) { toast(URL_JUEGO); }
};
})();
