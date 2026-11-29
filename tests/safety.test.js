// « Quitter rapidement », touche Échap et effacement des données locales.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadSite } = require("./helpers/site");

const KEYS = ["2gether-checklist-v1", "2gether-wizard-progress-v1"];

function seedLocalData(w) {
  w.localStorage.setItem(KEYS[0], JSON.stringify({ "ordonnance-protection": { 0: true } }));
  w.localStorage.setItem(KEYS[1], JSON.stringify({ mdph: { currentStep: 1, answers: { nom: "Test" } } }));
}

test("Échap pendant la saisie dans un champ ne quitte pas le site", async () => {
  const site = await loadSite({ hash: "#/ressources" });
  const input = site.$("#browse-search");
  input.dispatchEvent(new site.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(site.w.__exitedTo, undefined);
  site.close();
});

test("Échap hors d'un champ quitte le site et efface les données locales", async () => {
  const site = await loadSite();
  seedLocalData(site.w);
  site.w.document.body.dispatchEvent(new site.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(site.w.__exitedTo, "https://www.google.com");
  KEYS.forEach((k) => assert.equal(site.w.localStorage.getItem(k), null));
  site.close();
});

test("le bouton « Quitter rapidement » marche aussi", async () => {
  const site = await loadSite();
  seedLocalData(site.w);
  await site.click("#quick-exit");
  assert.equal(site.w.__exitedTo, "https://www.google.com");
  assert.equal(site.w.localStorage.getItem(KEYS[1]), null);
  site.close();
});

test("« Effacer mes données sur cet appareil »", async () => {
  const site = await loadSite();
  seedLocalData(site.w);
  await site.click("#clear-data");
  KEYS.forEach((k) => assert.equal(site.w.localStorage.getItem(k), null));
  assert.equal(site.w.__exitedTo, undefined, "effacer ne quitte pas le site");
  site.close();
});
