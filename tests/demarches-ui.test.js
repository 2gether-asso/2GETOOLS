// Fiches démarches : lexique, partage, impression d'une checklist, rappels.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadSite, tick } = require("./helpers/site");

const card = (site, id) => site.$(`#demarches-results [data-demarche-id="${id}"]`);
const buttonByText = (root, re) => [...root.querySelectorAll("button")].find((b) => re.test(b.textContent));

test("lexique : un mot technique se déplie au clic, et le lexique complet est listé", async () => {
  const site = await loadSite({ hash: "#/demarches/aide-logement-apl" });
  const term = card(site, "aide-logement-apl").querySelector(".gloss-term");
  assert.ok(term, "au moins un mot du lexique dans la fiche APL");
  const def = site.w.document.getElementById(term.getAttribute("aria-controls"));
  assert.equal(def.hidden, true);
  await site.click(term);
  assert.equal(def.hidden, false);
  assert.equal(term.getAttribute("aria-expanded"), "true");
  assert.ok(site.$$("#glossary-list dt").length >= 15);
  site.close();
});

test("partager une démarche copie son lien direct", async () => {
  const site = await loadSite({ hash: "#/demarches/prime-activite" });
  await site.click(buttonByText(card(site, "prime-activite"), /Partager/));
  await tick(5);
  assert.equal(site.w.__clipboard, "https://ressources.2gether-asso.fr/#/demarches/prime-activite");
  assert.match(card(site, "prime-activite").textContent, /Lien copié/);
  site.close();
});

test("imprimer une seule checklist", async () => {
  const site = await loadSite({ hash: "#/demarches/logement-social" });
  const c = card(site, "logement-social");
  await site.click(buttonByText(c, /Imprimer la checklist/));
  assert.equal(site.w.__printCount, 1);
  assert.match(site.w.__printBodyClass, /print-one/);
  assert.ok(c.classList.contains("print-target"));
  site.w.dispatchEvent(new site.w.Event("afterprint"));
  assert.ok(!site.w.document.body.classList.contains("print-one"), "nettoyé après l'impression");
  site.close();
});

test("rappel à date fixe : télécharge un fichier d'agenda", async () => {
  const site = await loadSite({ hash: "#/demarches/bourse-criteres-sociaux" });
  await site.click(buttonByText(card(site, "bourse-criteres-sociaux"), /Me le rappeler/));
  assert.equal(site.w.__downloads.length, 1);
  const blob = site.w.__downloads[0];
  assert.match(blob.type, /text\/calendar/);
  const text = await site.readBlobText(blob);
  assert.match(text, /DTSTART;VALUE=DATE:\d{4}0301/);
  assert.match(card(site, "bourse-criteres-sociaux").textContent, /Rappel prévu le 1(er)? mars/);
  site.close();
});

test("rappel de renouvellement : date de départ choisie, et refus d'une date déjà dépassée", async () => {
  const site = await loadSite({ hash: "#/demarches/logement-social" });
  const c = card(site, "logement-social");
  await site.click(buttonByText(c, /Me rappeler de renouveler/));
  const form = c.querySelector(".reminder-form");
  assert.equal(form.hidden, false);

  form.querySelector("input[type=date]").value = "2020-01-15";
  await site.click(buttonByText(form, /Créer le rappel/));
  assert.equal(site.w.__downloads.length, 0, "pas de rappel dans le passé");
  assert.match(c.textContent, /déjà passé/);

  const nextYear = new Date().getFullYear() + 1;
  form.querySelector("input[type=date]").value = `${nextYear}-01-15`;
  await site.click(buttonByText(form, /Créer le rappel/));
  assert.equal(site.w.__downloads.length, 1);
  const text = await site.readBlobText(site.w.__downloads[0]);
  assert.match(text, new RegExp(`DTSTART;VALUE=DATE:${nextYear}1215`), "11 mois après la date choisie");
  site.close();
});

test("vue Démarches : simulateur d'aides et lien vers l'assistant", async () => {
  const site = await loadSite({ hash: "#/demarches" });
  assert.ok(site.$("#simulator-callout a[href*='mesdroitssociaux']"));
  await site.click(card(site, "dossier-mdph").querySelector(".wizard-cta"));
  assert.equal(site.w.location.hash, "#/assistant/mdph");
  assert.equal(site.activeView(), "view-cerfa-wizard");

  site.w.__confirmAnswer = true;
  await site.click("#wizard-quit");
  assert.equal(site.w.location.hash, "#/demarches/dossier-mdph", "quitter l'assistant ramène à la fiche");
  site.close();
});
