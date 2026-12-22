/* Installation comme application (PWA). */
(() => {
'use strict';
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;
let offer = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; });
const help = () => {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'Ouvre ce site dans Safari, touche le bouton Partager, puis « Sur l’écran d’accueil ».';
  if (/Android/.test(ua)) return 'Dans Chrome, ouvre le menu ⋮, puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».';
  if (/Macintosh/.test(ua) && !/Chrome|Edg/.test(ua)) return 'Dans Safari, ouvre le menu Fichier, puis « Ajouter au Dock ».';
  return 'Ouvre ce site dans Chrome ou Edge, puis clique sur l’icône d’installation dans la barre d’adresse (ou cherche « Installer » dans le menu).';
};
const b = document.createElement('button');
b.className = 'btn'; b.textContent = 'Télécharger';
b.onclick = async () => {
  if (offer) { offer.prompt(); await offer.userChoice; offer = null; return; }
  const d = document.createElement('dialog');
  d.style.cssText = 'max-width:320px;background:Canvas;color:CanvasText';
  d.innerHTML = '<p></p><button>Fermer</button>';
  d.querySelector('p').textContent = help();
  d.querySelector('button').onclick = () => d.remove();
  document.body.appendChild(d); d.showModal();
};
addEventListener('appinstalled', () => b.remove());
document.querySelector('header.top').appendChild(b);
})();
