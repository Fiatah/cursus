/* Comptes (Supabase) + génération (Gemini, OpenAI ou Claude, avec la clé de chaque utilisateur). */
(() => {
'use strict';
const C = window.CURSUS_CONFIG || {};
const recovery = location.hash.includes('type=recovery');
const fail = (code, message) => Object.assign(new Error(message || code), { code });

function panel(html) {
  let p = document.getElementById('auth');
  if (!p) {
    p = document.createElement('div'); p.id = 'auth';
    p.style.cssText = 'position:fixed;inset:0;z-index:100;overflow:auto;background:Canvas;color:CanvasText;padding:12vh 20px';
    document.body.appendChild(p);
  }
  p.innerHTML = '<div style="max-width:340px;margin:auto;display:grid;gap:12px">' + html + '</div>';
  p.querySelectorAll('input').forEach(i => i.style.cssText = 'font:16px inherit;padding:10px;width:100%;box-sizing:border-box');
  p.querySelectorAll('button').forEach(b => b.style.cssText = 'font:inherit;padding:10px;cursor:pointer');
  return p;
}
/* Bloque le bouton et annonce l'attente pendant une action de compte. */
function busy(btn, fn) {
  return async () => {
    const box = btn.parentNode, all = box.querySelectorAll('button'), label = btn.textContent;
    all.forEach(b => b.disabled = true); btn.innerHTML = '<span class="spin"></span> Patiente…';
    try { await fn(); } finally { all.forEach(b => b.disabled = false); btn.textContent = label; }
  };
}
const ready = () => new Promise(r => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r) : r());

async function login() {
  await ready();
  if (!window.supabase || !C.supabaseUrl || C.supabaseUrl.includes('TON-PROJET')) {
    panel('<h1>Cursus</h1><p>Configuration manquante : renseigne config.js (voir README.md), puis recharge la page.</p>');
    return new Promise(() => {});
  }
  const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey);
  const { data } = await sb.auth.getSession();
  let user = data.session && data.session.user;
  if (user && recovery) await new Promise(done => {
    const p = panel('<h1>Nouveau mot de passe</h1><input type="password" id="np" autocomplete="new-password"><button id="ok">Enregistrer</button><p id="msg" role="alert"></p>');
    p.querySelector('#ok').onclick = async () => {
      const { error } = await sb.auth.updateUser({ password: p.querySelector('#np').value });
      if (error) p.querySelector('#msg').textContent = error.message; else done();
    };
  });
  const choice = !user && window.cursusLanding ? await window.cursusLanding() : '';
  if (!user) user = await new Promise(done => {
    const p = panel('<h1>Cursus</h1><p>Connecte-toi pour retrouver tes cours.</p><button id="google">Continuer avec Google</button><input type="email" id="em" placeholder="Adresse e-mail" autocomplete="email"><input type="password" id="pw" placeholder="Mot de passe (6 caractères minimum)" autocomplete="current-password"><button id="in">Se connecter</button><button id="up">Créer un compte</button><button id="lost">Mot de passe oublié</button><p id="msg" role="alert"></p>');
    const msg = t => p.querySelector('#msg').textContent = t;
    const creds = () => ({ email: p.querySelector('#em').value.trim(), password: p.querySelector('#pw').value });
    const back = location.origin + location.pathname;
    p.querySelector('#google').onclick = busy(p.querySelector('#google'), async () => {
      const r = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back } });
      if (r.error) msg('Connexion Google impossible : ' + r.error.message);
    });
    if (choice === 'google') setTimeout(() => p.querySelector('#google').click());
    p.querySelector('#in').onclick = busy(p.querySelector('#in'), async () => {
      const r = await sb.auth.signInWithPassword(creds());
      if (r.error) msg('Connexion impossible : ' + r.error.message); else done(r.data.user);
    });
    p.querySelector('#up').onclick = busy(p.querySelector('#up'), async () => {
      const r = await sb.auth.signUp({ ...creds(), options: { emailRedirectTo: back } });
      if (r.error) msg('Création impossible : ' + r.error.message);
      else if (r.data.session) done(r.data.user);
      else msg('Vérifie ta boîte mail pour confirmer ton compte.');
    });
    p.querySelector('#lost').onclick = busy(p.querySelector('#lost'), async () => {
      const r = await sb.auth.resetPasswordForEmail(creds().email, { redirectTo: back });
      msg(r.error ? r.error.message : 'Si ce compte existe, un e-mail vient de partir.');
    });
  });
  const el = document.getElementById('auth'); if (el) el.remove();
  if (recovery || location.hash.includes('access_token')) history.replaceState(null, '', location.pathname);
  addButtons(sb, user);
  return { sb, user };
}
const session = login();
/* Voix naturelle : synthèse vocale Gemini, avec la clé Gemini de la personne. */
let uid = '';
session.then(x => { uid = x.user.id; });
const geminiKey = () => { try { return localStorage.getItem('cursus-key-gemini-' + uid) || ''; } catch (e) { return ''; } };
const spoken = new Map();
window.cursusHasNatural = () => !!geminiKey();
window.cursusNatural = async (text, voiceName, how) => {
  const id = voiceName + '|' + how + '|' + text;
  if (spoken.has(id)) return spoken.get(id);
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': geminiKey() },
    body: JSON.stringify({ contents: [{ parts: [{ text: 'Lis ce texte en français ' + how + ' : ' + text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } } })
  });
  if (!res.ok) throw fail('tts');
  const part = (await res.json()).candidates[0].content.parts.find(p => p.inlineData).inlineData;
  let bytes = Uint8Array.from(atob(part.data), ch => ch.charCodeAt(0));
  if (!/wav|mp3|mpeg|ogg/.test(part.mimeType)) {
    const rate = Number((/rate=(\d+)/.exec(part.mimeType) || [])[1]) || 24000, head = new DataView(new ArrayBuffer(44));
    const str = (at, v) => [...v].forEach((ch, i) => head.setUint8(at + i, ch.charCodeAt(0)));
    str(0, 'RIFF'); head.setUint32(4, 36 + bytes.length, true); str(8, 'WAVEfmt '); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true);
    head.setUint32(24, rate, true); head.setUint32(28, rate * 2, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true); str(36, 'data'); head.setUint32(40, bytes.length, true);
    bytes = new Blob([head, bytes]);
  }
  const url = URL.createObjectURL(new Blob([bytes], { type: /mp3|mpeg/.test(part.mimeType) ? 'audio/mpeg' : /ogg/.test(part.mimeType) ? 'audio/ogg' : 'audio/wav' }));
  spoken.set(id, url); return url;
};
window.cursusSession = session;
const AI = {
  gemini: { name: 'Gemini (Google)', note: 'Offre gratuite, sans carte bancaire, avec des limites. En gratuit, Google peut utiliser tes textes : n’y mets rien de confidentiel.', url: 'https://aistudio.google.com/apikey',
    steps: ['Ouvre le site et connecte-toi avec ton compte Google.', 'Clique sur « Create API key ».', 'Copie la clé et colle-la ci-dessous.'] },
  openai: { name: 'ChatGPT (OpenAI)', note: 'Payant à l’usage, séparé de l’abonnement ChatGPT.', url: 'https://platform.openai.com/api-keys',
    steps: ['Ouvre le site et crée un compte ou connecte-toi.', 'Ajoute du crédit dans « Billing ».', 'Clique sur « Create new secret key », copie-la et colle-la ci-dessous.'] },
  claude: { name: 'Claude (Anthropic)', note: 'Payant à l’usage, séparé de l’abonnement Claude.', url: 'https://console.anthropic.com/settings/keys',
    steps: ['Ouvre le site et crée un compte ou connecte-toi.', 'Ajoute du crédit dans « Billing ».', 'Clique sur « Create Key », copie-la et colle-la ci-dessous.'] }
};
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { return ''; } };
const keyName = (ai, uid) => 'cursus-key-' + ai + '-' + uid;
async function current() {
  const uid = (await session).user.id;
  const old = store('cursus-key-' + uid);
  if (old) { store(keyName('claude', uid), old); store('cursus-key-' + uid, ''); }
  const ai = store('cursus-ai-' + uid) || (old ? 'claude' : 'gemini');
  return { ai, key: store(keyName(ai, uid)) };
}
async function settings() {
  const uid = (await session).user.id;
  const { ai } = await current();
  const p = panel('<h2>Choisis ton IA</h2><select id="ai">' + Object.entries(AI).map(([id, a]) => '<option value="' + id + '">' + a.name + '</option>').join('') + '</select><div id="help"></div><input type="password" id="k" placeholder="Colle ta clé ici" autocomplete="off"><button id="ok">Enregistrer</button><button id="rm">Supprimer la clé</button><button id="no">Fermer</button><p id="msg" role="alert"></p>');
  const sel = p.querySelector('#ai');
  sel.style.cssText = 'font:16px inherit;padding:10px';
  sel.value = ai;
  const show = () => {
    const a = AI[sel.value];
    p.querySelector('#help').innerHTML = '<p>' + a.note + '</p><ol>' + a.steps.map(t => '<li>' + t + '</li>').join('') + '</ol><p><a href="' + a.url + '" target="_blank" rel="noopener">Obtenir ma clé</a></p><p>' + (store(keyName(sel.value, uid)) ? 'Une clé est déjà enregistrée dans ce navigateur.' : 'La clé reste dans ce navigateur. Ne la partage avec personne.') + '</p>';
    p.querySelector('#msg').textContent = '';
  };
  sel.onchange = show; show();
  p.querySelector('#ok').onclick = () => {
    const v = p.querySelector('#k').value.trim();
    if (!v && !store(keyName(sel.value, uid))) { p.querySelector('#msg').textContent = 'Colle d’abord ta clé.'; return; }
    if (v) store(keyName(sel.value, uid), v);
    store('cursus-ai-' + uid, sel.value); p.remove();
  };
  p.querySelector('#rm').onclick = () => { store(keyName(sel.value, uid), ''); show(); };
  p.querySelector('#no').onclick = () => p.remove();
}

