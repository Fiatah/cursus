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
    p.querySelector('#google').onclick = async () => {
      const r = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back } });
      if (r.error) msg('Connexion Google impossible : ' + r.error.message);
    };
    if (choice === 'google') setTimeout(() => p.querySelector('#google').click());
    p.querySelector('#in').onclick = async () => {
      const r = await sb.auth.signInWithPassword(creds());
      if (r.error) msg('Connexion impossible : ' + r.error.message); else done(r.data.user);
    };
    p.querySelector('#up').onclick = async () => {
      const r = await sb.auth.signUp({ ...creds(), options: { emailRedirectTo: back } });
      if (r.error) msg('Création impossible : ' + r.error.message);
      else if (r.data.session) done(r.data.user);
      else msg('Vérifie ta boîte mail pour confirmer ton compte.');
    };
    p.querySelector('#lost').onclick = async () => {
      const r = await sb.auth.resetPasswordForEmail(creds().email, { redirectTo: back });
      msg(r.error ? r.error.message : 'Si ce compte existe, un e-mail vient de partir.');
    };
  });
  const el = document.getElementById('auth'); if (el) el.remove();
  if (recovery || location.hash.includes('access_token')) history.replaceState(null, '', location.pathname);
  addButtons(sb, user);
  return { sb, user };
}
const session = login();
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
  const head = document.querySelector('header.top');
  const add = (label, fn) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; b.onclick = fn; head.appendChild(b); };
  add('Mon IA', settings);
  add('Se déconnecter', async () => { await sb.auth.signOut(); location.hash = ''; location.reload(); });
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
    url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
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
    if (busy && attempt < 3) { await wait(Math.min(Number(res.headers.get('retry-after')) || 15 * (attempt + 1), 90), o.signal); continue; }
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
