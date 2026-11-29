// Ergonomie v2 : accueil en tuiles, page « Parler à quelqu'un », fiches
// repliables, filtres compacts, questionnaire plus explicite.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadSite } = require("./helpers/site");

test("accueil : chaque tuile mène au bon écran", async () => {
  const site = await loadSite();
  const tiles = site.$$(".home-tile");
  assert.equal(tiles.length, 4);

  await site.click(site.$('.home-tile[data-route="#/demarches"]'));
  assert.equal(site.activeView(), "view-demarches");
  await site.go("#/");
  await site.click(site.$('.home-tile[data-route="#/ecoute"]'));
  assert.equal(site.activeView(), "view-ecoute");
  await site.go("#/");
  await site.click("#start-quiz");
  assert.equal(site.activeView(), "view-quiz");
  site.close();
});

test("page « Parler à quelqu'un » : toutes les lignes d'écoute, sans questionnaire", async () => {
  const site = await loadSite({ hash: "#/ecoute" });
  const { SUPPORT_LINES } = require("../js/soutien.js");
  assert.equal(site.$$("#ecoute-content .support-line").length, SUPPORT_LINES.length, "chaque ligne affichée une seule fois");
  assert.ok(site.$('#view-ecoute a[href="tel:112"]'));
  assert.ok(site.$("#ecoute-content .contact-card"));
  assert.ok(site.$('.nav-btn[data-route="#/ecoute"]').classList.contains("active"));
  site.close();
});

test("fiches démarches repliées dans la liste, dépliées sur lien direct", async () => {
  const site = await loadSite({ hash: "#/demarches" });
  const first = site.$("#demarches-results .demarche-card");
  const toggle = first.querySelector(".demarche-toggle");
  const body = first.querySelector(".demarche-body");
  assert.equal(body.hidden, true);
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.match(first.textContent, /documents? à préparer/, "le nombre de documents reste visible replié");

  await site.click(toggle);
  assert.equal(body.hidden, false);
  assert.equal(toggle.getAttribute("aria-expanded"), "true");

  await site.go("#/demarches/logement-social");
  const focused = site.$("#demarches-results .demarche-card .demarche-body");
  assert.equal(focused.hidden, false);
  assert.ok(site.$("#view-demarches").classList.contains("is-focus"));
  site.close();
});

test("filtres : compteur de résultats et puce « Tout »", async () => {
  const site = await loadSite({ hash: "#/demarches" });
  const total = site.app.DEMARCHES.length;
  assert.match(site.$("#demarches-results .result-count").textContent, new RegExp(`^${total} démarches`));

  const logement = [...site.$$("#demarches-filters .filter-chip")].find((b) => /Logement/.test(b.textContent));
  await site.click(logement);
  const n = site.app.DEMARCHES.filter((d) => d.themeIds.includes("logement")).length;
  assert.match(site.$("#demarches-results .result-count").textContent, new RegExp(`^${n} démarche`));

  await site.click(site.$$("#demarches-filters .filter-chip")[0]); // « Tout »
  assert.match(site.$("#demarches-results .result-count").textContent, new RegExp(`^${total} démarches`));
  site.close();
});

test("questionnaire : « Passer cette question » tant que rien n'est coché", async () => {
  const site = await loadSite();
  await site.click("#start-quiz");
  assert.equal(site.$("#quiz-next").textContent, "Passer cette question");
  await site.click(site.$$("#quiz-question .option-btn")[0]);
  assert.equal(site.$("#quiz-next").textContent, "Suivant");
  assert.equal(site.$$("#quiz-question .option-btn")[0].querySelector(".option-check").textContent, "✓");
  site.close();
});

test("résultats : sommaire des thématiques trouvées", async () => {
  const site = await loadSite();
  await site.click("#start-quiz");
  await site.click("#quiz-next");
  await site.click(site.$$("#quiz-question .option-btn")[0]); // logement
  await site.click(site.$$("#quiz-question .option-btn")[1]); // argent
  for (let i = 0; i < 4; i++) await site.click("#quiz-next");
  const chips = site.$$(".results-summary .filter-chip");
  assert.equal(chips.length, site.$$(".results-theme").length);
  site.w.Element.prototype.scrollIntoView = () => {};
  await site.click(chips[0]);
  assert.equal(site.w.document.activeElement, site.$(".results-theme h2"));
  site.close();
});
