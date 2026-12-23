/* Page d'accueil des visiteurs non connectés. done('google') lance la connexion Google. */
window.cursusLanding = () => new Promise(done => {
  const card = (photo, ill, t, d) => '<figure><img src="' + photo + '" data-alt="' + ill + '" alt=""><figcaption><b>' + t + '</b><br>' + d + '</figcaption></figure>';
  const p = document.createElement('div'); p.id = 'landing';
  p.innerHTML = `<style>
#landing{position:fixed;inset:0;z-index:90;overflow:auto;background:#14294a;color:#fff;font-family:Roboto,Arial,sans-serif;text-align:left}
#landing .w{max-width:1150px;margin:auto;padding:0 24px}
#landing nav{display:flex;align-items:center;gap:26px;padding-top:20px;padding-bottom:20px;font-weight:600}
#landing nav strong{font-size:1.7rem;margin-right:auto}
#landing a{color:inherit;text-decoration:none}
#landing button{font:700 .95rem Roboto,Arial,sans-serif;padding:15px 22px;border-radius:5px;border:1px solid #fff;background:#fff;color:#14294a;cursor:pointer;transition:transform .2s}
#landing button:hover{transform:translateY(-3px)}
#landing button.o{background:none;color:#fff}
#landing button.g{background:#4285f4;border-color:#4285f4;color:#fff}
#landing .hero{display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:center;padding-top:30px;padding-bottom:70px}
#landing h1{font-size:clamp(2rem,4vw,3rem);line-height:1.12;margin:0 0 18px}
#landing h1 span{color:#f2b441}
#landing .b{display:flex;flex-wrap:wrap;gap:10px;margin:24px 0 16px}
#landing .m{position:relative;padding:0 0 40px 70px;animation:up .9s both}
#landing .win,#landing .tel{background:#fff;color:#1b2430;box-shadow:0 20px 40px #0006}
#landing .win{border-radius:10px;padding:18px;border-top:28px solid #0b182e}
#landing .tel{position:absolute;left:0;bottom:0;width:190px;border:8px solid #0b182e;border-radius:28px;padding:16px 12px;font-size:.85rem;animation:fl 6s ease-in-out infinite}
#landing .l{padding:10px 0 10px 130px;border-bottom:1px solid #e5e9f0}
#landing .band{background:#f4eee3;color:#14294a;text-align:center;padding:34px 0}
#landing .chips{display:flex;flex-wrap:wrap;justify-content:center;gap:14px 34px;font:800 1.25rem Roboto,Arial,sans-serif}
#landing .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:20px;padding-top:50px;padding-bottom:60px}
#landing figure{margin:0;background:#fff;color:#14294a;border-radius:16px;padding:10px 10px 16px;text-align:center}
#landing figure img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px}
@keyframes up{from{opacity:0;translate:0 40px}}@keyframes fl{50%{transform:translateY(-12px)}}
@media(max-width:800px){#landing .hero{grid-template-columns:1fr}#landing nav a{display:none}#landing .l{padding-left:125px;font-size:.85rem}}
@media(prefers-reduced-motion:reduce){#landing *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
</style>
<nav class="w"><strong>Cursus</strong><a href="#" data-to="band">Sujets</a><a href="#" data-to="cards">Comment ça marche</a><button class="o" data-go="email">Connexion</button></nav>
<div class="w hero"><div><h1>Conçu pour les apprenants.<br><span>Pensé pour progresser.</span></h1>
<p>Choisis un sujet : ton IA prépare un parcours, des leçons appuyées sur des références et des évaluations.</p>
<div class="b"><button data-go="email">S’inscrire avec un e-mail</button><button class="g" data-go="google">Continuer avec Google</button></div>
<p><small>La génération des cours utilise ta propre clé IA.</small></p></div>
<div class="m" aria-hidden="true"><div class="win"><div class="l"><b># communication numérique</b></div><div class="l">Jour 1 : Les fondamentaux</div><div class="l">Jour 2 : Les publics</div><div class="l">Jour 3 : La stratégie de contenu</div><div class="l">Interro de la semaine</div></div>
<div class="tel"><b>Interro du jour</b><p>Qu’est-ce qu’un persona ?</p><p>○ Un logiciel<br>● Un profil type du public<br>○ Un format vidéo</p></div></div></div>
<div class="band"><p><b>QUE VEUX-TU APPRENDRE ?</b></p><div class="w chips"><span>Communication</span><span>Data</span><span>Langues</span><span>Gestion</span><span>Maîtrise de soi</span></div></div>
<div class="w cards">` + card('photo-etude.jpg', 'ill-etude.svg', 'Étudie', 'Une leçon par jour, à ton rythme.') + card('photo-livres.jpg', 'ill-livres.svg', 'Approfondis', 'Théories, cas pratiques et exercices.') + card('photo-diplome.jpg', 'ill-diplome.svg', 'Progresse', 'Des interros, des examens et une note.') + '</div>';
  p.querySelectorAll('img').forEach(i => i.onerror = () => { i.onerror = null; i.src = i.dataset.alt; });
  p.querySelectorAll('[data-to]').forEach(a => a.onclick = e => { e.preventDefault(); p.querySelector('.' + a.dataset.to).scrollIntoView({ behavior: 'smooth' }); });
  p.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { p.remove(); done(b.dataset.go); });
  document.body.appendChild(p);
});
