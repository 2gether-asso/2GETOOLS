/**
 * Démarches administratives courantes, avec la liste indicative des documents
 * à préparer.
 *
 * Contenu à vérifier et enrichir par l'association : les documents demandés
 * varient parfois selon la situation ou le département. Le lien officiel de
 * chaque démarche fait toujours foi en cas de doute.
 *
 * Pour ajouter une démarche : l'ajouter dans DEMARCHES. "themeIds" doit
 * reprendre un ou plusieurs id de THEMES (js/themes.js) — la démarche
 * apparaîtra alors dans la vue "Démarches" et sous les thématiques
 * correspondantes dans les résultats du questionnaire.
 *
 * L'"id" sert aussi dans l'adresse de la fiche (…/#/demarches/<id>) : ne pas
 * le changer une fois publié, sinon les liens déjà partagés ne marchent plus.
 *
 * "reminder" (optionnel) : propose un rappel d'agenda pour renouveler la
 * démarche — voir js/rappels.js.
 */

const DEMARCHES = [
  {
    id: "carte-identite-passeport",
    themeIds: ["droits"],
    title: "Renouveler ou faire une carte d'identité / un passeport",
    summary: "Démarche à réaliser en mairie (avec rendez-vous), muni des bons justificatifs.",
    officialLink: { label: "Faire une pré-demande en ligne", url: "https://www.service-public.fr/particuliers/vosdroits/N358" },
    documents: [
      "Photo d'identité récente aux normes",
      "Ancienne carte d'identité ou passeport (si tu en as un)",
      "Justificatif de domicile de moins d'1 an",
      "Acte de naissance (si 1ère demande ou pas d'ancien titre)",
      "Timbre fiscal (uniquement pour un passeport)",
    ],
    tips: "Prends rendez-vous en mairie plusieurs semaines à l'avance, les délais sont parfois longs.",
  },
  {
    id: "inscription-france-travail",
    themeIds: ["emploi"],
    title: "S'inscrire à France Travail (ex Pôle emploi)",
    summary: "Pour être accompagné dans la recherche d'emploi ou de formation, et ouvrir d'éventuels droits.",
    officialLink: { label: "S'inscrire en ligne", url: "https://www.francetravail.fr/accueil/" },
    documents: [
      "Pièce d'identité",
      "RIB",
      "CV à jour",
      "Attestation employeur (si tu as déjà travaillé)",
      "Numéro de sécurité sociale",
    ],
    tips:
      "L'inscription se fait d'abord en ligne, un premier rendez-vous te sera ensuite proposé. Si tu demandes le RSA ou si tu entres en Contrat d'engagement jeune, tu es inscrit(e) automatiquement à France Travail depuis 2025.",
  },
  {
    id: "contrat-engagement-jeune",
    themeIds: ["emploi", "aide-financiere"],
    title: "Contrat d'Engagement Jeune (CEJ)",
    summary:
      "Accompagnement intensif (15 à 20 h par semaine, jusqu'à 12 mois) + allocation pour les 16-25 ans sans emploi ni formation (jusqu'à 29 ans avec une reconnaissance de handicap / RQTH).",
    officialLink: { label: "En savoir plus", url: "https://www.1jeune1solution.gouv.fr/contrat-engagement-jeune" },
    documents: [
      "Pièce d'identité",
      "Justificatif de domicile",
      "RIB",
      "Dernier diplôme ou certificat de scolarité",
    ],
    tips: "À demander auprès de ta Mission Locale ou de France Travail.",
  },
  {
    id: "logement-social",
    themeIds: ["logement"],
    title: "Demande de logement social",
    summary: "Permet d'obtenir un numéro unique valable dans tout le département.",
    officialLink: { label: "Faire la demande en ligne", url: "https://www.demande-logement-social.gouv.fr/" },
    wizard: "logement",
    documents: [
      "Pièce d'identité",
      "Avis d'imposition (ou de non-imposition) le plus récent",
      "Justificatifs de ressources des 3 derniers mois",
      "RIB",
      "Livret de famille (si besoin)",
    ],
    tips: "La demande est gratuite et se renouvelle chaque année. Tu peux aussi utiliser l'assistant de remplissage ci-dessus pour pré-remplir le formulaire.",
    reminder: {
      inMonths: 11,
      startLabel: "Date de ta demande (ou de ton dernier renouvellement)",
      title: "Renouveler ma demande de logement social",
      description:
        "Ta demande de logement social est valable 1 an. Renouvelle-la au moins 1 mois avant sa date anniversaire (sur demande-logement-social.gouv.fr ou au guichet), sinon elle est supprimée et tu perds ton ancienneté.",
    },
  },
  {
    id: "aide-logement-apl",
    themeIds: ["logement", "aide-financiere"],
    title: "Demande d'aide au logement (APL)",
    summary: "Aide versée par la CAF pour réduire le montant du loyer.",
    officialLink: {
      label: "Simuler et faire la demande",
      url: "https://www.caf.fr/allocataires/aides-et-demarches/droits-et-prestations/logement-et-cadre-de-vie/les-aides-au-logement",
    },
    documents: [
      "Pièce d'identité (ou titre de séjour)",
      "Bail de location signé",
      "Dernière quittance de loyer ou attestation du bailleur",
      "RIB",
      "Numéro de sécurité sociale (carte Vitale)",
      "Montant de tes ressources des 12 derniers mois (salaires, chômage, bourses...)",
    ],
    tips:
      "La demande se fait en ligne sur caf.fr, dès ton entrée dans le logement (l'aide n'est pas rétroactive). Les justificatifs se déposent en photo depuis ton espace « Mon compte ». La CAF peut demander d'autres pièces après le dépôt.",
  },
  {
    id: "rsa-jeune-actif",
    themeIds: ["aide-financiere"],
    title: "RSA jeune actif (moins de 25 ans)",
    summary:
      "RSA accessible avant 25 ans si tu as travaillé au moins 2 ans à temps plein sur les 3 dernières années (ou si tu es parent isolé).",
    officialLink: { label: "Vérifier ton éligibilité", url: "https://www.service-public.fr/particuliers/vosdroits/F286" },
    documents: [
      "Pièce d'identité (ou titre de séjour)",
      "Justificatifs de ton activité passée (bulletins de salaire, contrats de travail)",
      "Justificatifs de ressources des 3 derniers mois",
      "RIB",
      "Numéro de sécurité sociale",
    ],
    tips:
      "La demande se fait auprès de la CAF (ou de la MSA). Depuis 2025, toucher le RSA implique une inscription automatique à France Travail et un accompagnement de 15 à 20 h d'activités par semaine. Les stages et périodes de chômage indemnisé ne comptent pas dans les 2 ans d'activité.",
  },
  {
    id: "bourse-criteres-sociaux",
    themeIds: ["aide-financiere"],
    title: "Bourse étudiante sur critères sociaux (DSE)",
    summary:
      "Aide versée sur 10 mois aux étudiants selon les revenus de leurs parents. Une seule demande, le Dossier social étudiant (DSE), pour la bourse et/ou un logement Crous.",
    officialLink: { label: "Faire ma demande (DSE)", url: "https://messervices.etudiant.gouv.fr/envole/" },
    documents: [
      "Avis d'imposition de tes parents (revenus de l'avant-dernière année)",
      "Certificat de scolarité / d'inscription (le tien, et celui de tes frères et sœurs étudiants)",
      "RIB",
      "Justificatifs de situation familiale si besoin (divorce, séparation, parent à l'étranger...)",
    ],
    tips:
      "La demande se fait en général du 1er mars au 31 mai pour la rentrée suivante, même si tu n'as pas encore tes résultats. Le simulateur du Crous (simulateur.lescrous.fr) te donne une idée de ton échelon. En cas de rupture familiale, l'assistante sociale du Crous peut t'aider.",
    reminder: {
      fixedDate: "03-01",
      title: "Faire mon Dossier social étudiant (bourse / logement Crous)",
      description:
        "La saison du Dossier social étudiant (DSE) ouvre en général début mars et se termine fin mai. Fais ta demande de bourse et/ou de logement Crous sur messervices.etudiant.gouv.fr, à refaire chaque année.",
    },
  },
  {
    id: "garantie-visale",
    themeIds: ["logement"],
    title: "Garantie Visale (caution gratuite pour louer)",
    summary:
      "Action Logement se porte garant gratuitement pour toi auprès du propriétaire, si tu n'as personne pour être ta caution. Ouverte notamment à tous les 18-30 ans (étudiant·e, alternant·e, salarié·e ou sans emploi).",
    officialLink: { label: "Faire ma demande sur visale.fr", url: "https://www.visale.fr/" },
    documents: [
      "Pièce d'identité (ou titre de séjour)",
      "Justificatif de ta situation (certificat de scolarité, contrat d'alternance ou de travail… selon ton cas)",
      "Justificatifs de ressources (bourse, salaire, aides…)",
      "Les infos du logement visé (montant du loyer et des charges)",
    ],
    tips:
      "Demande ton visa Visale AVANT de signer le bail et joins-le à ton dossier de location : le propriétaire doit accepter Visale et faire sa partie en ligne. Le loyer doit respecter un plafond qui dépend de la ville. Alternant·e de moins de 30 ans ? Regarde aussi l'aide Mobili-Jeune d'Action Logement.",
  },
  {
    id: "prime-activite",
    themeIds: ["aide-financiere", "emploi"],
    title: "Prime d'activité",
    summary:
      "Un complément de revenus versé par la CAF aux personnes qui travaillent avec des revenus modestes, dès 18 ans. Étudiant·e salarié·e ou apprenti·e : possible si tu gagnes plus d'environ 1 100 € par mois (seuil revalorisé chaque année).",
    officialLink: { label: "Voir les conditions", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/N31477" },
    documents: [
      "Pièce d'identité (ou titre de séjour)",
      "RIB",
      "Numéro de sécurité sociale",
      "Bulletins de salaire des 3 derniers mois",
      "Montant de tes autres ressources des 3 derniers mois (chômage, bourse, aides…)",
    ],
    tips:
      "Fais d'abord une simulation sur caf.fr, puis la demande en ligne. Pour continuer à la toucher, il faut déclarer tes ressources à la CAF tous les 3 mois : sans déclaration, le versement s'arrête.",
  },
  {
    id: "fonds-aide-jeunes",
    themeIds: ["aide-financiere"],
    title: "Fonds d'aide aux jeunes (FAJ)",
    summary:
      "Une aide financière ponctuelle du département pour les 18-25 ans en difficulté : se nourrir, se loger, se déplacer, se soigner, se former… Les montants et conditions varient selon le département.",
    officialLink: { label: "Trouver ta Mission locale", url: "https://lannuaire.service-public.gouv.fr/navigation/mission_locale" },
    documents: [
      "Pièce d'identité (ou titre de séjour)",
      "Justificatif de domicile (ou attestation d'hébergement)",
      "Justificatifs de ressources",
      "RIB",
      "Devis ou facture si l'aide concerne une dépense précise (loyer, transport, permis…)",
    ],
    tips:
      "La demande se monte avec un·e professionnel·le qui t'accompagne : Mission locale, foyer de jeunes travailleurs, CCAS ou assistante sociale du département. C'est une aide de dernier recours, quand les autres aides ne suffisent pas.",
  },
  {
    id: "domiciliation",
    themeIds: ["droits", "logement"],
    title: "Avoir une adresse quand on n'a pas de domicile stable (domiciliation)",
    summary:
      "Une adresse administrative gratuite pour recevoir ton courrier et faire valoir tes droits (papiers, CAF, Sécu, banque…) si tu es à la rue, hébergé·e chez des proches ou sans logement stable.",
    officialLink: { label: "Voir la procédure", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F17317" },
    documents: [
      "Pièce d'identité (si tu en as une)",
      "Formulaire de demande d'élection de domicile (Cerfa n°16029, souvent rempli sur place)",
    ],
    tips:
      "Adresse-toi au CCAS de ta mairie ou à une association agréée par la préfecture. La réponse doit t'être donnée par écrit, sous 2 mois maximum. La domiciliation dure 1 an : demande son renouvellement au moins 2 mois avant la fin.",
    reminder: {
      inMonths: 10,
      startLabel: "Date de ton attestation de domiciliation",
      title: "Renouveler ma domiciliation",
      description:
        "Ta domiciliation (attestation d'élection de domicile) dure 1 an. Demande son renouvellement au CCAS ou à l'association qui te domicilie au moins 2 mois avant la date de fin.",
    },
  },
  {
    id: "droit-au-compte",
    themeIds: ["droits", "aide-financiere"],
    title: "Ouvrir un compte bancaire malgré un refus (droit au compte)",
    summary:
      "Si une banque refuse de t'ouvrir un compte (ou ne te répond pas sous 15 jours), la Banque de France désigne une banque obligée de t'en ouvrir un, avec les services de base gratuits (carte, virements…).",
    officialLink: { label: "Voir la procédure", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2417" },
    documents: [
      "Lettre de refus de la banque (ou preuve de ta demande restée sans réponse 15 jours)",
      "Pièce d'identité valide",
      "Justificatif de domicile de moins de 3 mois",
      "Déclaration sur l'honneur que tu n'as pas d'autre compte",
    ],
    tips:
      "La demande se fait en ligne sur le site de la Banque de France (avec FranceConnect), au guichet ou par courrier. Tu peux aussi demander à la banque qui t'a refusé de transmettre ton dossier elle-même. La banque désignée a ensuite 3 jours pour ouvrir le compte.",
  },
  {
    id: "carte-vitale",
    themeIds: ["handicap", "droits"],
    title: "Avoir ta propre carte Vitale",
    summary:
      "Tu peux commander ta carte Vitale dès 16 ans. À 18 ans (ou dès que tu travailles), tu as ton propre dossier d'Assurance Maladie, séparé de celui de tes parents.",
    officialLink: {
      label: "Commander ma carte Vitale",
      url: "https://www.ameli.fr/assure/adresses-et-contacts/votre-carte-vitale-appli-carte-vitale-carte-europeenne-d-assurance-maladie-ceam/commander-une-carte-vitale",
    },
    documents: [
      "Pièce d'identité",
      "Photo d'identité récente",
      "Numéro de sécurité sociale (sur une attestation de droits ou la carte d'un parent)",
      "RIB à ton nom (pour être remboursé·e sur ton compte)",
    ],
    tips:
      "La commande se fait depuis le compte ameli : le tien, ou celui de ton parent si tu es encore rattaché·e à son dossier. Plus de lien avec tes parents ? Appelle le 36 46 ou va dans un accueil de la CPAM pour avoir ton propre dossier.",
  },
  {
    id: "dossier-mdph",
    themeIds: ["handicap"],
    title: "Dossier MDPH (reconnaissance handicap)",
    summary: "Permet d'ouvrir des droits liés à un handicap ou une maladie invalidante (AAH, RQTH, aménagements...).",
    officialLink: { label: "Trouver ta MDPH", url: "https://www.service-public.fr/particuliers/vosdroits/F14953" },
    wizard: "mdph",
    documents: [
      "Formulaire Cerfa de demande MDPH complété",
      "Certificat médical de moins de 12 mois",
      "Pièce d'identité",
      "Justificatif de domicile",
    ],
    tips: "Le dossier peut être long à préparer : une assistante sociale peut t'aider à le remplir. Tu peux aussi utiliser l'assistant de remplissage ci-dessus pour pré-remplir le formulaire.",
  },
  {
    id: "complementaire-sante-solidaire",
    themeIds: ["handicap", "aide-financiere"],
    title: "Complémentaire santé solidaire (C2S)",
    summary: "Permet d'avoir une couverture santé gratuite ou à prix réduit selon tes revenus.",
    officialLink: {
      label: "Vérifier ton éligibilité",
      url: "https://www.ameli.fr/assure/droits-demarches/difficultes-acces-droits-soins/complementaire-sante/complementaire-sante-solidaire-demande",
    },
    wizard: "sante-solidaire",
    documents: ["Pièce d'identité", "Justificatif de domicile", "Avis d'imposition", "RIB"],
    tips: "Tu peux utiliser l'assistant de remplissage ci-dessus pour pré-remplir le formulaire. Les droits durent 1 an : la demande de renouvellement se fait entre 4 et 2 mois avant la fin (date indiquée sur ton attestation).",
    reminder: {
      inMonths: 8,
      startLabel: "Date de début de tes droits (sur ton attestation C2S)",
      title: "Renouveler ma Complémentaire santé solidaire (C2S)",
      description:
        "Tes droits à la C2S durent 1 an. Fais ta demande de renouvellement entre 4 et 2 mois avant la date de fin indiquée sur ton attestation (compte ameli ou formulaire papier à la CPAM), pour ne pas avoir de coupure.",
    },
  },
  {
    id: "changement-prenom-genre",
    themeIds: ["genre-orientation", "droits"],
    title: "Changement de prénom / de mention de sexe à l'état civil",
    summary: "Démarche possible en mairie (prénom) ou au tribunal (mention de sexe), sans obligation médicale.",
    officialLink: { label: "Voir la procédure", url: "https://www.service-public.fr/particuliers/vosdroits/F1361" },
    documents: [
      "Pièce d'identité",
      "Acte de naissance avec filiation",
      "Justificatif de domicile",
      "Lettre expliquant ta demande",
    ],
    tips: "Des associations comme Chrysalide ou Fransgenre proposent des guides détaillés pour préparer ce dossier.",
  },
  {
    id: "depot-plainte",
    themeIds: ["violences"],
    title: "Déposer plainte",
    summary: "Possible dans n'importe quel commissariat/gendarmerie, en ligne pour certaines infractions, ou par courrier au procureur.",
    officialLink: { label: "Porter plainte en ligne", url: "https://www.service-public.fr/particuliers/vosdroits/F1435" },
    documents: [
      "Pièce d'identité",
      "Tout élément de preuve (photos, messages, certificats médicaux)",
      "Coordonnées d'éventuels témoins",
    ],
    tips: "Tu peux te faire accompagner par une association (CIDFF, France Victimes) avant ou pendant cette démarche.",
  },
  {
    id: "ordonnance-protection",
    themeIds: ["violences"],
    title: "Demande d'ordonnance de protection",
    summary: "Mesure d'urgence prononcée par un juge pour protéger une victime de violences.",
    officialLink: { label: "Voir la procédure", url: "https://www.service-public.fr/particuliers/vosdroits/F31255" },
    documents: [
      "Pièce d'identité",
      "Éléments de preuve des violences subies",
      "Justificatifs de la situation familiale (si besoin)",
    ],
    tips: "France Victimes (116 006) peut t'aider à monter ce dossier.",
  },
  {
    id: "signalement-cyberharcelement",
    themeIds: ["numerique", "violences"],
    title: "Signaler un cyberharcèlement",
    summary: "Signalement auprès de la plateforme concernée, avec possibilité de dépôt de plainte.",
    officialLink: { label: "3018 - signaler en ligne", url: "https://3018.fr/" },
    documents: [
      "Captures d'écran datées des messages/publications",
      "Identifiants des comptes concernés (pseudos, liens)",
      "Pièce d'identité (si dépôt de plainte)",
    ],
    tips: "Ne supprime pas les messages/publications avant de les avoir capturés : ce sont des preuves.",
  },
];

// Permet aux scripts Node (voir scripts/) de lire cette config sans navigateur.
if (typeof module !== "undefined") module.exports = DEMARCHES;
