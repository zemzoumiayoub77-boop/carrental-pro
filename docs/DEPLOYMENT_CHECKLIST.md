# Liste de contrôle — mise en ligne de Hidaya Prestige Car

À cocher avant d'ouvrir le site au public. Rien ici n'est fait automatiquement :
**la mise en production se fait seulement sur votre décision.** Guide détaillé : [PRODUCTION.md](PRODUCTION.md).

Légende : 🔴 bloquant · 🟠 fortement recommandé · 🟢 conseillé.

## 1. Juridique et administratif
- [ ] 🔴 CGL, CGU, politique de confidentialité et cookies **relues et validées par un juriste** (droit marocain).
- [ ] 🔴 Mentions complétées dans les textes : forme juridique, RC, ICE, IF, responsable de publication, conditions d'annulation, durées de conservation.
- [ ] 🔴 Déclaration / autorisation **CNDP** (loi 09-08) déposée ; numéro ajouté à la politique de confidentialité ; transferts hors Maroc (Supabase, hébergeur, Resend, Cloudflare) déclarés si nécessaire.
- [ ] 🔴 Après validation : passer `status: "approved"` dans `src/features/legal/documents.ts`, monter les versions dans `versions.ts` (le bandeau « brouillon » disparaît).
- [ ] 🟠 Contrat de location papier aligné sur les CGL (caution, franchise, carburant, kilométrage, retard).

## 2. Informations de l'entreprise (à confirmer par le gérant)
Valeurs actuellement **de démonstration** : à remplacer ou confirmer une par une.
- [ ] 🔴 **Horaires d'ouverture** saisis dans Paramètres. Sans saisie, le site affiche des horaires par défaut
      (« Lun – Sam 08h30 – 20h00, Dimanche 10h00 – 18h00 ») qui n'ont **pas** été confirmés. Le message de
      confirmation de demande annonce aussi une réponse « en moins d'une heure (08h30 – 20h00) » : à aligner.
- [ ] 🔴 **Lieux de prise en charge et frais** (page Lieux). Proposition actuelle, cohérente avec l'agence d'El Hajeb :
      Agence El Hajeb (gratuit), Livraison Meknès (150 MAD), Gare de Meknès (150 MAD), Aéroport Fès-Saïss (250 MAD),
      Livraison Ifrane (200 MAD). **Les frais sont des exemples.**
