// Questionnaire et page de résultats.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadSite, tick } = require("./helpers/site");

const options = (site) => site.$$("#quiz-question .option-btn");
const activeCount = (site) => options(site).filter((b) => b.classList.contains("active")).length;

// Répond au questionnaire : answers = { indexQuestion: [indexOptions] }.
async function answerQuiz(site, answers) {
  await site.click("#start-quiz");
  for (let q = 0; q < site.app.QUESTIONS.length; q++) {
    for (const i of answers[q] || []) await site.click(options(site)[i]);
    await site.click("#quiz-next");
  }
}

test("le questionnaire marche pendant le chargement des ressources, qui s'affichent ensuite", async () => {
  const site = await loadSite({ holdCsv: true });
  await site.click("#start-quiz");
  assert.equal(site.activeView(), "view-quiz");
  site.releaseCsv();
  await tick(20);
  await answerQuiz(site, { 1: [0] }); // logement
  assert.ok(site.$$("#results-content .resource-card:not(.demarche-card)").length > 0);
  site.close();
});

test("« Aucun souci » exclut les autres réponses, et la question 5 est à choix unique", async () => {
  const site = await loadSite();
  await site.click("#start-quiz");
  await site.click("#quiz-next"); // question 2

  await site.click(options(site)[0]);
  await site.click(options(site)[1]);
  assert.equal(site.w.document.activeElement, options(site)[1], "le focus reste sur l'option cliquée");
  await site.click(options(site)[4]); // « Aucun souci particulier »
  assert.equal(activeCount(site), 1);
  await site.click(options(site)[0]);
  assert.ok(!options(site)[4].classList.contains("active"));

  await site.go("#/quiz/5");
  await site.click(options(site)[0]);
  await site.click(options(site)[1]);
  assert.equal(activeCount(site), 1);
  site.close();
});

test("résultats : identifiants de checklist uniques même si une démarche apparaît deux fois", async () => {
  const site = await loadSite();
  await answerQuiz(site, { 1: [0, 1] }); // logement + argent → APL apparaît sous les deux
  const ids = site.$$("#results-content input[type=checkbox]").map((i) => i.id);
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length);
  site.close();
});

test("encart d'écoute affiché pour un mal-être, adapté à la situation", async () => {
  const site = await loadSite();
  await answerQuiz(site, { 0: [1], 2: [1] }); // stressé·e + violences
  const box = site.$(".support-box");
  assert.ok(box, "encart d'écoute attendu");
  assert.equal(site.$("#results-content").firstElementChild, box, "l'encart est en haut des résultats");
  const text = box.textContent;
  assert.match(text, /3114/);
  assert.match(text, /3919/);
  assert.ok(box.querySelector('a[href="tel:3114"]'), "numéro cliquable");
  site.close();
});

test("pas d'encart d'écoute pour une simple question de logement, mais contact et simulateur", async () => {
  const site = await loadSite();
  await answerQuiz(site, { 1: [0] });
  assert.equal(site.$(".support-box"), null);
  assert.ok(site.$("#results-content .contact-card a[href*='discord']"));
  assert.ok(site.$("#results-content .callout a[href*='mesdroitssociaux']"));
  site.close();
});

test("aucune situation cochée : toutes les ressources + contact référent", async () => {
  const site = await loadSite();
  await answerQuiz(site, {});
  assert.match(site.$("#results-content").textContent, /aucune situation particulière/);
  assert.ok(site.$("#results-content .contact-card"));
  site.close();
});

test("impression des résultats", async () => {
  const site = await loadSite();
  await answerQuiz(site, { 1: [0] });
  await site.click(".js-print-page");
  assert.equal(site.w.__printCount, 1);
  site.close();
});
