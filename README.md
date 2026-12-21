# Cursus

## 1. Comptes et données (Supabase)
1. Crée un projet sur https://supabase.com.
2. Dans **SQL Editor**, colle le contenu de `supabase.sql` et exécute-le.
3. Dans les réglages API du projet, copie l'URL et la clé publique (`anon` ou `publishable`) dans `config.js`.

## 2. Mise en ligne (GitHub Pages)
1. Crée un dépôt et envoie tous ces fichiers à sa racine.
2. **Settings > Pages > Deploy from a branch**, branche `main`, dossier `/ (root)`.
3. Note l'adresse obtenue (`https://TON-NOM.github.io/TON-DEPOT/`).
4. Dans Supabase, **Authentication > URL Configuration** : mets cette adresse dans **Site URL** et **Redirect URLs**.

L'envoi d'e-mails intégré à Supabase est très limité. Pour ouvrir le site à d'autres personnes, configure un service SMTP dans Supabase.

## 3. Génération par IA
Chaque utilisateur crée une clé sur https://console.anthropic.com, ajoute du crédit, puis la colle via le bouton **Clé IA**.
La clé reste dans son navigateur. L'API est facturée à part de l'abonnement Claude.

## À tester
Crée deux comptes et vérifie que chacun ne voit que ses cours.