- [ ] 🔴 Adresse, téléphone, WhatsApp, e-mail : vérifiés dans Paramètres (aujourd'hui : 166 av. Hassan II, El Hajeb).
- [ ] 🔴 Liens Instagram / Facebook / TikTok saisis (sinon les icônes restent masquées).
- [ ] 🟠 Lien Google Maps de l'agence vérifié (page Contact → « Ouvrir dans Google Maps »).
- [ ] 🟠 Règles de location confirmées dans Paramètres : préavis minimum (3 h), durée min./max. (1 à 90 jours),
      délai de nettoyage entre deux locations (2 h), caution par défaut (5 000 MAD).
- [ ] 🟠 Remises longue durée confirmées (aujourd'hui −10 % dès 7 j, −15 % dès 15 j, −25 % dès 30 j) et saisons tarifaires.
- [ ] 🟠 Options et prix confirmés (assurance tous risques 120 MAD/j, siège enfant 40 MAD/j, etc.).
- [ ] 🟠 FAQ relue (âges minimum 21 / 23–25 ans, assurance de base incluse, sortie du territoire interdite).

## 3. Contenu
- [ ] 🔴 Vraie flotte : véhicules, immatriculations, prix, cautions, âge minimum ; **aucun véhicule de démonstration**.
- [ ] 🔴 **Photos** : au moins 3 par véhicule (avant ¾, arrière, intérieur) ; la première est la couverture.
- [ ] 🟠 Photo d'accueil `public/brand/hero.jpg` (paysage, ≥ 2000 px de large, < 500 Ko).
- [ ] 🟠 Descriptions des véhicules relues dans les 3 langues (en particulier l'arabe, par un locuteur natif).
- [ ] 🟢 Textes « À propos » personnalisés (histoire de l'agence, photo de l'équipe).

## 4. Comptes, clés et sécurité (production uniquement)
- [ ] 🔴 Projet Supabase **prod** séparé créé (région Paris), **offre Pro** (sauvegardes quotidiennes), migrations appliquées, **aucun seed**.
- [ ] 🔴 Réglages Auth : Site URL, Redirect URL, inscription désactivée, MFA TOTP, SMTP Resend.
- [ ] 🔴 Domaine vérifié dans **Resend** (SPF, DKIM ; DMARC conseillé), clé API dédiée, `EMAIL_FROM` sur ce domaine.
- [ ] 🔴 Site **Turnstile** de prod créé pour le domaine (clés réelles).
- [ ] 🔴 Variables saisies chez l'hébergeur (jamais dans Git), `APP_ENV=production` — voir [VERCEL.md](VERCEL.md).
- [ ] 🔴 `npm run check:prod-env -- .env.production.local` : tout est ✓.
- [ ] 🔴 Premier propriétaire créé avec `scripts/prod/create-owner.mjs`, **double authentification activée**.
- [ ] 🔴 Aucun compte de démonstration (`*@carrental.test`) ni mot de passe de démonstration en production.
- [ ] 🟠 Gérants : double authentification activée aussi (recommandé : ils voient les finances et les pièces d'identité).
- [ ] 🟠 Équipe invitée depuis la page Équipe : rôles Propriétaire ou Gérant uniquement (le rôle Agent est supprimé).
- [ ] 🟠 Avis clients : un premier avis réel reçu via le lien d'une location terminée, puis publié depuis « Avis clients » (la section d'accueil reste masquée tant qu'aucun avis n'est publié).
- [ ] 🟢 Content-Security-Policy complète avec nonce (`script-src`) : aujourd'hui seuls frame-ancestors, object-src,
      base-uri et form-action sont restreints (les autres en-têtes de sécurité sont en place).

## 5. Qualité (avant chaque mise en ligne)
- [ ] 🔴 `npm run check` (types, lint, tests unitaires, vérification base) : tout passe.
- [ ] 🔴 `npm run build` : réussi.
- [ ] 🔴 Tests sur le projet Supabase visé : `npm run db:test:remote` et `npm run db:smoke`.
- [ ] 🟠 `npm audit --omit=dev` : aucune vulnérabilité.
- [ ] 🟢 Lighthouse (mobile) ≥ 90 en performance et accessibilité sur l'accueil et une fiche véhicule.

## 6. Recette sur le site en ligne
- [ ] 🔴 Le widget anti-robot s'affiche sur : demande de réservation, suivi, connexion, mot de passe oublié.
- [ ] 🔴 Demande de réservation réelle (avec votre e-mail) → accusé de réception reçu ; alerte reçue par l'agence.
- [ ] 🔴 Dates déjà réservées → le site affiche « Ce véhicule n'est pas disponible à ces dates ».
- [ ] 🔴 Confirmation depuis l'espace de gestion → e-mail de confirmation reçu ; statut visible dans « Suivre ma réservation ».
- [ ] 🔴 Deux demandes sur les mêmes dates : la seconde ne peut pas être confirmée.
- [ ] 🔴 Modification de dates : refusée sur des dates prises, acceptée sur des dates libres (total recalculé).
- [ ] 🔴 Refus d'une demande test avec motif → e-mail de refus reçu.
- [ ] 🔴 Annulation → véhicule de nouveau disponible sur le site ; e-mail d'annulation reçu.
- [ ] 🔴 Paiement enregistré → reçu imprimable correct ; statut « Payé » / « Partiellement payé ».
- [ ] 🔴 Caution reçue puis rendue → visible dans Rapports → « Cautions détenues ».
- [ ] 🔴 Dépense enregistrée → visible dans le rapport financier ; export Excel et PDF ouverts et lisibles.
- [ ] 🔴 Journal des e-mails : aucun « Échec » inexpliqué.
- [ ] 🔴 Site testé en français, arabe et anglais, sur téléphone, tablette et ordinateur (Chrome, Safari iPhone, Samsung Internet).
- [ ] 🔴 Pages légales accessibles depuis le pied de page.
- [ ] 🔴 Mot de passe oublié : e-mail reçu (SMTP Resend dans Supabase).
- [ ] 🟠 `robots.txt` autorise l'indexation en production (il bloque tout sur la démo, c'est voulu) ; `sitemap.xml` accessible.

## 7. Domaine et visibilité
- [ ] 🔴 Nom de domaine relié à l'hébergeur, HTTPS actif, `NEXT_PUBLIC_SITE_URL` = domaine final.
- [ ] 🟠 Fiche **Google Business Profile** créée/mise à jour avec le lien du site.
- [ ] 🟠 Google Search Console : domaine vérifié, sitemap soumis.
- [ ] 🟢 Partage d'une fiche véhicule testé sur WhatsApp et Facebook (aperçu avec titre et image).

## 8. Après l'ouverture (exploitation)
- [ ] 🔴 Sauvegardes Supabase (offre Pro) visibles dans Database → Backups.
- [ ] 🔴 Export indépendant hebdomadaire : `npm run db:backup -- --env .env.production.local --with-files`,
      stocké **chiffré** (contient des données personnelles), copies de plus de 3 mois supprimées.
- [ ] 🔴 Clés stockées dans un gestionnaire de mots de passe ; personne n'a de clé en clair dans un fichier partagé.
- [ ] 🟠 Procédure de rotation des clés connue (voir PRODUCTION.md §9).
- [ ] 🟠 Chaque mois : rapport financier exporté (Excel) et archivé ; cautions détenues vérifiées.
- [ ] 🟢 Former l'équipe : réservation, paiement, caution, dépense, rapport (30 min par rôle).
