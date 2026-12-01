# Mise en production — guide pas à pas

> Ce guide prépare la production **sans rien lancer automatiquement**. Chaque étape
> qui crée un compte, coûte de l'argent ou touche la production est faite par vous,
> dans votre navigateur ou votre terminal, après relecture.
> Cochez ensuite la [liste de contrôle](DEPLOYMENT_CHECKLIST.md).

## 0. Principes non négociables

- **Deux projets Supabase séparés** : `carrental-pro-dev` (données de démonstration) et
  `carrental-pro-prod` (vide, données réelles). Jamais de `seed.sql` en production.
- **Aucune clé de développement en production** : Supabase, Turnstile et Resend ont des
  clés différentes. `npm run check:prod-env` le vérifie.
- **Les secrets ne vont jamais dans Git ni dans le code** : uniquement dans le tableau de
  bord de l'hébergeur (variables d'environnement) et dans votre gestionnaire de mots de passe.
- **Les logs n'affichent jamais de secret** (le code ne journalise que des codes d'erreur).
- Les textes légaux sont des **brouillons** tant qu'un juriste ne les a pas validés.

## 1. Créer le projet Supabase de production

1. <https://supabase.com/dashboard> → **New project**
   - Nom : `carrental-pro-prod` · Région : **West EU (Paris)**
   - Mot de passe de base : **Generate** → gestionnaire de mots de passe.
   - Offre : l'offre **Pro** est recommandée en production (sauvegardes quotidiennes,
     pas de mise en pause). Vérifiez le tarif en vigueur sur supabase.com/pricing.
2. **Project Settings → API Keys** : notez l'URL, la clé *publishable* et la clé *secret*
   (dans le gestionnaire de mots de passe, pas dans un fichier du projet).

## 2. Appliquer les migrations (sans données de démo)

Le CLI est lié au projet de dev. Pour la prod, liez-le **temporairement** :

```powershell
npx supabase link --project-ref <REF_PROD>
```
```powershell
npx supabase db push --remote --dry-run
```
Vérifiez la liste (toutes les migrations de `supabase/migrations`, **aucun seed**), puis :
```powershell
npx supabase db push --remote
```
Revenez ensuite au projet de dev :
```powershell
npx supabase link --project-ref xkcxwqffhvjgrvyogxxl
```

Les buckets de stockage (photos, documents clients privés) sont créés par les migrations.

## 3. Réglages d'authentification (tableau de bord du projet prod)

**Authentication → URL Configuration**
- Site URL : `https://<votre-domaine>`
- Redirect URLs : `https://<votre-domaine>/auth/callback`

**Authentication → Providers / Sign In**
- Inscription publique : **désactivée** (seul le propriétaire invite l'équipe).
- Mot de passe : 10 caractères minimum, minuscules + majuscules + chiffres.
- Expiration des liens e-mail (OTP) : 3600 s.
- MFA : **TOTP activé** (inscription + vérification).

**Authentication → Emails → SMTP** (pour les e-mails envoyés par Supabase : mot de passe oublié)
- Hôte `smtp.resend.com`, port `465`, utilisateur `resend`, mot de passe = une clé API Resend
  dédiée. Expéditeur : une adresse de votre domaine vérifié (voir §6).

Ces valeurs correspondent à `supabase/config.jsonc` (utilisé pour le dev). Ne lancez pas
`supabase config push` sur la prod sans avoir remplacé les URL `localhost`.

## 4. Créer le premier propriétaire

Créez un fichier **local et non versionné** `.env.production.local` (déjà ignoré par Git)
avec les variables de production, puis :

```powershell
node scripts/prod/create-owner.mjs .env.production.local vous@votre-domaine.ma "Prénom Nom"
```

Le script refuse de s'exécuter si un propriétaire existe déjà. Il affiche **une seule fois**
un lien personnel (valable 1 h) : ouvrez-le vous-même, choisissez le mot de passe, puis
activez la **vérification en deux étapes** dans « Mon compte ». Invitez ensuite l'équipe
depuis la page **Équipe**.

## 5. Turnstile (anti-robot) — clés de production

Cloudflare → **Turnstile → Add site** : nom du site, domaine `<votre-domaine>`,
mode **Managed**. Copiez la *site key* et la *secret key*.
Les clés de test Cloudflare (`1x0000…AA`) sont **refusées** quand `APP_ENV=production` :
les formulaires deviennent indisponibles plutôt que non protégés.

## 6. Resend — e-mails transactionnels

1. <https://resend.com> → **Domains → Add domain** (`votre-domaine.ma` ou un sous-domaine
   comme `mail.votre-domaine.ma`).
