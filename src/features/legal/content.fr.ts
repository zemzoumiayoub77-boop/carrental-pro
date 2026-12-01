import type { LegalContent } from "./documents";

/** BROUILLONS — à faire valider par un juriste (droit marocain) avant mise en ligne. */
export const fr: LegalContent = {
  rental: {
    title: "Conditions générales de location (CGL)",
    metaDescription: "Conditions générales de location de véhicules sans chauffeur de {company}.",
    intro:
      "Les présentes conditions générales de location s'appliquent à toute location de véhicule sans chauffeur conclue avec {company}, {address}. Elles complètent le contrat de location signé lors de la remise du véhicule ; en cas de contradiction, le contrat signé prévaut.",
    sections: [
      {
        title: "1. Réservation",
        paragraphs: [
          "Une demande envoyée sur le site, par téléphone ou par WhatsApp n'est qu'une demande : elle n'engage {company} qu'après confirmation explicite par notre équipe (e-mail, WhatsApp ou téléphone).",
          "Le prix affiché lors de la demande est calculé à partir des tarifs en vigueur, de la durée, des options choisies et des éventuels frais de livraison. Le prix confirmé est celui figurant dans la confirmation.",
          "Le client peut suivre l'état de sa demande sur la page « Suivre ma réservation » avec sa référence et son numéro de téléphone.",
        ],
      },
      {
        title: "2. Conducteur et documents",
        paragraphs: [
          "Le conducteur principal et tout conducteur additionnel doivent présenter à la remise du véhicule une pièce d'identité en cours de validité (carte nationale ou passeport) et un permis de conduire valide, adapté au véhicule.",
          "L'âge minimum et l'ancienneté de permis requis sont indiqués pour chaque véhicule. Tout conducteur non déclaré au contrat est interdit et peut entraîner la perte des garanties d'assurance.",
        ],
      },
      {
        title: "3. Prix, paiement et caution",
        paragraphs: [
          "Sauf mention contraire, le prix comprend la location pour la durée convenue et l'assurance de base indiquée au contrat. Les options (siège enfant, conducteur additionnel, etc.) et frais de livraison sont facturés en plus lorsqu'ils sont choisis.",
          "Le paiement s'effectue à l'agence lors de la remise du véhicule, en espèces, par carte sur le terminal de paiement de l'agence ou par virement. Aucun paiement en ligne n'est proposé sur le site.",
          "Une caution (dépôt de garantie) dont le montant est indiqué avant la réservation est demandée à la remise du véhicule. Elle est restituée au retour, déduction faite des sommes éventuellement dues (carburant manquant, dommages non couverts, amendes, frais de retard). Un reçu est remis pour chaque paiement.",
        ],
      },
      {
        title: "4. Remise et restitution du véhicule",
        paragraphs: [
          "Un état des lieux contradictoire est réalisé au départ et au retour. Le client est invité à signaler immédiatement tout dommage non mentionné.",
          "Le véhicule est restitué à la date, à l'heure et au lieu prévus, propre et avec le même niveau de carburant qu'au départ. Au-delà de la tolérance de retard indiquée par l'agence, une journée supplémentaire peut être facturée.",
        ],
      },
      {
        title: "5. Utilisation du véhicule",
        paragraphs: [
          "Le véhicule doit être utilisé avec prudence, conformément au Code de la route, et uniquement sur le territoire marocain sauf accord écrit préalable.",
          "Sont notamment interdits : la sous-location, le transport rémunéré de personnes ou de marchandises, les compétitions, la conduite sous l'emprise d'alcool ou de stupéfiants et le transport de matières dangereuses.",
        ],
      },
      {
        title: "6. Assurance, accident et vol",
        paragraphs: [
          "Le véhicule est couvert par l'assurance décrite dans le contrat de location. Les franchises et exclusions applicables y sont précisées.",
          "En cas d'accident, de panne ou de vol, le client prévient {company} sans délai ({phone}) et, si nécessaire, les autorités ; un constat amiable ou un procès-verbal doit être établi.",
        ],
      },
      {
        title: "7. Amendes et infractions",
        paragraphs: [
          "Le client est responsable des infractions commises pendant la location (excès de vitesse, stationnement, péages). Les amendes reçues par {company} peuvent lui être refacturées, majorées des frais de traitement indiqués au contrat.",
        ],
      },
      {
        title: "8. Modification et annulation",
        paragraphs: [
          "Toute modification de dates est soumise à disponibilité et peut modifier le prix. Le client peut demander une modification ou une annulation par WhatsApp ou par téléphone.",
          "Les conditions d'annulation et l'éventuelle retenue (aucun acompte n'étant demandé en ligne) sont précisées lors de la confirmation. [À COMPLÉTER PAR LE PROPRIÉTAIRE ET LE JURISTE]",
        ],
      },
      {
        title: "9. Données personnelles",
        paragraphs: [
          "Les données nécessaires à la réservation et au contrat sont traitées conformément à notre politique de confidentialité.",
        ],
      },
      {
        title: "10. Réclamations et droit applicable",
        paragraphs: [
          "Toute réclamation peut être adressée à {email} ou à l'adresse de l'agence. Nous recherchons d'abord une solution amiable.",
          "Les présentes conditions sont soumises au droit marocain. [Juridiction compétente et références légales (notamment loi n° 31-08 sur la protection du consommateur) À VALIDER PAR LE JURISTE]",
        ],
      },
    ],
  },
  terms: {
    title: "Conditions générales d'utilisation du site (CGU)",
    metaDescription: "Conditions d'utilisation du site internet de {company}.",
    intro: "Les présentes conditions encadrent l'utilisation du site internet de {company}. En utilisant le site, vous les acceptez.",
    sections: [
      {
        title: "1. Éditeur du site",
        paragraphs: [
          "Le site est édité par {company}, {address}. Contact : {email}, téléphone {phone}.",
          "[Forme juridique, RC, ICE, IF et nom du responsable de la publication À COMPLÉTER PAR LE PROPRIÉTAIRE]",
        ],
      },
      {
        title: "2. Objet du site",
        paragraphs: [
          "Le site présente la flotte de véhicules, les tarifs indicatifs et permet d'envoyer une demande de réservation, puis d'en suivre l'état. Il ne permet aucun paiement en ligne.",
        ],
      },
      {
        title: "3. Disponibilités et prix",
        paragraphs: [
          "Les disponibilités et prix affichés sont calculés en temps réel mais restent indicatifs jusqu'à la confirmation par notre équipe. Les photos sont non contractuelles.",
        ],
      },
      {
        title: "4. Bon usage",
        paragraphs: [
          "Vous vous engagez à fournir des informations exactes et à ne pas utiliser le site de manière abusive (envois automatisés, fausses demandes, tentatives d'intrusion). Une vérification anti-robot (Cloudflare Turnstile) protège les formulaires ; les demandes abusives peuvent être refusées.",
        ],
      },
      {
        title: "5. Propriété intellectuelle",
        paragraphs: [
          "Le nom, le logo, les textes et les photos du site appartiennent à {company} ou à leurs auteurs. Toute reproduction sans autorisation est interdite.",
        ],
      },
      {
        title: "6. Responsabilité",
        paragraphs: [
          "Nous faisons notre possible pour que le site soit disponible et exact, sans pouvoir le garantir en permanence. Les liens vers des services tiers (WhatsApp, cartes, réseaux sociaux) relèvent de la responsabilité de ces services.",
        ],
      },
      {
        title: "7. Données personnelles et cookies",
        paragraphs: ["Voir notre politique de confidentialité et notre politique relative aux cookies."],
      },
      {
        title: "8. Modification et droit applicable",
        paragraphs: [
          "Ces conditions peuvent évoluer ; la version et la date en vigueur sont indiquées sur cette page. Elles sont soumises au droit marocain. [À VALIDER PAR LE JURISTE]",
        ],
      },
    ],
  },
  privacy: {
    title: "Politique de confidentialité",
    metaDescription: "Comment {company} collecte, utilise et protège vos données personnelles.",
    intro:
      "Cette politique explique quelles données personnelles {company} traite lorsque vous utilisez le site ou louez un véhicule, pourquoi, combien de temps et quels sont vos droits.",
    sections: [
      {
        title: "1. Responsable du traitement",
        paragraphs: [
          "{company}, {address}. Contact pour toute question relative à vos données : {email}.",
          "[Numéro de déclaration ou d'autorisation auprès de la CNDP (loi n° 09-08) À OBTENIR ET À COMPLÉTER]",
        ],
      },
      {
        title: "2. Données collectées",
        paragraphs: [
          "Lors d'une demande de réservation : nom, téléphone, e-mail (facultatif), date de naissance, date d'obtention du permis (facultatif), nationalité (facultatif), numéro de vol (facultatif), dates, lieux, véhicule et options choisis, message éventuel.",
          "Lors de la remise du véhicule : informations de la pièce d'identité et du permis nécessaires au contrat, paiements et caution (montant, mode, date). Aucun numéro de carte bancaire ni code de sécurité n'est enregistré : les paiements par carte se font sur le terminal de l'agence.",
          "Données techniques : adresse IP (protection contre les abus et limitation du nombre de demandes) et cookies strictement nécessaires (voir la politique cookies).",
        ],
      },
      {
        title: "3. Finalités",
        paragraphs: [
          "Traiter votre demande et vous répondre, établir et exécuter le contrat de location, gérer les paiements et la caution, respecter nos obligations légales et comptables, protéger le site contre les abus, vous envoyer des e-mails liés à votre réservation (accusé de réception, confirmation, refus, annulation).",
          "Nous n'envoyons pas de publicité et ne vendons pas vos données.",
        ],
      },
      {
        title: "4. Destinataires et prestataires",
        paragraphs: [
          "Vos données sont accessibles uniquement à l'équipe de {company} habilitée (accès individuel, journal des actions).",
          "Prestataires techniques : Supabase (base de données et authentification), l'hébergeur du site, Cloudflare (vérification anti-robot Turnstile) et Resend (envoi des e-mails). Lorsque vous nous contactez par WhatsApp, vos échanges sont soumis aux conditions de WhatsApp.",
          "[Localisation des serveurs et éventuels transferts de données hors du Maroc À DÉCRIRE ET À FAIRE AUTORISER PAR LA CNDP SI NÉCESSAIRE]",
        ],
      },
      {
        title: "5. Durées de conservation",
        paragraphs: [
          "Demandes non abouties : [durée À DÉFINIR, par ex. 12 mois]. Contrats, paiements et pièces comptables : durée imposée par les obligations légales [À PRÉCISER]. Journaux techniques de sécurité : [durée À DÉFINIR].",
        ],
      },
      {
        title: "6. Sécurité",
        paragraphs: [
          "Les données sont protégées par des accès nominatifs, une authentification à deux facteurs pour le propriétaire, un chiffrement des échanges (HTTPS) et des règles d'accès strictes dans la base de données. Les documents d'identité éventuellement numérisés sont stockés dans un espace privé.",
        ],
      },
      {
        title: "7. Vos droits",
        paragraphs: [
          "Conformément à la loi n° 09-08, vous disposez d'un droit d'accès, de rectification et d'opposition pour motifs légitimes. Pour les exercer, écrivez à {email} en précisant votre nom et votre numéro de téléphone. Vous pouvez également saisir la CNDP (www.cndp.ma).",
        ],
      },
      {
        title: "8. Modifications",
        paragraphs: ["La version et la date de cette politique figurent sur cette page. Chaque demande de réservation enregistre la version acceptée."],
      },
    ],
  },
  cookies: {
    title: "Politique relative aux cookies",
    metaDescription: "Les cookies utilisés par le site de {company}.",
    intro:
      "Le site n'utilise ni cookie publicitaire ni outil de mesure d'audience. Il n'utilise que des cookies strictement nécessaires à son fonctionnement ; c'est pourquoi aucun bandeau de consentement n'est affiché. Si des outils de mesure étaient ajoutés plus tard, votre consentement serait demandé au préalable.",
    sections: [
      {
        title: "1. Cookies utilisés",
        paragraphs: [
          "NEXT_LOCALE — mémorise la langue choisie (français, arabe ou anglais). Durée : 1 an.",
          "crp_request — permet d'afficher le récapitulatif de votre demande juste après l'envoi, uniquement sur votre navigateur. Durée : 24 heures.",
          "sb-…-auth-token — session sécurisée de l'espace de gestion, uniquement pour les membres de l'équipe connectés. Durée : le temps de la session.",
        ],
      },
      {
        title: "2. Vérification anti-robot",
        paragraphs: [
          "Les formulaires (demande de réservation, suivi, connexion de l'équipe) utilisent Cloudflare Turnstile pour bloquer les robots. Ce service traite des données techniques de votre navigateur pour effectuer la vérification ; voir la politique de confidentialité de Cloudflare.",
        ],
      },
      {
        title: "3. Services tiers",
        paragraphs: [
          "Les boutons WhatsApp, les liens vers les cartes et les réseaux sociaux ouvrent ces services, qui appliquent leurs propres règles en matière de cookies.",
        ],
      },
      {
        title: "4. Gérer les cookies",
        paragraphs: [
          "Vous pouvez supprimer ou bloquer les cookies dans les réglages de votre navigateur ; certaines fonctions (langue mémorisée, récapitulatif de demande, connexion de l'équipe) ne fonctionneront alors plus.",
        ],
      },
    ],
  },
};