function addButtons(sb, user) {
  const menu = document.createElement('details'); menu.className = 'menu';
  menu.innerHTML = '<summary aria-label="Menu"><svg xmlns="http://www.w3.org/2000/svg" width="1.3em" height="1.3em" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ><path d="M4 5h16" /><path d="M4 12h16" /><path d="M4 19h16" /></svg></summary><div><a href="#profil"><svg xmlns="http://www.w3.org/2000/svg" width="1.3em" height="1.3em" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg> Mon profil</a><button><svg xmlns="http://www.w3.org/2000/svg" width="1.3em" height="1.3em" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ><path d="M12 8V4H8" /><rect width="16" height="12" x="4" y="8" rx="2" /><path d="M2 14h2" /><path d="M20 14h2" /><path d="M15 13v2" /><path d="M9 13v2" /></svg> Mon IA</button><button><svg xmlns="http://www.w3.org/2000/svg" width="1.3em" height="1.3em" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /></svg> Se déconnecter</button></div>';
  const [ai, out] = menu.querySelectorAll('button');
  ai.onclick = settings;
  out.onclick = async () => { out.disabled = true; out.textContent = 'Déconnexion…'; await sb.auth.signOut(); location.hash = ''; location.reload(); };
  document.addEventListener('click', e => { if (!menu.contains(e.target) || e.target.closest('a,button')) menu.open = false; }, true);
  document.querySelector('header.top').appendChild(menu);
}