2. Ajoutez chez votre registrar les enregistrements DNS indiqués (SPF, DKIM, éventuellement
   DMARC), puis **Verify**. N'utilisez jamais un domaine non vérifié.
3. **API Keys → Create** avec l'accès *Sending* limité à ce domaine.
4. `EMAIL_FROM` = `Hidaya Prestige Car <reservations@votre-domaine.ma>`.

Sans clé, les e-mails sont enregistrés « non envoyés » dans le journal des e-mails :
rien ne prétend fonctionner.

## 7. Hébergement de l'application

L'application est un projet Next.js 16. L'hébergeur recommandé est **Vercel** :
guide détaillé dans [VERCEL.md](VERCEL.md) (recette puis production). Tout hébergeur
Node.js 24 convient aussi.

Variables d'environnement à saisir dans le tableau de bord de l'hébergeur
(environnement *Production* uniquement) :

| Variable | Valeur |
|---|---|
| `APP_ENV` | `production` |
| `NEXT_PUBLIC_SITE_URL` | `https://<votre-domaine>` |
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet **prod** |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | clé publishable **prod** |
| `SUPABASE_SECRET_KEY` | clé secret **prod** (marquée *Sensitive*) |
| `AUTH_REQUIRE_OWNER_MFA` | `true` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | clés Turnstile de prod |
| `RESEND_API_KEY` / `EMAIL_FROM` | clé Resend + expéditeur du domaine vérifié |
| `NOTIFY_EMAIL` | (facultatif) adresse qui reçoit les nouvelles demandes |

Vérification avant déploiement (avec votre fichier local non versionné) :
```powershell
npm run check:prod-env -- .env.production.local
```
Tous les points doivent être ✓.

## 8. Après le déploiement

Suivez la section « Recette » de la [liste de contrôle](DEPLOYMENT_CHECKLIST.md) :
demande de réservation réelle, e-mails reçus, confirmation, paiement, reçu, suivi.

## 9. Exploitation

- **Sauvegardes** : deux niveaux complémentaires.
  1. *Supabase* (offre **Pro** obligatoire : l'offre gratuite n'en fournit aucune) :
     sauvegarde quotidienne automatique, restaurable depuis Supabase → Database → Backups.
     Vérifiez une fois par mois qu'elles apparaissent.
  2. *Export indépendant* (chaque semaine, et avant toute grosse modification) :
     ```powershell
     npm run db:backup -- --env .env.production.local --with-files
     ```
     Toutes les tables (JSON) + photos et pièces d'identité dans `backups/<date>/`
     (dossier exclu de Git). **Contient des données personnelles** : copiez-le sur un support
     chiffré (ex. clé USB BitLocker), jamais sur un partage public, et supprimez les copies
     de plus de 3 mois. La restauration depuis cet export est manuelle : à faire avec un
     développeur, sur un projet Supabase neuf (migrations du dépôt, puis import des tables
     dans l'ordre du fichier `manifest.json`).
- **Rotation des clés** : en cas de doute (départ d'un collaborateur, fuite), régénérez la
  clé secrète Supabase, la clé Resend et la clé Turnstile, puis mettez à jour l'hébergeur.
- **Journal des e-mails** et **Journal d'activité** : à consulter en cas de réclamation.
