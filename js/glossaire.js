/**
 * Lexique des mots de l'administration.
 *
 * Chaque terme est rendu cliquable (définition dépliable) dans le résumé et
 * les conseils des démarches, et listé dans le « Lexique » en bas de la vue
 * Démarches.
 *
 * "match" : formes reconnues dans le texte (sensibles à la casse pour les
 * sigles, pour ne pas confondre « CAF » avec un mot courant).
 */

const GLOSSARY = [
  { term: "CAF", match: ["CAF", "Caf"], definition: "Caisse d'allocations familiales. Elle verse les aides au logement (APL), le RSA, la prime d'activité… (pour le monde agricole, c'est la MSA)." },
  { term: "MSA", match: ["MSA"], definition: "Mutualité sociale agricole : l'équivalent de la CAF et de l'Assurance Maladie pour les personnes qui travaillent dans l'agriculture." },
  { term: "CPAM", match: ["CPAM"], definition: "Caisse primaire d'assurance maladie (la « Sécu », site ameli.fr). Elle rembourse les soins et gère la carte Vitale et la C2S." },
  { term: "APL", match: ["APL"], definition: "Aide personnalisée au logement, versée par la CAF pour baisser le montant de ton loyer." },
  { term: "RSA", match: ["RSA"], definition: "Revenu de solidarité active : un revenu minimum pour les personnes sans ressources ou presque, en général à partir de 25 ans." },
  { term: "AAH", match: ["AAH"], definition: "Allocation aux adultes handicapés : un revenu minimum pour les personnes en situation de handicap, accordé après avis de la MDPH." },
  { term: "RQTH", match: ["RQTH"], definition: "Reconnaissance de la qualité de travailleur handicapé : un statut délivré par la MDPH, qui ouvre des aides pour trouver ou garder un emploi." },
  { term: "MDPH", match: ["MDPH"], definition: "Maison départementale des personnes handicapées : c'est là qu'on dépose les demandes liées au handicap (AAH, RQTH, aménagements…)." },
  { term: "Cerfa", match: ["Cerfa"], definition: "Un formulaire administratif officiel, reconnaissable à son numéro (ex : Cerfa n°15692)." },
  { term: "Crous", match: ["CROUS", "Crous"], definition: "L'organisme qui gère les bourses étudiantes, les logements et les restaurants universitaires." },
  { term: "DSE", match: ["DSE"], definition: "Dossier social étudiant : la demande unique pour obtenir une bourse et/ou un logement Crous." },
  { term: "CEJ", match: ["CEJ"], definition: "Contrat d'engagement jeune : un accompagnement intensif vers l'emploi pour les 16-25 ans, avec une allocation selon tes ressources." },
  { term: "C2S", match: ["C2S"], definition: "Complémentaire santé solidaire : une mutuelle gratuite ou à petit prix, selon tes revenus, qui complète les remboursements de la Sécu." },
  { term: "CCAS", match: ["CCAS"], definition: "Centre communal d'action sociale : le service social de ta mairie (aides d'urgence, domiciliation, orientation…)." },
  { term: "RIB", match: ["RIB"], definition: "Relevé d'identité bancaire : le document avec les coordonnées de ton compte (IBAN). Tu peux le télécharger depuis l'appli ou le site de ta banque." },
  { term: "Avis d'imposition", match: ["Avis d'imposition", "avis d'imposition"], definition: "Le document envoyé chaque année par les impôts, même si tu ne paies pas d'impôt (on parle alors d'avis de non-imposition). Il se télécharge sur impots.gouv.fr." },
  { term: "Justificatif de domicile", match: ["Justificatif de domicile", "justificatif de domicile"], definition: "Un document qui prouve ton adresse : facture d'électricité ou d'internet, quittance de loyer, attestation d'hébergement signée par la personne qui t'héberge…" },
  { term: "Quittance de loyer", match: ["quittance de loyer", "Quittance de loyer"], definition: "Le reçu remis par le propriétaire, qui prouve que tu as payé ton loyer." },
  { term: "Mission locale", match: ["Mission Locale", "Mission locale", "Missions locales"], definition: "Une structure qui accompagne gratuitement les 16-25 ans : emploi, formation, logement, santé, aides financières." },
  { term: "France Travail", match: ["France Travail"], definition: "L'ancien Pôle emploi : il accompagne la recherche d'emploi et verse les allocations chômage." },
  { term: "FranceConnect", match: ["FranceConnect"], definition: "Un bouton de connexion pour accéder aux sites administratifs avec un compte que tu as déjà (impots.gouv.fr, ameli.fr…)." },
];

if (typeof module !== "undefined") module.exports = GLOSSARY;