function collection() {
  const table = async () => (await session).sb.from('docs');
  const check = r => { if (r.error) throw fail(r.error.code, r.error.message); return r.data; };
  return {
    async get() {
      const rows = [];
      for (let i = 0; ; i += 500) {
        const part = check(await (await table()).select('id,data').order('id').range(i, i + 499));
        rows.push(...part); if (part.length < 500) break;
      }
      return { docs: rows.map(r => ({ id: r.id, data: () => r.data })) };
    },
    doc: id => ({
      async set(data) { const { user } = await session; check(await (await table()).upsert({ user_id: user.id, id, data })); },
      async delete() { check(await (await table()).delete().eq('id', id)); }
    })
  };
}

const wait = (s, signal) => new Promise((ok, ko) => {
  const t = setTimeout(ok, s * 1000);
  if (signal) signal.addEventListener('abort', () => { clearTimeout(t); ko(fail('cancelled')); }, { once: true });
});

function request(ai, key, prompt, o) {
  const json = { 'content-type': 'application/json' };
  if (ai === 'openai' && o.webSearch) return {
    url: 'https://api.openai.com/v1/responses',
    headers: { ...json, authorization: 'Bearer ' + key },
    body: { model: 'gpt-6.1-terra', input: prompt, tools: [{ type: 'web_search' }], max_output_tokens: 16000 },
    read: d => (d.output || []).flatMap(x => x.content || []).map(x => x.text || '').join(''),
    sources: d => (d.output || []).flatMap(x => x.content || []).flatMap(x => x.annotations || []).map(a => ({ url: a.url, title: a.title }))
  };
  if (ai === 'gemini') return {
    url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    headers: { ...json, 'x-goog-api-key': key },
    body: { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 16000 }, ...(o.webSearch ? { tools: [{ google_search: {} }] } : {}) },
    sources: d => ((((d.candidates || [])[0] || {}).groundingMetadata || {}).groundingChunks || []).map(c => ({ url: c.web && c.web.uri, title: c.web && c.web.title })),
    read: d => ((((d.candidates || [])[0] || {}).content || {}).parts || []).filter(x => !x.thought).map(x => x.text || '').join('')
  };
  if (ai === 'openai') return {
    url: 'https://api.openai.com/v1/chat/completions',
    headers: { ...json, authorization: 'Bearer ' + key },
    body: { model: 'gpt-6.1-terra', max_completion_tokens: 16000, messages: [{ role: 'user', content: prompt }] },
    read: d => d.choices[0].message.content || ''
  };
  const body = { model: C.model || 'claude-sonnet-5-6', max_tokens: 8000, messages: [{ role: 'user', content: prompt }] };
  if (o.webSearch) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }];
  return {
    url: 'https://api.anthropic.com/v1/messages', body,
    headers: { ...json, 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    read: d => d.content.filter(b => b.type === 'text').map(b => b.text).join(''),
    sources: d => d.content.filter(b => b.type === 'web_search_tool_result' && Array.isArray(b.content)).flatMap(b => b.content).map(x => ({ url: x.url, title: x.title }))
  };
}

