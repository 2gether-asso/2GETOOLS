// Navigation par adresse (#/...) : bouton Retour, liens directs, accessibilité.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadSite, tick } = require("./helpers/site");

test("chaque écran a son adresse et le bouton Retour revient à l'écran précédent", async () => {
  const site = await loadSite();
  assert.equal(site.activeView(), "view-intro");

  await site.click("#start-quiz");
  assert.equal(site.w.location.hash, "#/quiz/1");
  assert.equal(site.activeView(), "view-quiz");

  await site.click("#quiz-next");
  assert.equal(site.w.location.hash, "#/quiz/2");
  assert.match(site.$("#quiz-step").textContent, /Question 2/);

  site.w.history.back();
  await tick(20);
  assert.equal(site.w.location.hash, "#/quiz/1");
  assert.match(site.$("#quiz-step").textContent, /Question 1/);

  site.w.history.back();
  await tick(20);
  assert.equal(site.activeView(), "view-intro");
  site.close();
});

test("lien direct vers une démarche : une seule fiche, puis retour à la liste", async () => {
  const site = await loadSite({ hash: "#/demarches/garantie-visale" });
  assert.equal(site.activeView(), "view-demarches");
  const cards = site.$$("#demarches-results .demarche-card");
  assert.equal(cards.length, 1);
  assert.equal(cards[0].dataset.demarcheId, "garantie-visale");

  await site.click("#demarches-results .focus-banner button");
  assert.equal(site.w.location.hash, "#/demarches");
  assert.equal(site.$$("#demarches-results .demarche-card").length, site.app.DEMARCHES.length);
  site.close();
});

test("adresses invalides ou résultats sans questionnaire : retour à un écran valide", async () => {
  const site = await loadSite({ hash: "#/n-importe-quoi" });
  assert.equal(site.activeView(), "view-intro");

  await site.go("#/resultats");
  assert.equal(site.activeView(), "view-intro", "pas de résultats sans avoir répondu");

  await site.go("#/demarches/inexistante");
  assert.equal(site.w.location.hash, "#/demarches");

  await site.go("#/quiz/4");
  assert.equal(site.w.location.hash, "#/quiz/1", "un questionnaire repart toujours de la 1re question");
  site.close();
});

test("les réponses au questionnaire n'apparaissent jamais dans l'adresse", async () => {
  const site = await loadSite();
  await site.click("#start-quiz");
  for (let i = 0; i < site.app.QUESTIONS.length; i++) {
    await site.click(site.$$("#quiz-question .option-btn")[0]);
    await site.click("#quiz-next");
  }
  assert.equal(site.w.location.hash, "#/resultats");
  site.close();
});

test("mentions légales, assistant et navigation principale", async () => {
  const site = await loadSite({ hash: "#/mentions-legales" });
  assert.equal(site.activeView(), "view-legal");
  assert.match(site.$("#view-legal").textContent, /W343028588/);

  await site.go("#/assistant/sante-solidaire");
  assert.equal(site.activeView(), "view-cerfa-wizard");
  assert.match(site.$("#wizard-error-link").href, /ameli\.fr/);

  await site.click('.nav-btn[data-route="#/ressources"]');
  assert.equal(site.activeView(), "view-browse");
  assert.equal(site.$('.nav-btn[data-route="#/ressources"]').getAttribute("aria-current"), "page");
  assert.equal(site.w.document.activeElement.tagName, "H1", "le focus est placé sur le titre de l'écran");
  site.close();
});
