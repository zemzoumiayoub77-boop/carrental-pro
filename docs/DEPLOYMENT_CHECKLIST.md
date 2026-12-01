# Liste de contrôle — mise en ligne de Hidaya Prestige Car

À cocher avant d'ouvrir le site au public. Rien ici n'est fait automatiquement :
**la mise en production se fait seulement sur votre décision.** Guide détaillé : [PRODUCTION.md](PRODUCTION.md).

## 1. Juridique et administratif (bloquant)
- [ ] CGL, CGU, politique de confidentialité et cookies **relues et validées par un juriste** (droit marocain).
- [ ] Mentions complétées dans les textes : forme juridique, RC, ICE, IF, responsable de publication, conditions d'annulation, durées de conservation.
- [ ] Déclaration / autorisation **CNDP** (loi 09-08) déposée ; numéro ajouté à la politique de confidentialité ; transferts hors Maroc (Supabase, hébergeur, Resend, Cloudflare) déclarés si nécessaire.
- [ ] Après validation : passer `status: "approved"` dans `src/features/legal/documents.ts`, monter les versions dans `versions.ts` (le bandeau « brouillon » disparaît).
- [ ] Contrat de location papier aligné sur les CGL.

## 2. Contenu
- [ ] Coordonnées, horaires et réseaux sociaux réels saisis dans **Paramètres**.
- [ ] Vrais lieux de prise en charge (les lieux de démonstration sont à Casablanca).
- [ ] Vraie flotte : véhicules, photos, prix, cautions ; aucun véhicule de démonstration.
- [ ] Photo d'accueil `public/brand/hero.jpg`.

## 3. Comptes et clés (production uniquement)
- [ ] Projet Supabase **prod** séparé créé (région Paris), migrations appliquées, **aucun seed**.
- [ ] Réglages Auth : Site URL, Redirect URL, inscription désactivée, MFA TOTP, SMTP Resend.
- [ ] Domaine vérifié dans **Resend**, clé API dédiée, `EMAIL_FROM` sur ce domaine.
- [ ] Site **Turnstile** de prod créé pour le domaine (clés réelles).
- [ ] Variables saisies chez l'hébergeur (jamais dans Git), `APP_ENV=production` — voir [VERCEL.md](VERCEL.md).
- [ ] `npm run check:prod-env -- .env.production.local` : tout est ✓.
- [ ] Premier propriétaire créé avec `scripts/prod/create-owner.mjs`, **double authentification activée**.
- [ ] Équipe invitée depuis la page Équipe, rôles vérifiés.

## 4. Qualité (avant chaque mise en ligne)
- [ ] `npm run check` (types, lint, tests unitaires, vérification base) : tout passe.
- [ ] `npm run build` : réussi.
- [ ] Tests pgTAP sur le projet de dev : `npm run db:test:remote`.

## 5. Recette sur le site en ligne
- [ ] Le widget anti-robot s'affiche sur : demande de réservation, suivi, connexion, mot de passe oublié.
- [ ] Demande de réservation réelle (avec votre e-mail) → accusé de réception reçu ; alerte reçue par l'agence.
- [ ] Confirmation depuis l'espace de gestion → e-mail de confirmation reçu ; statut visible dans « Suivre ma réservation ».
- [ ] Refus d'une demande test avec motif → e-mail de refus reçu.
- [ ] Paiement enregistré → reçu imprimable correct ; statut « Payé » / « Partiellement payé ».
- [ ] Journal des e-mails : aucun « Échec » inexpliqué.
- [ ] Site testé en français, arabe et anglais, sur téléphone et ordinateur.
- [ ] Pages légales accessibles depuis le pied de page.
- [ ] Mot de passe oublié : e-mail reçu (SMTP Resend dans Supabase).

## 6. Sécurité à renforcer (recommandé)
- [ ] Content-Security-Policy complète avec nonce (`script-src`) : aujourd'hui seuls frame-ancestors, object-src, base-uri et form-action sont restreints.

## 7. Après l'ouverture
- [ ] Sauvegardes Supabase actives.
- [ ] Clés stockées dans un gestionnaire de mots de passe ; personne n'a de clé en clair dans un fichier partagé.
- [ ] Procédure de rotation des clés connue (voir PRODUCTION.md §9).
