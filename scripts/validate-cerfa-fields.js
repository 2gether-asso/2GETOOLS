#!/usr/bin/env node
/**
 * Vérifie que chaque nom de champ référencé dans les assistants (js/*-form.js)
 * existe bien dans le vrai PDF officiel correspondant, avec le bon type
 * (case à cocher vs champ texte). Sert de garde-fou si le formulaire officiel
 * est mis à jour par l'administration (les noms de champs peuvent changer).
 *
 * Usage : node scripts/validate-cerfa-fields.js
 */
const fs = require("fs");
const path = require("path");
const { PDFDocument } = require("pdf-lib");

const ROOT = path.join(__dirname, "..");

const WIZARDS = [
  require(path.join(ROOT, "js/mdph-form.js")),
  require(path.join(ROOT, "js/logement-form.js")),
  require(path.join(ROOT, "js/sante-solidaire-form.js")),
];

function collectReferencedFields(wizard) {
  const referenced = [];
  const collect = (name) => {
    if (name) referenced.push(name);
  };
  wizard.steps.forEach((step) => {
    step.fields.forEach((field) => {
      if (field.type === "text" || field.type === "date-combined") collect(field.pdf);
      else if (field.type === "date3") {
        collect(field.pdfJour);
        collect(field.pdfMois);
        collect(field.pdfAnnee);
      } else if (field.type === "postal5") field.pdf.forEach(collect);
      else if (field.type === "single-choice" || field.type === "multi-choice") {
        field.options.forEach((o) => collect(o.pdf));
      }
    });
  });
  (wizard.fixedChecks || []).forEach(collect);
  if (wizard.fixedDateField) {
    collect(wizard.fixedDateField.pdfJour);
    collect(wizard.fixedDateField.pdfMois);
    collect(wizard.fixedDateField.pdfAnnee);
  }
  if (wizard.fixedSingleDateField) collect(wizard.fixedSingleDateField.pdf);
  return referenced;
}

// Cases à cocher référencées, avec la valeur visée ("pdfState") si précisée.
function collectCheckboxRefs(wizard) {
  const refs = [];
  wizard.steps.forEach((s) =>
    s.fields.forEach((f) => {
      if (f.type === "single-choice" || f.type === "multi-choice") {
        f.options.forEach((o) => o.pdf && refs.push({ name: o.pdf, state: o.pdfState || null }));
      }
    })
  );
  (wizard.fixedChecks || []).forEach((name) => refs.push({ name, state: null }));
  return refs;
}

function fieldIsCheckboxRef(wizard, name) {
  const inOptions = wizard.steps.some((s) =>
    s.fields.some(
      (f) => (f.type === "single-choice" || f.type === "multi-choice") && f.options.some((o) => o.pdf === name)
    )
  );
  return inOptions || (wizard.fixedChecks || []).includes(name);
}

async function main() {
  let hasError = false;

  for (const wizard of WIZARDS) {
    const pdfPath = path.join(ROOT, wizard.cerfaFile);
    if (!fs.existsSync(pdfPath)) {
      console.error(`FAIL [${wizard.id}] PDF introuvable : ${wizard.cerfaFile}`);
      hasError = true;
      continue;
    }

    const bytes = fs.readFileSync(pdfPath);
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const form = doc.getForm();
    const allNames = new Set(form.getFields().map((f) => f.getName()));
    const referenced = collectReferencedFields(wizard);

    const missing = referenced.filter((n) => !allNames.has(n));
    const wrongType = referenced.filter(
      (n) => allNames.has(n) && fieldIsCheckboxRef(wizard, n) && form.getField(n).constructor.name !== "PDFCheckBox"
    );

    // Certaines "cases" du Cerfa regroupent plusieurs cases visibles sous un même
    // nom, chacune avec sa propre valeur (ex: RSA1 = "/OUI" pour « A demandé le
    // RSA », "/NON" pour « Bénéficie déjà du RSA »). Sans "pdfState", c'est la
    // première valeur qui serait cochée, peut-être la mauvaise colonne.
    const badStates = [];
    collectCheckboxRefs(wizard).forEach(({ name, state }) => {
      if (!allNames.has(name) || form.getField(name).constructor.name !== "PDFCheckBox") return;
      const onValues = [
        ...new Set(form.getCheckBox(name).acroField.getWidgets().map((w) => String(w.getOnValue()).replace(/^\//, ""))),
      ];
      if (state && !onValues.includes(state)) {
        badStates.push(`${JSON.stringify(name)} : valeur "${state}" inexistante (valeurs possibles : ${onValues.join(", ")})`);
      } else if (!state && onValues.length > 1) {
        badStates.push(`${JSON.stringify(name)} : plusieurs valeurs possibles (${onValues.join(", ")}), préciser "pdfState"`);
      }
    });

    if (missing.length || wrongType.length || badStates.length) {
      hasError = true;
      console.error(
        `FAIL [${wizard.id}] ${missing.length} champ(s) manquant(s), ${wrongType.length} type(s) incorrect(s), ${badStates.length} case(s) ambiguë(s)`
      );
      missing.forEach((m) => console.error(`  - manquant dans le PDF : ${JSON.stringify(m)}`));
      wrongType.forEach((m) => console.error(`  - type inattendu (pas une case à cocher) : ${JSON.stringify(m)}`));
      badStates.forEach((m) => console.error(`  - case ambiguë : ${m}`));
    } else {
      console.log(`OK   [${wizard.id}] ${referenced.length} champs vérifiés contre ${wizard.cerfaFile}`);
    }
  }

  if (hasError) {
    console.error("\nUn ou plusieurs assistants référencent des champs introuvables/incorrects.");
    console.error("Le formulaire officiel a probablement changé — voir README.md pour la marche à suivre.");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("ERREUR", err);
  process.exit(1);
});
