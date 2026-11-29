/**
 * Charge le vrai site (index.html + scripts de js/) dans un navigateur simulé
 * (jsdom), sans serveur ni réseau : le CSV du Google Sheet et les PDF Cerfa
 * sont fournis par le test.
 */
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");

const ROOT = path.join(__dirname, "..", "..");

const DEFAULT_CSV = [
  '"Nom de la structure / Organisme","Thématiques principales","Public cible","Échelle / Zone géographique","Contacts","Descriptif & Modalités","Gestion interne"',
  'Asso Logement,"Logement, Aide financière",Jeunes 18-25 ans,Nationale,https://logement.example,Aide à trouver un logement,"Statut de vérification : Vérifié"',
  'Écoute Jeunes,"Santé mentale, Écoute",Tout public,Hérault,0102030405,Ligne d\'écoute,"Statut de vérification : À vérifier"',
].join("\n");

// Ordre de chargement réel : celui des <script src="js/..."> de index.html.
function siteScripts() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  return [...html.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map((m) => m[1]);
}

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

async function waitFor(check, { timeout = 15000, interval = 20 } = {}) {
  const start = Date.now();
  for (;;) {
    const value = check();
    if (value) return value;
    if (Date.now() - start > timeout) throw new Error("waitFor: délai dépassé");
    await tick(interval);
  }
}

/**
 * @param {object} opts
 * @param {string} [opts.hash]   adresse de départ (ex: "#/demarches/garantie-visale")
 * @param {string} [opts.csv]    contenu du Google Sheet simulé
 * @param {boolean} [opts.holdCsv] si vrai, le CSV n'arrive qu'à l'appel de releaseCsv()
 * @param {boolean} [opts.withPdfLib] charge pdf-lib (assistants Cerfa)
 */
async function loadSite({ hash = "", csv = DEFAULT_CSV, holdCsv = false, withPdfLib = false } = {}) {
  const html = fs
    .readFileSync(path.join(ROOT, "index.html"), "utf8")
    .replace(/<script defer src="https:[^>]*><\/script>/, ""); // pas de statistiques en test

  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (err) => {
    // jsdom ne sait pas "naviguer" vers un fichier téléchargé : bruit attendu.
    if (!/Not implemented: navigation/.test(err.message)) console.error(err);
  });

  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "https://ressources.2gether-asso.fr/" + hash,
    pretendToBeVisual: true,
    virtualConsole,
  });
  const w = dom.window;

  // --- Bouchons des API navigateur absentes de jsdom (présentes dans tout navigateur) ---
  w.TextEncoder = TextEncoder;
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  w.__confirmAnswer = true;
  w.confirm = () => w.__confirmAnswer;
  w.alert = () => {};
  w.prompt = () => null;
  w.__printCount = 0;
  w.print = () => {
    w.__printCount++;
    w.__printBodyClass = w.document.body.className;
  };
  w.__clipboard = null;
  Object.defineProperty(w.navigator, "clipboard", {
    value: { writeText: async (t) => (w.__clipboard = t) },
    configurable: true,
  });
  w.__downloads = [];
  w.URL.createObjectURL = (blob) => {
    w.__downloads.push(blob);
    return "blob:test";
  };
  w.URL.revokeObjectURL = () => {};

  // --- Réseau simulé ---
  let releaseCsv;
  const csvGate = holdCsv ? new Promise((r) => (releaseCsv = r)) : Promise.resolve();
  w.fetch = async (url) => {
    const u = String(url);
    if (u.includes("assets/cerfa/")) {
      const bytes = fs.readFileSync(path.join(ROOT, u));
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => {
          const ab = new w.ArrayBuffer(bytes.length); // ArrayBuffer du "navigateur" (autre realm que Node)
          new w.Uint8Array(ab).set(bytes);
          return ab;
        },
      };
    }
    await csvGate;
    return { ok: true, status: 200, text: async () => csv };
  };

  if (withPdfLib) w.eval(fs.readFileSync(path.join(ROOT, "js/vendor/pdf-lib.min.js"), "utf8"));

  // Les scripts du site partagent une même portée globale (comme dans un vrai
  // navigateur) : on les évalue ensemble. "Quitter rapidement" est détourné
  // pour que le test puisse vérifier où il aurait envoyé la personne.
  const code = siteScripts()
    .map((src) => fs.readFileSync(path.join(ROOT, src), "utf8"))
    .join("\n;\n")
    .replace("window.location.replace(", "window.__quickExitTo(");
  w.__quickExitTo = (url) => (w.__exitedTo = url);
  w.eval(
    code +
      "\n;window.__app = { state, wizardState, WIZARD_REGISTRY, DEMARCHES, QUESTIONS, renderWizardStep, navigate };"
  );

  // jsdom émet lui-même DOMContentLoaded après l'analyse de la page : on
  // l'attend plutôt que de le déclencher (sinon init() tournerait deux fois).
  if (w.document.readyState === "loading") {
    await new Promise((r) => w.document.addEventListener("DOMContentLoaded", r, { once: true }));
  } else {
    w.document.dispatchEvent(new w.Event("DOMContentLoaded"));
  }
  await tick();

  const $ = (sel) => w.document.querySelector(sel);
  const $$ = (sel) => [...w.document.querySelectorAll(sel)];
  return {
    dom,
    w,
    $,
    $$,
    app: w.__app,
    releaseCsv: () => releaseCsv && releaseCsv(),
    /** Contenu d'un fichier "téléchargé" par le site (Blob jsdom → octets). */
    readBlob(blob) {
      return new Promise((resolve, reject) => {
        const reader = new w.FileReader();
        reader.onload = () => resolve(new Uint8Array(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(blob);
      });
    },
    async readBlobText(blob) {
      return Buffer.from(await this.readBlob(blob)).toString("utf8");
    },
    activeView: () => $(".view.active").id,
    /** Navigue puis laisse le temps à "hashchange" d'être traité. */
    async go(hash) {
      w.location.hash = hash;
      await tick(5);
    },
    async click(elOrSel) {
      const node = typeof elOrSel === "string" ? $(elOrSel) : elOrSel;
      if (!node) throw new Error("Élément introuvable : " + elOrSel);
      node.click();
      await tick(5);
    },
    close: () => w.close(),
  };
}

module.exports = { loadSite, waitFor, tick, ROOT, DEFAULT_CSV };
