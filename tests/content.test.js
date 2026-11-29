// Cohérence des données éditées à la main (démarches, lexique, lignes
// d'écoute) et génération des rappels d'agenda. Pas besoin de navigateur.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { ROOT } = require("./helpers/site");

const DEMARCHES = require(path.join(ROOT, "js/demarches.js"));
const GLOSSARY = require(path.join(ROOT, "js/glossaire.js"));
const { SUPPORT_LINES, SUPPORT_TRIGGER_THEMES, ASSO_CONTACT, AIDES_SIMULATOR } = require(path.join(ROOT, "js/soutien.js"));
const { addMonths, nextFixedDate, reminderDate, buildIcs } = require(path.join(ROOT, "js/rappels.js"));

const themesSrc = fs.readFileSync(path.join(ROOT, "js/themes.js"), "utf8");
const THEME_IDS = [...themesSrc.matchAll(/id: "([^"]+)",\s*label/g)].map((m) => m[1]);
const WIZARD_KEYS = ["mdph", "logement", "sante-solidaire"];

test("les thématiques sont bien lues depuis js/themes.js", () => {
  assert.ok(THEME_IDS.length >= 10);
});

test("démarches : ids uniques et utilisables dans une adresse", () => {
  const ids = DEMARCHES.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length, "id en double");
  ids.forEach((id) => assert.match(id, /^[a-z0-9-]+$/, `id invalide pour une adresse : ${id}`));
});

test("démarches : champs obligatoires, thématiques et liens valides", () => {
  for (const d of DEMARCHES) {
    assert.ok(d.title && d.summary, `${d.id} : titre/résumé manquant`);
    assert.ok(Array.isArray(d.documents) && d.documents.length, `${d.id} : liste de documents vide`);
    assert.ok(d.themeIds.length, `${d.id} : aucune thématique`);
    d.themeIds.forEach((t) => assert.ok(THEME_IDS.includes(t), `${d.id} : thématique inconnue "${t}"`));
    if (d.officialLink) assert.match(d.officialLink.url, /^https:\/\//, `${d.id} : lien non https`);
    if (d.wizard) assert.ok(WIZARD_KEYS.includes(d.wizard), `${d.id} : assistant inconnu "${d.wizard}"`);
  }
});

test("démarches : rappels d'agenda bien formés", () => {
  const withReminder = DEMARCHES.filter((d) => d.reminder);
  assert.ok(withReminder.length >= 3);
  for (const d of withReminder) {
    const r = d.reminder;
    assert.ok(r.title && r.description, `${d.id} : rappel sans titre/description`);
    assert.ok(
      (Number.isInteger(r.inMonths) && r.inMonths > 0) || /^\d{2}-\d{2}$/.test(r.fixedDate || ""),
      `${d.id} : rappel sans "inMonths" ni "fixedDate" (MM-JJ)`
    );
  }
});

test("lexique : formes reconnues uniques et définitions présentes", () => {
  const forms = GLOSSARY.flatMap((g) => g.match);
  assert.equal(new Set(forms).size, forms.length, "une même forme est attribuée à deux termes");
  GLOSSARY.forEach((g) => assert.ok(g.definition.length > 20, `${g.term} : définition trop courte`));
});

test("lignes d'écoute : thématiques valides, et un moyen de contact pour chacune", () => {
  SUPPORT_TRIGGER_THEMES.forEach((t) => assert.ok(THEME_IDS.includes(t), `déclencheur inconnu "${t}"`));
  for (const l of SUPPORT_LINES) {
    assert.ok(l.phone || l.chat, `${l.id} : ni téléphone ni tchat`);
    l.themeIds.forEach((t) => assert.ok(THEME_IDS.includes(t), `${l.id} : thématique inconnue "${t}"`));
    if (l.chat) assert.match(l.chat.url, /^https:\/\//);
  }
  // Chaque thématique qui déclenche l'encart doit afficher au moins une ligne.
  SUPPORT_TRIGGER_THEMES.forEach((t) =>
    assert.ok(SUPPORT_LINES.some((l) => l.themeIds.includes(t)), `aucune ligne pour la thématique "${t}"`)
  );
  assert.match(ASSO_CONTACT.discordUrl, /^https:\/\//);
  assert.match(AIDES_SIMULATOR.url, /^https:\/\//);
});

test("rappels : calcul des dates", () => {
  // 31 janvier + 1 mois → dernier jour de février (pas le 3 mars).
  assert.deepEqual(addMonths(new Date(2026, 0, 31), 1), new Date(2026, 1, 28));
  assert.deepEqual(addMonths(new Date(2026, 4, 10), 11), new Date(2027, 3, 10));
  // Date fixe déjà passée cette année → l'année suivante.
  assert.deepEqual(nextFixedDate("03-01", new Date(2026, 10, 29)), new Date(2027, 2, 1));
  assert.deepEqual(nextFixedDate("03-01", new Date(2026, 1, 10)), new Date(2026, 2, 1));
  assert.deepEqual(reminderDate({ inMonths: 10 }, new Date(2026, 0, 15)), new Date(2026, 10, 15));
});

test("rappels : fichier .ics conforme (RFC 5545)", () => {
  const ics = buildIcs({
    title: "Renouveler ma demande, vite ; c'est important",
    description: "Ligne 1\nLigne 2 avec une adresse très longue https://www.demande-logement-social.gouv.fr/ pour tester le pliage des lignes",
    date: new Date(2027, 3, 10),
    url: "https://ressources.2gether-asso.fr/#/demarches/logement-social",
    uid: "test-uid",
  });
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.match(ics, /DTSTART;VALUE=DATE:20270410\r\n/);
  assert.match(ics, /DTEND;VALUE=DATE:20270411\r\n/);
  assert.match(ics, /SUMMARY:Renouveler ma demande\\, vite \\; c'est important/);
  assert.match(ics, /BEGIN:VALARM/);
  for (const line of ics.split("\r\n")) {
    assert.ok(Buffer.byteLength(line, "utf8") <= 75, `ligne de plus de 75 octets : ${line}`);
  }
  // Le pliage ne doit pas perdre de texte.
  const unfolded = ics.replace(/\r\n /g, "");
  assert.match(unfolded, /Ligne 1\\nLigne 2 avec une adresse très longue/);
});
