# Déploiement sur Vercel

Le projet est prêt pour Vercel : `vercel.json` (région Paris `cdg1`, en-têtes de l'espace
de gestion), Node 24 (`package.json → engines`), adresse du site déduite automatiquement
sur les déploiements Vercel, `robots.txt` qui bloque l'indexation hors production.

Deux étapes, dans cet ordre :

| Étape | Base de données | Clés | Pour quoi faire |
|---|---|---|---|
| **A. Recette** | projet Supabase **dev** (données de démo) | Turnstile de test, sans Resend | voir le site en ligne, le montrer, le tester sur téléphone |
| **B. Production** | projet Supabase **prod** (vide) | toutes les clés réelles | ouverture au public, après la [liste de contrôle](DEPLOYMENT_CHECKLIST.md) |

Rien n'est déployé automatiquement par moi : vous créez le projet Vercel et saisissez les
variables vous-même (les secrets ne passent jamais par Git ni par une conversation).

---

## A. Déploiement de recette

### 1. Importer le dépôt (navigateur, ~5 min)
1. <https://vercel.com/signup> → **Continue with GitHub** (compte gratuit *Hobby* suffisant pour la recette).
2. <https://vercel.com/new> → **Import Git Repository** → autorisez l'application Vercel
   **uniquement** sur le dépôt `carrental-pro`.
3. Écran de configuration :
   - Framework : **Next.js** (détecté) · Root Directory : `./`
   - Build / Install : laisser les valeurs (définies dans `vercel.json`).
   - **Environment Variables** : ajoutez celles du tableau ci-dessous **avant** de cliquer sur *Deploy*.

### 2. Variables d'environnement de recette

Valeurs = celles de votre `.env.local` (projet de dev). Cochez les environnements
**Production** et **Preview**.

| Variable | Valeur | Sensible |
|---|---|---|
| `APP_ENV` | `development` (autorise les clés de test Turnstile) | non |
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet dev | non |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | clé publishable dev | non |
| `SUPABASE_SECRET_KEY` | clé secrète dev | **oui** (*Sensitive*) |
| `AUTH_REQUIRE_OWNER_MFA` | `true` | non |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | `1x00000000000000000000AA` | non |
| `TURNSTILE_SECRET_KEY` | `1x0000000000000000000000000000000AA` | non |

Ne définissez **pas** `NEXT_PUBLIC_SITE_URL` en recette : l'adresse `…vercel.app` est
déduite automatiquement (variables système Vercel, activées par défaut).
Sans `RESEND_API_KEY`, les e-mails sont enregistrés « non envoyés » dans le journal.

### 3. Autoriser l'adresse Vercel dans Supabase (projet dev)
Supabase → **Authentication → URL Configuration → Redirect URLs**, ajoutez :
- `https://carrental-pro.vercel.app/auth/callback` (adresse affichée par Vercel après le premier déploiement ; adaptez si elle diffère)
- `https://*-<votre-compte>.vercel.app/**` (déploiements de prévisualisation)

Sans cela, les liens d'invitation et de mot de passe oublié renverraient vers localhost.

### 4. Déployer et vérifier
Cliquez **Deploy** (~2–3 min). Ensuite, sur l'adresse `…vercel.app` :
- le site s'affiche en fr / ar / en, sur téléphone ;
- `…/robots.txt` contient `Disallow: /` (pas d'indexation de la démo) ;
- demande de réservation, suivi, connexion de l'équipe (le widget anti-robot de test s'affiche) ;
- page **E-mails** : les envois apparaissent « non envoyés » (normal sans Resend).

Chaque `git push` sur `main` redéploie automatiquement ; chaque autre branche crée un
déploiement de prévisualisation, protégé par défaut par *Vercel Authentication*.

> Le site de recette est public à son adresse `vercel.app` (données de démonstration
> uniquement). Pour le restreindre : **Settings → Deployment Protection**.

---

## B. Passage en production

À faire uniquement quand la [liste de contrôle](DEPLOYMENT_CHECKLIST.md) est verte.

1. Créez le projet Supabase **prod** et le premier propriétaire ([PRODUCTION.md](PRODUCTION.md) §1–4).
2. Vercel → **Settings → Domains** : ajoutez votre domaine et suivez les instructions DNS.
3. Vercel → **Settings → Environment Variables**, environnement **Production** uniquement,
   remplacez toutes les valeurs :

| Variable | Valeur production |
|---|---|
| `APP_ENV` | `production` |
| `NEXT_PUBLIC_SITE_URL` | `https://<votre-domaine>` |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | projet **prod** |
| `SUPABASE_SECRET_KEY` | clé secrète **prod** (*Sensitive*) |
| `AUTH_REQUIRE_OWNER_MFA` | `true` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | clés Turnstile **réelles** (site déclaré pour votre domaine) |
| `RESEND_API_KEY` / `EMAIL_FROM` | clé Resend + expéditeur du domaine vérifié (*Sensitive*) |
| `NOTIFY_EMAIL` | (facultatif) adresse qui reçoit les nouvelles demandes |

   Laissez l'environnement **Preview** sur le projet **dev** (jamais de données réelles en prévisualisation).

4. Vérifiez sans afficher les valeurs (nécessite le CLI Vercel, connecté à votre compte) :
   ```powershell
   npx vercel env pull .env.vercel.production --environment=production
   ```
   ```powershell
   npm run check:prod-env -- .env.vercel.production
   ```
   Tous les points doivent être ✓. Supprimez ensuite le fichier téléchargé :
   ```powershell
   Remove-Item .env.vercel.production
   ```
5. Supabase **prod** → URL Configuration : Site URL `https://<votre-domaine>`, Redirect URL
   `https://<votre-domaine>/auth/callback`.
6. Vercel → **Deployments** → dernier déploiement → **Redeploy** (les variables `NEXT_PUBLIC_*`
   sont intégrées au moment du build).
7. Recette finale : section 5 de la [liste de contrôle](DEPLOYMENT_CHECKLIST.md).

## En cas de problème
- **Build échoue** : Vercel → Deployments → *Build Logs*. Le même build doit réussir en local (`npm run build`).
- **« Configuration manquante »** à l'écran : une variable obligatoire manque ou contient une faute de frappe.
- **Formulaires « momentanément indisponibles »** en production : clés Turnstile de test ou absentes (comportement voulu).
- **Retour arrière** : Vercel → Deployments → un déploiement précédent → **Promote to Production** (instantané).
