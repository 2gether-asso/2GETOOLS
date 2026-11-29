/**
 * Contacts de l'association + lignes d'écoute mises en avant dans les résultats
 * du questionnaire (encart « Besoin de parler maintenant ? »).
 *
 * Pour modifier le contact 2GETHER : éditer ASSO_CONTACT.
 *
 * Pour les lignes d'écoute : chaque ligne s'affiche si au moins une de ses
 * "themeIds" (voir js/themes.js) ressort du questionnaire. N'indiquer des
 * horaires QUE s'ils sont confirmés par le site officiel du service (des
 * horaires faux sont pires que pas d'horaires du tout).
 */

const ASSO_CONTACT = {
  name: "2GETHER",
  discordUrl: "https://discord.2gether-asso.fr",
  siteUrl: "https://www.2gether-asso.fr",
};

// Thématiques qui déclenchent l'affichage de l'encart d'écoute en haut des résultats.
const SUPPORT_TRIGGER_THEMES = ["sante-mentale", "ecoute", "violences", "numerique", "genre-orientation", "addictions"];

const SUPPORT_LINES = [
  {
    id: "fil-sante-jeunes",
    name: "Fil Santé Jeunes",
    description: "Écoute anonyme et gratuite pour les 12-25 ans : moral, santé, relations, sexualité…",
    phone: "0 800 235 236",
    hours: "Tous les jours, 9h-23h",
    chat: { label: "Tchat sur filsantejeunes.com", url: "https://www.filsantejeunes.com/" },
    themeIds: ["sante-mentale", "ecoute", "genre-orientation", "addictions"],
  },
  {
    id: "3114",
    name: "3114 — Prévention du suicide",
    description: "Si tu as des idées suicidaires, ou si tu t'inquiètes pour quelqu'un. Gratuit.",
    phone: "3114",
    hours: "24h/24, 7j/7",
    themeIds: ["sante-mentale", "ecoute"],
  },
  {
    id: "sos-amitie",
    name: "SOS Amitié",
    description: "Pour parler de ce qui pèse, de la solitude ou du mal-être, de façon anonyme.",
    phone: "09 72 39 40 50",
    hours: "24h/24, 7j/7",
    chat: { label: "sosamitie.org", url: "https://www.sosamitie.org/" },
    themeIds: ["ecoute", "sante-mentale", "vie-sociale"],
  },
  {
    id: "3919",
    name: "3919 — Violences Femmes Info",
    description: "Écoute et orientation pour les victimes de violences (couple, famille, sexuelles…). Gratuit et anonyme.",
    phone: "3919",
    hours: "24h/24, 7j/7",
    themeIds: ["violences"],
  },
  {
    id: "119",
    name: "119 — Enfance en danger",
    description: "Si tu es mineur·e et en danger (ou si tu t'inquiètes pour un·e mineur·e). Gratuit.",
    phone: "119",
    hours: "24h/24, 7j/7",
    themeIds: ["violences"],
  },
  {
    id: "en-avant-toutes",
    name: "En avant toute(s)",
    description: "Tchat gratuit et anonyme pour les moins de 25 ans qui se posent des questions sur leur couple, leur famille ou des violences subies.",
    chat: { label: "Tchat sur commentonsaime.fr", url: "https://commentonsaime.fr/" },
    themeIds: ["violences", "genre-orientation"],
  },
  {
    id: "3018",
    name: "3018 — Harcèlement et cyberharcèlement",
    description: "Pour les jeunes victimes de harcèlement (en ligne ou à l'école) : écoute, conseils, et aide pour faire supprimer des contenus.",
    phone: "3018",
    chat: { label: "Tchat et appli sur 3018.fr", url: "https://3018.fr/" },
    themeIds: ["numerique", "violences"],
  },
  {
    id: "le-refuge",
    name: "Le Refuge",
    description: "Écoute et accompagnement des jeunes LGBT+ rejeté·es ou en danger à cause de leur orientation ou identité de genre.",
    phone: "06 31 59 69 50",
    chat: { label: "le-refuge.org", url: "https://le-refuge.org/" },
    themeIds: ["genre-orientation"],
  },
  {
    id: "drogues-info-service",
    name: "Drogues Info Service",
    description: "Questions sur l'alcool, le cannabis, les autres drogues ou une consommation qui t'inquiète. Gratuit et anonyme.",
    phone: "0 800 23 13 13",
    chat: { label: "drogues-info-service.fr", url: "https://www.drogues-info-service.fr/" },
    themeIds: ["addictions"],
  },
];

// Simulateur officiel de l'État pour estimer toutes ses aides en une fois.
const AIDES_SIMULATOR = {
  label: "Estimer toutes mes aides (mesdroitssociaux.gouv.fr)",
  url: "https://www.mesdroitssociaux.gouv.fr/simulateurs",
};

if (typeof module !== "undefined") module.exports = { ASSO_CONTACT, SUPPORT_LINES, SUPPORT_TRIGGER_THEMES, AIDES_SIMULATOR };
