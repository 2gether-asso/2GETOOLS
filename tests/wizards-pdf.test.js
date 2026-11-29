// Assistants Cerfa de bout en bout : on remplit chaque assistant dans le site
// simulé, on génère le PDF comme le ferait un·e visiteur·se, puis on relit le
// PDF obtenu pour vérifier que chaque réponse est au bon endroit.
const test = require("node:test");
const assert = require("node:assert/strict");
const { PDFDocument, PDFName } = require("pdf-lib");
const { loadSite, waitFor } = require("./helpers/site");

function dummyValue(field) {
  switch (field.type) {
    case "text":
      return field.numeric ? "123456789012345".slice(0, field.maxLength || 15) : `Test ${field.id}`;
    case "date3":
    case "date-combined":
      return { jour: "5", mois: "7", annee: "2001" };
    case "postal5":
      return "34070";
    case "single-choice":
      return field.options[0].value;
    case "multi-choice":
      return new Set(field.options.slice(0, 2).map((o) => o.value));
    default:
      return undefined;
  }
}

function isVisible(field, answers) {
  return !field.showIf || answers[field.showIf.field] === field.showIf.equals;
}

function checkboxState(form, name) {
  const v = form.getCheckBox(name).acroField.dict.get(PDFName.of("V"));
  return v ? String(v).replace(/^\//, "") : "Off";
}

for (const key of ["mdph", "logement", "sante-solidaire"]) {
  test(`assistant ${key} : le PDF généré contient les réponses, et elles sont effacées de l'appareil`, async () => {
    const site = await loadSite({ hash: `#/assistant/${key}`, withPdfLib: true });
    const { wizardState, WIZARD_REGISTRY, renderWizardStep } = site.app;
    const wizard = WIZARD_REGISTRY[key];
    assert.equal(site.activeView(), "view-cerfa-wizard");

    // Remplit toutes les questions (en passant par l'état de l'assistant).
    const answers = {};
    wizard.steps.forEach((step) =>
      step.fields.forEach((f) => {
        const v = dummyValue(f);
        if (v !== undefined) answers[f.id] = v;
      })
    );
    Object.assign(wizardState.answers, answers);
    wizardState.currentStep = wizard.steps.length; // étape de vérification
    renderWizardStep();
    assert.ok(site.w.localStorage.getItem("2gether-wizard-progress-v1").includes(key), "progression sauvegardée");

    const genBtn = [...site.$$("#wizard-content button")].find((b) => /Générer/.test(b.textContent));
    await site.click(genBtn);
    await waitFor(() => site.w.__downloads.length === 1 && /téléchargé/.test(genBtn.textContent));

    const progress = JSON.parse(site.w.localStorage.getItem("2gether-wizard-progress-v1") || "{}");
    assert.equal(progress[key], undefined, "réponses effacées de l'appareil après génération");

    const bytes = await site.readBlob(site.w.__downloads[0]);
    const form = (await PDFDocument.load(bytes)).getForm();
    let checked = 0;

    for (const step of wizard.steps) {
      for (const f of step.fields) {
        if (!isVisible(f, answers)) continue;
        const v = answers[f.id];
        if (f.type === "text") {
          const tf = form.getTextField(f.pdf);
          const max = tf.getMaxLength();
          assert.equal(tf.getText(), max ? v.slice(0, max) : v, `${key} / ${f.id}`);
        } else if (f.type === "date3") {
          assert.equal(form.getTextField(f.pdfJour).getText(), "05", `${key} / ${f.id} (jour)`);
          assert.equal(form.getTextField(f.pdfMois).getText(), "07", `${key} / ${f.id} (mois)`);
          assert.equal(form.getTextField(f.pdfAnnee).getText(), "2001", `${key} / ${f.id} (année)`);
        } else if (f.type === "date-combined") {
          assert.equal(form.getTextField(f.pdf).getText(), "05072001", `${key} / ${f.id}`);
        } else if (f.type === "postal5") {
          f.pdf.forEach((name, i) => assert.equal(form.getTextField(name).getText(), "34070"[i], `${key} / ${f.id}[${i}]`));
        } else if (f.type === "single-choice" || f.type === "multi-choice") {
          const selected = f.type === "single-choice" ? new Set([v]) : v;
          for (const opt of f.options) {
            if (!opt.pdf || !selected.has(opt.value)) continue;
            const state = checkboxState(form, opt.pdf);
            if (opt.pdfState) assert.equal(state, opt.pdfState, `${key} / ${f.id} = ${opt.value}`);
            else assert.notEqual(state, "Off", `${key} / ${f.id} = ${opt.value} devrait être coché`);
            checked++;
          }
        }
      }
    }
    (wizard.fixedChecks || []).forEach((name) => assert.notEqual(checkboxState(form, name), "Off", `${key} / case fixe ${name}`));
    assert.ok(checked > 0, "au moins une case cochée vérifiée");

    // Vérifications indépendantes de la config (bugs déjà rencontrés) :
    // RSA1 regroupe deux cases, "/OUI" = « A demandé le RSA » et "/NON" =
    // « Bénéficie déjà du RSA » ; l'assistant demande ce que tu touches DÉJÀ.
    if (key === "sante-solidaire" && answers.prestations && answers.prestations.has("rsa")) {
      assert.equal(checkboxState(form, "RSA1"), "NON", "RSA : c'est « Bénéficie déjà du RSA » qui doit être coché");
    }
    site.close();
  });
}