async function sample(prompt, o = {}) {
  const { ai, key } = await current();
    if (ai === 'gemini' && o.webSearch) o = { ...o, webSearch: false };
  if (!key) { settings(); throw fail('no_key', 'Choisis ton IA et ajoute ta clé, puis relance.'); }
  const r = request(ai, key, prompt, o);
  for (let attempt = 0; ; attempt++) {
    let res, out;
    try {
      res = await fetch(r.url, { method: 'POST', signal: o.signal, headers: r.headers, body: JSON.stringify(r.body) });
      out = await res.json();
    } catch (e) {
      if (e.name === 'AbortError') throw fail('cancelled');
      throw fail('network', 'Connexion à l’IA impossible. Vérifie ta connexion puis relance.');
    }
    if (res.ok) {
      const seen = new Set();
      const sources = (r.sources ? r.sources(out) : []).filter(x => x.url && /^https:/.test(x.url) && !seen.has(x.url) && seen.add(x.url)).slice(0, 6);
      return { text: r.read(out), sources };
    }
    // Recherche web refusée (offre ou quota) : on continue sans, et aucune source ne sera affichée.
    if (o.webSearch && [400, 403, 404, 429].includes(res.status)) return sample(prompt, { ...o, webSearch: false });
    const busy = res.status === 429 || res.status >= 500;
    if (busy && attempt < 1) { await wait(Math.min(Number(res.headers.get('retry-after')) || 5, 10), o.signal); continue; }
    if (busy) throw fail('rate_limited');
    const detail = (out.error && out.error.message) || res.status;
    if (res.status === 401 || res.status === 403) throw fail('bad_key', 'Clé refusée. Vérifie-la avec le bouton « Mon IA ».');
    throw fail('api', 'Erreur de l’IA : ' + detail);
  }
}
sample.json = async (prompt, o) => {
  const { text } = await sample(prompt, o);
  const start = text.search(/[[{]/);
  const end = text.lastIndexOf(text[start] === '[' ? ']' : '}');
  try { return JSON.parse(text.slice(start, end + 1)); } catch (e) { throw fail('invalid_json'); }
};
sample.limits = async () => ({ webSearch: true });

const api = {
  user: { id: async () => (await session).user.id },
  db: { collection },
  sample
};
window.claude = { use: async name => api[name] || null };
})();
