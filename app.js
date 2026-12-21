import { render, foto, receber, restaurar } from './ui.js';
import { $ } from './util.js';

render();
$('file').addEventListener('change', e => foto(e.target.files[0]));
$('imp').addEventListener('change', e => restaurar(e.target.files[0]));

/* Service worker (offline + receber comprovante do app do banco) */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

/* Comprovante compartilhado pelo app do banco */
if (new URLSearchParams(location.search).has('compartilhado')) {
  history.replaceState(null, '', location.pathname);
  (async () => {
    try {
      const c = await caches.open('shared'), r = await c.match('./shared-file');
      if (r) { const b = await r.blob(); await c.delete('./shared-file'); receber(b, null); }
    } catch (e) {}
  })();
}

/* Botão "Instalar" */
let ev = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; $('inst').classList.remove('hide'); });
$('inst').addEventListener('click', async () => { if (!ev) return; ev.prompt(); await ev.userChoice; ev = null; $('inst').classList.add('hide'); });
