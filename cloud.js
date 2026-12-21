/* Comptes (Supabase) + génération (API Claude avec la clé de chaque utilisateur). */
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
  if (!user) user = await new Promise(done => {
    const p = panel('<h1>Cursus</h1><p>Connecte-toi pour retrouver tes cours.</p><input type="email" id="em" placeholder="Adresse e-mail" autocomplete="email"><input type="password" id="pw" placeholder="Mot de passe (6 caractères minimum)" autocomplete="current-password"><button id="in">Se connecter</button><button id="up">Créer un compte</button><button id="lost">Mot de passe oublié</button><p id="msg" role="alert"></p>');
    const msg = t => p.querySelector('#msg').textContent = t;
    const creds = () => ({ email: p.querySelector('#em').value.trim(), password: p.querySelector('#pw').value });
    const back = location.origin + location.pathname;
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
  if (recovery) history.replaceState(null, '', location.pathname);
  addButtons(sb, user);
  return { sb, user };
}
const session = login();
const keyName = async () => 'cursus-key-' + (await session).user.id;
const getKey = async () => { try { return localStorage.getItem(await keyName()) || ''; } catch (e) { return ''; } };

function addButtons(sb, user) {
  const head = document.querySelector('header.top');
  const add = (label, fn) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; b.onclick = fn; head.appendChild(b); };
  add('Clé IA', async () => {
    const p = panel('<h2>Ta clé API Claude</h2><p>Elle reste dans ce navigateur, pour ton compte. Chaque génération est facturée sur ton compte API.</p><input type="password" id="k" placeholder="sk-ant-…" autocomplete="off"><button id="ok">Enregistrer</button><button id="rm">Supprimer la clé</button><button id="no">Fermer</button>');
    const name = 'cursus-key-' + user.id;
    p.querySelector('#ok').onclick = () => { const v = p.querySelector('#k').value.trim(); if (v) localStorage.setItem(name, v); p.remove(); };
    p.querySelector('#rm').onclick = () => { localStorage.removeItem(name); p.remove(); };
    p.querySelector('#no').onclick = () => p.remove();
  });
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

async function sample(prompt, o = {}) {
  const key = await getKey();
  if (!key) throw fail('no_key', 'Ajoute ta clé API avec le bouton « Clé IA », puis relance.');
  const body = { model: C.model, max_tokens: 8000, messages: [{ role: 'user', content: prompt }] };
  if (o.webSearch) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }];
  for (let attempt = 0; ; attempt++) {
    let res, out;
    try {
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal: o.signal, body: JSON.stringify(body),
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }
      });
      out = await res.json();
    } catch (e) {
      if (e.name === 'AbortError') throw fail('cancelled');
      throw fail('network', 'Connexion à Claude impossible. Vérifie ta connexion puis relance.');
    }
    if (res.ok) return { text: out.content.filter(b => b.type === 'text').map(b => b.text).join('') };
    const busy = res.status === 429 || res.status >= 500;
    if (busy && attempt < 3) { await wait(Math.min(Number(res.headers.get('retry-after')) || 15 * (attempt + 1), 90), o.signal); continue; }
    if (busy) throw fail('rate_limited');
    if (res.status === 401) throw fail('bad_key', 'Clé API refusée. Corrige-la avec le bouton « Clé IA ».');
    throw fail('api', 'Erreur de l’API : ' + ((out.error && out.error.message) || res.status));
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
