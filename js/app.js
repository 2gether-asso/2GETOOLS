// URL d'export CSV du Google Sheet public (voir README.md pour la structure attendue).
const CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQA4wRnXoh-bjGzLPdDXByPlgN9bsDpwYFrhcIqOtKN7oWwm7iFWZZQbBNmvKUSXfZQn3kwq_jTH9dZ/pub?gid=0&single=true&output=csv";

const HEADERS = {
  nom: "Nom de la structure / Organisme",
  themes: "Thématiques principales",
  public: "Public cible",
  zone: "Échelle / Zone géographique",
  contacts: "Contacts",
  descriptif: "Descriptif & Modalités",
  // "Gestion interne" n'est JAMAIS affiché tel quel (usage interne à l'association :
  // référent, notes...). Seuls le statut et la date de vérification en sont extraits,
  // pour un petit badge de confiance sur la fiche — voir extractVerification().
  gestionInterne: "Gestion interne",
};

// Isole "Statut de vérification" et "Date de dernière vérification" du texte libre
// "Gestion interne", sans jamais exposer le reste (ex: contact référent interne).
function extractVerification(text) {
  if (!text) return { status: null, date: null };
  const statusMatch = text.match(/Statut de vérification\s*:\s*([^\n]+)/i);
  const dateMatch = text.match(/Date de dernière vérification\s*:\s*([^\n]+)/i);
  return {
    status: statusMatch ? statusMatch[1].trim() : null,
    date: dateMatch ? dateMatch[1].trim() : null,
  };
}

// ---------- Parseur CSV (RFC4180 : gère guillemets, virgules et retours à la ligne dans un champ) ----------
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
      continue;
    }
    if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\r") {
      // ignoré, le \n qui suit termine la ligne
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || (r[0] || "").trim() !== "");
}

// ---------- Matching flou des thématiques (accents/casse/synonymes tolérés) ----------
function normalize(str) {
  return (str || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const STOPWORDS = new Set(["de", "du", "des", "et", "la", "le", "les", "en", "a", "au", "aux", "vie"]);

// Découpe un champ libre séparé par virgules ("Tout public, Jeunes 15-25 ans, etc.")
// en tags individuels (thématiques, Public cible, Zone géographique...).
// Ignore les virgules à l'intérieur de parenthèses ("addictions (produits, jeux...)"
// reste un seul tag) et à l'intérieur de guillemets ("Genre, orientation & vie
// affective" utilisé pour désambiguïser une thématique qui contient elle-même une
// virgule) : une simple regex casserait ces deux cas sur du texte libre réel.
function splitTags(text) {
  const tokens = [];
  let current = "";
  let depth = 0;
  let inQuotes = false;
  for (const c of text || "") {
    if (c === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && c === "(") depth++;
    if (!inQuotes && c === ")") depth = Math.max(0, depth - 1);
    if ((c === "," || c === ";") && !inQuotes && depth === 0) {
      tokens.push(current.trim());
      current = "";
    } else {
      current += c;
    }
  }
  tokens.push(current.trim());
  return tokens.filter(Boolean);
}

// Pour les puces de filtre uniquement (pas l'affichage ni la recherche) : un tag
// se terminant par une précision entre parenthèses ("Nationale (3114)") devient
// "Nationale" pour se regrouper avec les autres ressources nationales, plutôt que
// de rester une puce à usage unique.
function cleanFilterTag(tag) {
  return tag.replace(/\s*\([^)]*\)\s*$/, "").trim();
}

function matchTheme(token) {
  const normToken = normalize(token);
  if (!normToken) return null;

  let theme = THEMES.find((t) => normalize(t.label) === normToken);
  if (theme) return theme;

  theme = THEMES.find((t) => (t.aliases || []).some((a) => normalize(a) === normToken));
  if (theme) return theme;

  theme = THEMES.find((t) => {
    const normLabel = normalize(t.label);
    return normLabel.includes(normToken) || normToken.includes(normLabel);
  });
  if (theme) return theme;

  theme = THEMES.find((t) =>
    (t.aliases || []).some((a) => {
      const na = normalize(a);
      return na.includes(normToken) || normToken.includes(na);
    })
  );
  if (theme) return theme;

  const tokenWords = normToken.split(" ").filter((w) => w.length > 2 && !STOPWORDS.has(w));
  theme = THEMES.find((t) => {
    const labelWords = normalize(t.label).split(" ").filter((w) => w.length > 2 && !STOPWORDS.has(w));
    return tokenWords.some((w) => labelWords.includes(w));
  });
  return theme || null;
}

function themeById(id) {
  return THEMES.find((t) => t.id === id);
}

// ---------- Chargement + normalisation des ressources ----------
async function loadResources() {
  const res = await fetch(CSV_URL, { cache: "no-store" });
  if (!res.ok) throw new Error("Réponse réseau invalide (" + res.status + ")");
  const text = await res.text();
  const rows = parseCSV(text);
  if (rows.length < 2) return [];

  const header = rows[0].map((h) => h.trim());
  const idx = Object.fromEntries(Object.entries(HEADERS).map(([key, label]) => [key, header.indexOf(label)]));

  const resources = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.every((c) => !c || !c.trim())) continue;

    const nom = (r[idx.nom] || "").trim();
    // Ignore la ligne d'exemple/gabarit du Sheet ("Ex: Planning Familial 34...")
    if (!nom || /^ex\s*[:.]/i.test(nom)) continue;

    const rawThemes = splitTags(r[idx.themes] || "");
    const themeIds = new Set();
    rawThemes.forEach((t) => {
      const m = matchTheme(t);
      if (m) themeIds.add(m.id);
    });

    resources.push({
      nom,
      rawThemes,
      themeIds: [...themeIds],
      public: (r[idx.public] || "").trim(),
      zone: (r[idx.zone] || "").trim(),
      contacts: (r[idx.contacts] || "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      descriptif: (r[idx.descriptif] || "").trim(),
      verification: extractVerification(r[idx.gestionInterne] || ""),
    });
  }
  return resources;
}

// ---------- État de l'application ----------
const state = {
  resources: [],
  loadError: null,
  quizAnswers: {}, // { questionId: Set(optionIndex) }
  currentQuestion: 0,
  quizStarted: false,
  quizDone: false,
  browseActiveThemes: new Set(),
  browseActivePublics: new Set(),
  browseActiveZones: new Set(),
  browseMoreFiltersOpen: false,
  browseSearch: "",
  demarchesActiveThemes: new Set(),
  demarchesSearch: "",
  demarcheFocusId: null, // fiche ouverte via un lien direct #/demarches/<id>
  checklist: {}, // { demarcheId: { docIndex: true } }, persisté en localStorage
};

// ---------- Checklist des démarches (stockée uniquement dans le navigateur) ----------
const CHECKLIST_STORAGE_KEY = "2gether-checklist-v1";

function loadChecklist() {
  try {
    return JSON.parse(localStorage.getItem(CHECKLIST_STORAGE_KEY)) || {};
  } catch (err) {
    return {};
  }
}

function saveChecklist() {
  try {
    localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(state.checklist));
  } catch (err) {
    // Stockage indisponible (navigation privée, quota...) : on continue sans persister.
  }
}

function isDocChecked(demarcheId, index) {
  return !!(state.checklist[demarcheId] && state.checklist[demarcheId][index]);
}

function toggleDoc(demarcheId, index) {
  if (!state.checklist[demarcheId]) state.checklist[demarcheId] = {};
  state.checklist[demarcheId][index] = !state.checklist[demarcheId][index];
  saveChecklist();
}

function countChecked(demarche) {
  return demarche.documents.filter((_, i) => isDocChecked(demarche.id, i)).length;
}

function resetChecklist(demarcheId) {
  delete state.checklist[demarcheId];
  saveChecklist();
}

// ---------- Utilitaires de rendu ----------
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  (Array.isArray(children) ? children : [children]).forEach((c) => {
    if (c === null || c === undefined) return;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  });
  return node;
}

// Reconnaît une ligne de contact qu'elle soit "brute" (juste une URL/un email/
// un téléphone) ou préfixée d'un label ("Site Web : https://...", "Discord : ...").
function linkifyContact(line) {
  const emailRe = /^[\w.+-]+@[\w-]+\.[a-z.]{2,}$/i;
  const urlRe = /^(https?:\/\/|www\.)\S+$/i;
  const phoneRe = /^(\+?\d[\d .-]{5,}\d)$/;

  const detect = (value) => {
    if (emailRe.test(value)) return "email";
    if (urlRe.test(value)) return "url";
    if (phoneRe.test(value)) return "phone";
    return null;
  };

  const build = (value, kind) => {
    if (kind === "email") return el("a", { href: "mailto:" + value }, "✉️ " + value);
    if (kind === "url") {
      const href = value.startsWith("http") ? value : "https://" + value;
      return el("a", { href, target: "_blank", rel: "noopener" }, "🔗 " + value);
    }
    return el("a", { href: "tel:" + value.replace(/[ .-]/g, "") }, "📞 " + value);
  };

  const trimmed = line.trim();
  const wholeKind = detect(trimmed);
  if (wholeKind) return build(trimmed, wholeKind);

  const labelMatch = line.match(/^(.{1,40}?):\s*(\S.*)$/);
  if (labelMatch) {
    const label = labelMatch[1].trim();
    const value = labelMatch[2].trim();
    const kind = detect(value);
    if (kind) return el("span", {}, [label + " : ", build(value, kind)]);
  }

  return el("span", {}, "📍 " + line);
}

// Rend le texte libre "praticable" : liens cliquables au fil du texte,
// et les lignes commençant par "-"/"•" deviennent une vraie liste.
// Les lignes de commentaire qui suivent une puce restent rattachées à
// celle-ci (cas fréquent : "- Titre : url" puis une ligne d'explication).
function linkifyText(line) {
  const urlRe = /(https?:\/\/[^\s]+)/g;
  const nodes = [];
  let lastIndex = 0;
  let match;
  while ((match = urlRe.exec(line))) {
    if (match.index > lastIndex) nodes.push(document.createTextNode(line.slice(lastIndex, match.index)));
    let url = match[0];
    const trailing = url.match(/[.,;:!?)\]]+$/);
    let trailingPunct = "";
    if (trailing) {
      trailingPunct = trailing[0];
      url = url.slice(0, -trailingPunct.length);
    }
    nodes.push(el("a", { href: url, target: "_blank", rel: "noopener" }, url));
    if (trailingPunct) nodes.push(document.createTextNode(trailingPunct));
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < line.length) nodes.push(document.createTextNode(line.slice(lastIndex)));
  return nodes.length ? nodes : [document.createTextNode(line)];
}

function renderRichText(text) {
  const frag = document.createDocumentFragment();
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  let currentList = null;
  let currentLi = null;

  lines.forEach((line) => {
    const isBullet = /^[-•]\s+/.test(line);
    if (isBullet) {
      const content = line.replace(/^[-•]\s+/, "");
      if (!currentList) {
        currentList = el("ul", { class: "rich-list" });
        frag.appendChild(currentList);
      }
      currentLi = el("li", {}, linkifyText(content));
      currentList.appendChild(currentLi);
    } else if (currentLi) {
      // Ligne de commentaire rattachée à la puce précédente.
      currentLi.appendChild(el("br"));
      linkifyText(line).forEach((n) => currentLi.appendChild(n));
    } else {
      currentList = null;
      currentLi = null;
      frag.appendChild(el("p", {}, linkifyText(line)));
    }
  });
  return frag;
}

const LONG_TEXT_THRESHOLD = 320;

function descriptifBlock(text) {
  const isLong = text.length > LONG_TEXT_THRESHOLD;
  const wrap = el("div", { class: "descriptif" + (isLong ? " collapsed" : "") });
  wrap.appendChild(renderRichText(text));

  const fragChildren = [wrap];
  if (isLong) {
    const toggle = el(
      "button",
      {
        type: "button",
        class: "descriptif-toggle",
        "aria-expanded": "false",
        onclick: () => {
          const collapsed = wrap.classList.toggle("collapsed");
          toggle.textContent = collapsed ? "Lire plus ▾" : "Réduire ▴";
          toggle.setAttribute("aria-expanded", String(!collapsed));
        },
      },
      "Lire plus ▾"
    );
    fragChildren.push(toggle);
  }
  return fragChildren;
}

function themeChip(id) {
  const t = themeById(id);
  if (!t) return null;
  return el("span", { class: "chip" }, `${t.icon} ${t.label}`);
}

function verificationBadge(verification) {
  const status = (verification && verification.status) || "";
  if (!status) return null;
  const dateSuffix = verification.date ? ` le ${verification.date}` : "";
  if (/vérifié/i.test(status) && !/à\s*(re)?v[ée]rifier|mettre à jour/i.test(status)) {
    return el("span", { class: "chip chip-verified" }, `✅ Vérifié${dateSuffix}`);
  }
  return el("span", { class: "chip chip-unverified" }, `🕓 ${status}`);
}

function resourceCard(resource) {
  const children = [el("h3", {}, resource.nom)];

  const badge = verificationBadge(resource.verification);
  if (badge) children.push(badge);

  const chipsWrap = el("div", { class: "chips" });
  if (resource.themeIds.length) {
    resource.themeIds.forEach((id) => chipsWrap.appendChild(themeChip(id)));
  } else if (resource.rawThemes.length) {
    resource.rawThemes.forEach((t) => chipsWrap.appendChild(el("span", { class: "chip chip-muted" }, t)));
  }
  if (chipsWrap.children.length) children.push(chipsWrap);

  if (resource.descriptif) children.push(...descriptifBlock(resource.descriptif));
  if (resource.public) children.push(el("p", { class: "meta" }, [el("strong", {}, "Public : "), resource.public]));
  if (resource.zone) children.push(el("p", { class: "meta" }, [el("strong", {}, "Zone : "), resource.zone]));

  if (resource.contacts.length) {
    const ul = el(
      "ul",
      { class: "contacts" },
      resource.contacts.map((line) => el("li", {}, linkifyContact(line)))
    );
    children.push(ul);
  }

  return el("article", { class: "resource-card" }, children);
}

// Une même démarche peut apparaître plusieurs fois sur une page (résultats du
// questionnaire : une fois par thématique liée) : chaque carte reçoit un
// suffixe unique pour que les <label for> ciblent bien SA case à cocher.
let demarcheCardCounter = 0;

// expanded : fiche dépliée d'emblée (lien direct vers une démarche).
function demarcheCard(demarche, { expanded = false } = {}) {
  const cardUid = ++demarcheCardCounter;
  const children = [el("h3", {}, demarche.title)];
  // Détails (formulaire, checklist, conseils, actions) : repliés par défaut pour
  // que la liste reste lisible ; le résumé et la progression restent visibles.
  const bodyId = `demarche-body-${demarche.id}-${cardUid}`;
  const body = el("div", { class: "demarche-body", id: bodyId });
  if (!expanded) body.hidden = true;

  const chipsWrap = el("div", { class: "chips" });
  demarche.themeIds.forEach((id) => {
    const chip = themeChip(id);
    if (chip) chipsWrap.appendChild(chip);
  });
  if (chipsWrap.children.length) children.push(chipsWrap);

  if (demarche.summary) children.push(el("p", { class: "meta" }, glossify(demarche.summary)));

  if (WIZARD_REGISTRY[demarche.wizard]) {
    chipsWrap.appendChild(el("span", { class: "chip chip-wizard" }, "✨ Formulaire pré-rempli"));
    if (!children.includes(chipsWrap)) children.splice(1, 0, chipsWrap);
    body.appendChild(
      el(
        "button",
        { type: "button", class: "btn btn-primary wizard-cta", "data-route": `#/assistant/${demarche.wizard}` },
        "✨ Remplir mon dossier avec l'assistant"
      )
    );
  }

  if (demarche.officialLink) {
    body.appendChild(
      el(
        "a",
        { class: "btn btn-ghost official-link", href: demarche.officialLink.url, target: "_blank", rel: "noopener" },
        `${demarche.officialLink.label} ↗`
      )
    );
  }

  const total = demarche.documents.length;
  const progressFill = el("div", { class: "progress-fill" });
  const progressLabel = el("p", { class: "checklist-label" });
  const resetBtn = el(
    "button",
    {
      type: "button",
      class: "checklist-reset",
      onclick: () => {
        if (countChecked(demarche) === 0) return;
        if (!window.confirm("Réinitialiser ta checklist pour cette démarche ?")) return;
        resetChecklist(demarche.id);
        list.querySelectorAll("input[type=checkbox]").forEach((cb) => {
          cb.checked = false;
          cb.closest("li").classList.remove("checked");
        });
        updateProgress();
      },
    },
    "↺ Réinitialiser"
  );
  const progressTrack = el("div", { class: "progress-track" }, progressFill);
  const updateProgress = () => {
    const count = countChecked(demarche);
    progressFill.style.width = total ? `${(count / total) * 100}%` : "0%";
    // Rien de coché : un simple « X documents à préparer », sans barre vide.
    progressTrack.hidden = count === 0;
    progressLabel.textContent =
      count === 0 ? `📄 ${total} document${total > 1 ? "s" : ""} à préparer` : `${count} / ${total} documents prêts`;
    resetBtn.hidden = count === 0;
  };
  updateProgress();
  children.push(
    el("div", { class: "checklist-progress" }, [
      progressTrack,
      el("div", { class: "checklist-progress-row" }, [progressLabel, resetBtn]),
    ])
  );

  const toggle = el(
    "button",
    {
      type: "button",
      class: "demarche-toggle",
      "aria-expanded": String(expanded),
      "aria-controls": bodyId,
      onclick: () => {
        body.hidden = !body.hidden;
        toggle.setAttribute("aria-expanded", String(!body.hidden));
        toggle.textContent = body.hidden ? "Voir les documents et le formulaire ▾" : "Masquer le détail ▴";
      },
    },
    expanded ? "Masquer le détail ▴" : "Voir les documents et le formulaire ▾"
  );
  children.push(toggle);
  children.push(body);

  const list = el("ul", { class: "checklist" });
  demarche.documents.forEach((doc, i) => {
    const checkboxId = `check-${demarche.id}-${cardUid}-${i}`;
    const checkbox = el("input", { type: "checkbox", id: checkboxId });
    checkbox.checked = isDocChecked(demarche.id, i);
    const label = el("label", { for: checkboxId }, doc);
    const li = el("li", { class: checkbox.checked ? "checked" : "" }, [checkbox, label]);
    checkbox.addEventListener("change", () => {
      toggleDoc(demarche.id, i);
      li.classList.toggle("checked", isDocChecked(demarche.id, i));
      updateProgress();
    });
    list.appendChild(li);
  });
  body.appendChild(el("p", { class: "checklist-title" }, "📄 Documents à préparer (coche-les au fur et à mesure) :"));
  body.appendChild(list);

  if (demarche.tips) body.appendChild(el("p", { class: "tips" }, ["💡 ", ...glossify(demarche.tips)]));

  const card = el("article", { class: "resource-card demarche-card", "data-demarche-id": demarche.id }, children);
  body.appendChild(demarcheActions(demarche, card));
  return card;
}

// ---------- Actions d'une fiche démarche : partager, imprimer, rappel ----------
function demarcheUrl(id) {
  return `${location.origin}${location.pathname}#/demarches/${encodeURIComponent(id)}`;
}

function demarcheActions(demarche, card) {
  const feedback = el("p", { class: "card-actions-feedback", role: "status" });
  const row = el("div", { class: "card-actions" });

  row.appendChild(
    el(
      "button",
      {
        type: "button",
        class: "btn-chip",
        onclick: async () => {
          const url = demarcheUrl(demarche.id);
          try {
            if (navigator.share) {
              await navigator.share({ title: demarche.title, url });
              return;
            }
            await navigator.clipboard.writeText(url);
            feedback.textContent = "Lien copié ! Tu peux le coller dans un message.";
          } catch (err) {
            if (err && err.name === "AbortError") return; // partage annulé par la personne
            window.prompt("Copie ce lien :", url);
          }
        },
      },
      "🔗 Partager"
    )
  );
  row.appendChild(el("button", { type: "button", class: "btn-chip", onclick: () => printElement(card) }, "🖨️ Imprimer la checklist"));
  if (demarche.reminder) reminderControls(demarche, feedback).forEach((n) => row.appendChild(n));

  return el("div", { class: "card-actions-wrap" }, [row, feedback]);
}

let reminderUid = 0;

function toInputDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function reminderControls(demarche, feedback) {
  const r = demarche.reminder;
  const url = demarcheUrl(demarche.id);
  const create = (start) => {
    const date = reminderDate(r, start);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (date < today) {
      feedback.textContent = "Avec cette date, le moment de renouveler est déjà passé : fais la démarche dès maintenant !";
      return false;
    }
    downloadIcs(
      `rappel-${demarche.id}.ics`,
      buildIcs({ title: r.title, description: `${r.description}\n\n${url}`, date, url, uid: `${demarche.id}-${toInputDate(date)}` })
    );
    const label = date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    feedback.textContent = `Rappel prévu le ${label} : ouvre le fichier téléchargé pour l'ajouter à ton agenda.`;
    return true;
  };

  if (r.fixedDate) {
    return [el("button", { type: "button", class: "btn-chip", onclick: () => create(new Date()) }, "📅 Me le rappeler")];
  }

  const formId = `reminder-${demarche.id}-${++reminderUid}`;
  const input = el("input", { type: "date", id: `${formId}-date`, class: "reminder-date" });
  input.value = toInputDate(new Date());
  const form = el("div", { class: "reminder-form", id: formId, hidden: "" }, [
    el("label", { for: `${formId}-date` }, r.startLabel || "Date de départ"),
    input,
    el(
      "button",
      {
        type: "button",
        class: "btn btn-primary btn-small",
        onclick: () => {
          const start = input.value ? new Date(`${input.value}T12:00:00`) : new Date();
          if (create(start)) {
            form.hidden = true;
            toggle.setAttribute("aria-expanded", "false");
          }
        },
      },
      "Créer le rappel"
    ),
    el("p", { class: "hint" }, "Le rappel est créé sur ton appareil et s'ouvre dans ton agenda : rien n'est envoyé."),
  ]);
  const toggle = el(
    "button",
    {
      type: "button",
      class: "btn-chip",
      "aria-expanded": "false",
      "aria-controls": formId,
      onclick: () => {
        form.hidden = !form.hidden;
        toggle.setAttribute("aria-expanded", String(!form.hidden));
      },
    },
    "📅 Me rappeler de renouveler"
  );
  return [toggle, form];
}

// Imprime une seule carte (checklist d'une démarche) au lieu de toute la page.
function printElement(node) {
  document.body.classList.add("print-one");
  node.classList.add("print-target");
  const cleanup = () => {
    document.body.classList.remove("print-one");
    node.classList.remove("print-target");
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}

// ---------- Lexique : mots de l'administration cliquables ----------
let glossaryUid = 0;
const GLOSSARY_REGEX = (() => {
  if (typeof GLOSSARY === "undefined" || !GLOSSARY.length) return null;
  const forms = GLOSSARY.flatMap((g) => g.match).sort((a, b) => b.length - a.length);
  const escaped = forms.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`(^|[^\\p{L}\\p{N}])(${escaped.join("|")})(?![\\p{L}\\p{N}])`, "gu");
})();

function glossaryTerm(form, entry) {
  const id = `gloss-${++glossaryUid}`;
  const def = el("span", { class: "gloss-def", id, role: "note", hidden: "" }, `${entry.term} : ${entry.definition}`);
  const btn = el(
    "button",
    {
      type: "button",
      class: "gloss-term",
      "aria-expanded": "false",
      "aria-controls": id,
      title: "Voir la définition",
      onclick: () => {
        const open = def.hidden;
        def.hidden = !open;
        btn.setAttribute("aria-expanded", String(open));
      },
    },
    form
  );
  return [btn, def];
}

// Découpe un texte en nœuds, en rendant cliquable la 1re occurrence de chaque
// terme du lexique (une explication par terme et par bloc suffit).
function glossify(text) {
  if (!GLOSSARY_REGEX || !text) return [document.createTextNode(text || "")];
  const nodes = [];
  const seen = new Set();
  let last = 0;
  let m;
  GLOSSARY_REGEX.lastIndex = 0;
  while ((m = GLOSSARY_REGEX.exec(text))) {
    const start = m.index + m[1].length;
    const form = m[2];
    const entry = GLOSSARY.find((g) => g.match.includes(form));
    if (!entry || seen.has(entry.term)) continue;
    seen.add(entry.term);
    if (start > last) nodes.push(document.createTextNode(text.slice(last, start)));
    nodes.push(...glossaryTerm(form, entry));
    last = start + form.length;
  }
  if (last < text.length) nodes.push(document.createTextNode(text.slice(last)));
  return nodes;
}

function renderGlossaryList() {
  const wrap = document.getElementById("glossary-list");
  if (!wrap || wrap.childElementCount || typeof GLOSSARY === "undefined") return;
  const dl = el("dl", { class: "glossary-dl" });
  [...GLOSSARY]
    .sort((a, b) => a.term.localeCompare(b.term, "fr"))
    .forEach((g) => {
      dl.appendChild(el("dt", {}, g.term));
      dl.appendChild(el("dd", {}, g.definition));
    });
  wrap.appendChild(
    el("details", { class: "glossary" }, [el("summary", {}, "📖 Lexique : les mots de l'administration expliqués"), dl])
  );
}

// ---------- Encarts : simulateur d'aides, lignes d'écoute, contact 2GETHER ----------
function simulatorCallout() {
  if (typeof AIDES_SIMULATOR === "undefined") return null;
  return el("div", { class: "callout" }, [
    el("p", {}, [
      el("strong", {}, "💡 Tu ne sais pas à quelles aides tu as droit ? "),
      "Le simulateur officiel de l'État en estime plus de 50 en une seule fois, en quelques minutes.",
    ]),
    el("a", { class: "btn btn-ghost", href: AIDES_SIMULATOR.url, target: "_blank", rel: "noopener" }, `${AIDES_SIMULATOR.label} ↗`),
  ]);
}

function supportLineItem(line) {
  const actions = [];
  if (line.phone) {
    actions.push(el("a", { class: "btn btn-primary btn-small", href: "tel:" + line.phone.replace(/\s/g, "") }, `📞 ${line.phone}`));
  }
  if (line.chat) {
    actions.push(el("a", { class: "btn btn-ghost btn-small", href: line.chat.url, target: "_blank", rel: "noopener" }, `💬 ${line.chat.label} ↗`));
  }
  return el("li", { class: "support-line" }, [
    el("p", { class: "support-line-name" }, [
      el("strong", {}, line.name),
      line.hours ? el("span", { class: "support-hours" }, ` · ${line.hours}`) : null,
    ]),
    el("p", { class: "support-line-desc" }, line.description),
    el("div", { class: "support-actions" }, actions),
  ]);
}

// Encart affiché en haut des résultats quand le questionnaire fait ressortir
// un besoin d'écoute, des violences, du harcèlement... (voir js/soutien.js).
function supportBox(themeIds) {
  if (typeof SUPPORT_LINES === "undefined") return null;
  if (!themeIds.some((t) => SUPPORT_TRIGGER_THEMES.includes(t))) return null;
  const lines = SUPPORT_LINES.filter((l) => l.themeIds.some((t) => themeIds.includes(t)));
  if (!lines.length) return null;
  return el("section", { class: "support-box", "aria-labelledby": "support-title" }, [
    el("h2", { id: "support-title" }, "💬 Besoin de parler à quelqu'un maintenant ?"),
    el(
      "p",
      {},
      "Ces lignes sont confidentielles et tenues par des personnes formées à l'écoute. Tu peux appeler ou écrire même si tu ne sais pas trop quoi dire."
    ),
    el("ul", { class: "support-lines" }, lines.map(supportLineItem)),
    el("p", { class: "support-emergency" }, [
      "En danger immédiat : appelle le ",
      el("a", { href: "tel:112" }, "112"),
      " ou envoie un SMS au ",
      el("a", { href: "sms:114" }, "114"),
      ".",
    ]),
  ]);
}

// Page #/ecoute : toutes les lignes d'écoute, accessibles sans passer par le
// questionnaire (quelqu'un qui va mal doit trouver de l'aide en un clic).
function renderEcoute() {
  const wrap = document.getElementById("ecoute-content");
  if (!wrap || wrap.childElementCount || typeof SUPPORT_LINES === "undefined") return;
  const groups = [
    { title: "Pour parler de ce qui ne va pas", themes: ["sante-mentale", "ecoute", "vie-sociale"] },
    { title: "Violences, harcèlement", themes: ["violences", "numerique"] },
    { title: "Identité, orientation", themes: ["genre-orientation"] },
    { title: "Alcool, drogues, écrans", themes: ["addictions"] },
  ];
  const shown = new Set();
  groups.forEach((g) => {
    const lines = SUPPORT_LINES.filter((l) => !shown.has(l.id) && l.themeIds.some((t) => g.themes.includes(t)));
    if (!lines.length) return;
    lines.forEach((l) => shown.add(l.id));
    wrap.appendChild(el("h2", { class: "ecoute-group-title" }, g.title));
    wrap.appendChild(el("ul", { class: "support-lines" }, lines.map(supportLineItem)));
  });
  wrap.appendChild(assoContactCard());
}

function assoContactCard() {
  const discord = typeof ASSO_CONTACT !== "undefined" ? ASSO_CONTACT.discordUrl : "https://discord.2gether-asso.fr";
  return el("section", { class: "contact-card" }, [
    el("h2", {}, "🤝 Envie d'en parler avec quelqu'un de 2GETHER ?"),
    el(
      "p",
      {},
      "Les référent·es de l'association peuvent t'aider à t'y retrouver, t'orienter vers la bonne structure ou t'aider à préparer une démarche. Écris-leur sur le Discord de l'asso."
    ),
    el("a", { class: "btn btn-primary", href: discord, target: "_blank", rel: "noopener" }, "Contacter un·e référent·e sur Discord ↗"),
    el("p", { class: "hint" }, "Les référent·es sont bénévoles : ce n'est pas un service d'urgence. En cas de danger, appelle le 112."),
  ]);
}

// ---------- Navigation entre vues ----------
function showView(id) {
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === id));
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    const isCurrent = btn.dataset.view === id;
    btn.classList.toggle("active", isCurrent);
    if (isCurrent) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });

  // Annonce le changement de vue aux lecteurs d'écran en plaçant le focus sur
  // son titre (sans que le titre apparaisse dans l'ordre de tabulation).
  const view = document.getElementById(id);
  const heading = view && view.querySelector("h1, h2");
  if (heading) {
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }
}

// ---------- Navigation par adresse (#/...) ----------
// Chaque écran a sa propre adresse : le bouton « Retour » du navigateur ramène
// à l'écran précédent (au lieu de quitter le site), et une démarche peut être
// partagée par lien direct (#/demarches/<id>).
// Les réponses au questionnaire ne sont JAMAIS mises dans l'adresse : elle reste
// dans l'historique du navigateur, ce serait une trace sur un appareil partagé.
function navigate(hash, { replace = false } = {}) {
  if (replace) {
    history.replaceState(null, "", hash);
    route();
  } else if (location.hash === hash) {
    route();
  } else {
    location.hash = hash; // déclenche "hashchange" → route()
  }
}

function leaveDemarcheFocus() {
  if (!state.demarcheFocusId) return;
  state.demarcheFocusId = null;
  history.replaceState(null, "", "#/demarches");
}

function route() {
  const [page = "", param] = location.hash
    .replace(/^#\/?/, "")
    .split("/")
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch (err) {
        return part;
      }
    });

  switch (page) {
    case "":
      showView("view-intro");
      return;

    case "quiz": {
      const n = parseInt(param, 10);
      if (!state.quizStarted) {
        // Arrivée directe (lien, rechargement) : on repart de la 1re question.
        startQuizState();
        if (n !== 1) return navigate("#/quiz/1", { replace: true });
      }
      if (!(n >= 1 && n <= QUESTIONS.length)) return navigate("#/quiz/1", { replace: true });
      state.currentQuestion = n - 1;
      renderQuiz();
      showView("view-quiz");
      return;
    }

    case "resultats":
      if (!state.quizDone) return navigate("#/", { replace: true });
      document.getElementById("quiz-progress-bar").style.width = "100%";
      renderResults();
      showView("view-results");
      return;

    case "ressources":
      renderBrowse();
      showView("view-browse");
      return;

    case "demarches":
      if (param && !DEMARCHES.some((d) => d.id === param)) return navigate("#/demarches", { replace: true });
      state.demarcheFocusId = param || null;
      renderDemarches();
      showView("view-demarches");
      return;

    case "assistant": {
      const config = WIZARD_REGISTRY[param];
      const demarche = config && DEMARCHES.find((d) => d.wizard === param);
      if (!demarche) return navigate("#/demarches", { replace: true });
      const alreadyOpen = wizardState.wizard === config && document.getElementById("view-cerfa-wizard").classList.contains("active");
      if (!alreadyOpen) startWizard(config, demarche);
      showView("view-cerfa-wizard");
      return;
    }

    case "mentions-legales":
      showView("view-legal");
      return;

    case "ecoute":
      renderEcoute();
      showView("view-ecoute");
      return;

    default:
      navigate("#/", { replace: true });
  }
}

// ---------- Quiz ----------
function resetQuiz() {
  state.quizAnswers = {};
  state.currentQuestion = 0;
}

function startQuizState() {
  resetQuiz();
  state.quizStarted = true;
  state.quizDone = false;
}

// focusIndex : option à re-focaliser après un clic, pour que la navigation au
// clavier / lecteur d'écran ne reparte pas du haut de la page à chaque réponse.
function renderQuiz(focusIndex) {
  const container = document.getElementById("quiz-question");
  container.innerHTML = "";

  const q = QUESTIONS[state.currentQuestion];
  const selected = state.quizAnswers[q.id] || new Set();

  document.getElementById("quiz-progress-bar").style.width = `${(state.currentQuestion / QUESTIONS.length) * 100}%`;
  document.getElementById("quiz-step").textContent = `Question ${state.currentQuestion + 1} / ${QUESTIONS.length}`;

  container.appendChild(el("h2", {}, q.text));
  if (q.hint) container.appendChild(el("p", { class: "hint" }, q.hint));

  const optsWrap = el("div", { class: "options" });
  q.options.forEach((opt, i) => {
    const isActive = selected.has(i);
    const btn = el(
      "button",
      {
        type: "button",
        class: "option-btn" + (isActive ? " active" : ""),
        "aria-pressed": String(isActive),
        "data-option-index": String(i),
        onclick: () => {
          if (!state.quizAnswers[q.id]) state.quizAnswers[q.id] = new Set();
          const set = state.quizAnswers[q.id];
          if (set.has(i)) {
            set.delete(i);
          } else {
            // Question à choix unique, ou réponse "rien de tout ça" (aucune
            // thématique) : elle exclut les autres réponses, et inversement.
            const isNeutral = !(opt.themeIds || []).length;
            if (q.single || isNeutral) set.clear();
            else q.options.forEach((o, j) => !(o.themeIds || []).length && set.delete(j));
            set.add(i);
          }
          renderQuiz(i);
        },
      },
      [el("span", { class: "option-check", "aria-hidden": "true" }, isActive ? "✓" : ""), opt.label]
    );
    optsWrap.appendChild(btn);
  });
  container.appendChild(optsWrap);

  document.getElementById("quiz-back").disabled = state.currentQuestion === 0;
  const isLast = state.currentQuestion === QUESTIONS.length - 1;
  const nextBtn = document.getElementById("quiz-next");
  // Rien de coché : on peut passer la question, c'est dit explicitement.
  nextBtn.textContent = isLast ? "Voir mes résultats" : selected.size ? "Suivant" : "Passer cette question";

  if (typeof focusIndex === "number") {
    const toFocus = optsWrap.querySelector(`[data-option-index="${focusIndex}"]`);
    if (toFocus) toFocus.focus();
  }
}

function computeThemeScores() {
  const scores = {};
  Object.entries(state.quizAnswers).forEach(([qId, indices]) => {
    const q = QUESTIONS.find((x) => x.id === qId);
    if (!q) return;
    indices.forEach((i) => {
      (q.options[i].themeIds || []).forEach((tid) => {
        scores[tid] = (scores[tid] || 0) + 1;
      });
    });
  });
  return Object.entries(scores)
    .sort((a, b) => b[1] - a[1])
    .map(([id, score]) => ({ id, score }));
}

function renderResults() {
  const wrap = document.getElementById("results-content");
  wrap.innerHTML = "";

  const ranked = computeThemeScores();
  const rankedIds = ranked.map((r) => r.id);

  const support = supportBox(rankedIds);
  if (support) wrap.appendChild(support);

  if (state.loadError) {
    wrap.appendChild(
      el(
        "p",
        { class: "banner banner-error" },
        "Les ressources n'ont pas pu être chargées (problème de connexion ?). Les démarches liées restent affichées ci-dessous ; recharge la page pour réessayer."
      )
    );
  }

  if (!ranked.length) {
    wrap.appendChild(
      el("div", { class: "empty-state" }, [
        el("p", {}, "Tu n'as coché aucune situation particulière : tout va bien de ce côté-là !"),
        el("p", {}, "Tu peux quand même parcourir toutes les ressources de l'association ci-dessous."),
      ])
    );
    renderResourceList(wrap, state.resources);
    wrap.appendChild(assoContactCard());
    return;
  }

  // Sommaire : un bouton par thématique trouvée, qui fait défiler jusqu'à la
  // section (pas d'ancre "#..." : l'adresse sert déjà à la navigation).
  const summary = el("nav", { class: "results-summary", "aria-label": "Thématiques trouvées" }, [
    el("p", {}, `${ranked.length} thématique${ranked.length > 1 ? "s" : ""} pour toi :`),
  ]);
  const summaryRow = el("div", { class: "chip-row chip-row-wrap" });
  summary.appendChild(summaryRow);
  wrap.appendChild(summary);

  ranked.forEach(({ id }) => {
    const theme = themeById(id);
    if (!theme) return;
    const matches = state.resources.filter((r) => r.themeIds.includes(id));
    const sectionId = `results-${id}`;
    summaryRow.appendChild(
      el(
        "button",
        {
          type: "button",
          class: "filter-chip",
          onclick: () => {
            const target = document.getElementById(sectionId);
            target.scrollIntoView({ behavior: "smooth", block: "start" });
            const heading = target.querySelector("h2");
            heading.setAttribute("tabindex", "-1");
            heading.focus({ preventScroll: true });
          },
        },
        `${theme.icon} ${theme.label}`
      )
    );

    const section = el("section", { class: "results-theme", id: sectionId }, [
      el("h2", {}, `${theme.icon} ${theme.label}`),
    ]);

    if (matches.length) {
      const list = el("div", { class: "resource-list" });
      matches.forEach((r) => list.appendChild(resourceCard(r)));
      section.appendChild(list);
    } else if (!state.loadError) {
      section.appendChild(
        el("p", { class: "empty-state" }, [
          "Aucune ressource enregistrée pour cette thématique pour le moment. ",
          el(
            "a",
            { href: typeof ASSO_CONTACT !== "undefined" ? ASSO_CONTACT.discordUrl : "#", target: "_blank", rel: "noopener" },
            "Demande à un·e référent·e 2GETHER ↗"
          ),
        ])
      );
    }

    const relatedDemarches = DEMARCHES.filter((d) => d.themeIds.includes(id));
    if (relatedDemarches.length) {
      const demarchesList = el("div", { class: "resource-list" });
      relatedDemarches.forEach((d) => demarchesList.appendChild(demarcheCard(d)));
      section.appendChild(
        el("div", { class: "related-demarches" }, [
          el("h3", { class: "related-demarches-title" }, "📋 Démarches liées"),
          demarchesList,
        ])
      );
    }

    wrap.appendChild(section);
  });

  if (rankedIds.some((id) => ["aide-financiere", "logement", "droits", "emploi"].includes(id))) {
    const sim = simulatorCallout();
    if (sim) wrap.appendChild(sim);
  }
  wrap.appendChild(assoContactCard());
}

// ---------- Parcours libre ----------
function renderResourceList(container, resources) {
  if (!resources.length) {
    container.appendChild(el("p", { class: "empty-state" }, "Aucune ressource ne correspond à ta recherche."));
    return;
  }
  const list = el("div", { class: "resource-list" });
  resources.forEach((r) => list.appendChild(resourceCard(r)));
  container.appendChild(list);
}

// Rangée de thématiques : une seule ligne qui défile horizontalement sur mobile
// (au lieu d'un écran entier de puces avant le premier résultat), avec une puce
// « Tout » pour tout réafficher d'un coup.
function renderThemeFilterRow(container, activeSet, onChange) {
  const row = el("div", { class: "chip-row", role: "group", "aria-label": "Filtrer par thématique" });
  row.appendChild(
    el(
      "button",
      {
        type: "button",
        class: "filter-chip" + (activeSet.size ? "" : " active"),
        "aria-pressed": String(!activeSet.size),
        onclick: () => {
          activeSet.clear();
          onChange();
        },
      },
      "Tout"
    )
  );
  renderFilterChipGroup(row, THEMES, activeSet, (t) => `${t.icon} ${t.label}`, (t) => t.id, onChange);
  container.appendChild(row);
}

function resultCount(n, singular, plural) {
  return el("p", { class: "result-count", role: "status" }, `${n} ${n > 1 ? plural : singular}`);
}

// Groupe de puces à cocher/décocher générique (thématiques, public, zone...).
function renderFilterChipGroup(container, items, activeSet, getLabel, getKey, onToggle) {
  items.forEach((item) => {
    const key = getKey(item);
    const active = activeSet.has(key);
    container.appendChild(
      el(
        "button",
        {
          type: "button",
          class: "filter-chip" + (active ? " active" : ""),
          "aria-pressed": String(active),
          onclick: () => {
            active ? activeSet.delete(key) : activeSet.add(key);
            onToggle();
          },
        },
        getLabel(item)
      )
    );
  });
}

function renderBrowse() {
  const filterWrap = document.getElementById("browse-filters");
  filterWrap.innerHTML = "";
  renderThemeFilterRow(filterWrap, state.browseActiveThemes, renderBrowse);

  // Tags trop longs (>42 caractères) exclus des puces : une description entière
  // n'est pas une catégorie réutilisable, elle reste néanmoins cherchable via la
  // barre de recherche (qui, elle, regarde le texte complet).
  const MAX_TAG_LENGTH = 42;
  const resourceTags = (field) =>
    state.resources.flatMap((r) => splitTags(r[field]).map(cleanFilterTag)).filter((t) => t && t.length <= MAX_TAG_LENGTH);
  const uniquePublics = [...new Set(resourceTags("public"))].sort((a, b) => a.localeCompare(b, "fr"));
  const uniqueZones = [...new Set(resourceTags("zone"))].sort((a, b) => a.localeCompare(b, "fr"));

  const hasActiveSecondaryFilters = state.browseActivePublics.size > 0 || state.browseActiveZones.size > 0;
  const showSecondaryFilters = state.browseMoreFiltersOpen || hasActiveSecondaryFilters;

  if (uniquePublics.length || uniqueZones.length) {
    filterWrap.appendChild(
      el(
        "button",
        {
          type: "button",
          class: "more-filters-toggle",
          "aria-expanded": String(showSecondaryFilters),
          onclick: () => {
            state.browseMoreFiltersOpen = !state.browseMoreFiltersOpen;
            renderBrowse();
          },
        },
        showSecondaryFilters ? "▴ Moins de filtres" : "▾ Filtrer aussi par public / zone"
      )
    );
  }

  if (showSecondaryFilters) {
    if (uniquePublics.length) {
      filterWrap.appendChild(el("p", { class: "filters-group-label" }, "Public :"));
      const row = el("div", { class: "filters" });
      renderFilterChipGroup(row, uniquePublics, state.browseActivePublics, (t) => t, (t) => t, renderBrowse);
      filterWrap.appendChild(row);
    }
    if (uniqueZones.length) {
      filterWrap.appendChild(el("p", { class: "filters-group-label" }, "Zone :"));
      const row = el("div", { class: "filters" });
      renderFilterChipGroup(row, uniqueZones, state.browseActiveZones, (t) => t, (t) => t, renderBrowse);
      filterWrap.appendChild(row);
    }
  }

  let filtered = state.resources;
  if (state.browseActiveThemes.size) {
    filtered = filtered.filter((r) => r.themeIds.some((id) => state.browseActiveThemes.has(id)));
  }
  if (state.browseActivePublics.size) {
    filtered = filtered.filter((r) => splitTags(r.public).map(cleanFilterTag).some((p) => state.browseActivePublics.has(p)));
  }
  if (state.browseActiveZones.size) {
    filtered = filtered.filter((r) => splitTags(r.zone).map(cleanFilterTag).some((z) => state.browseActiveZones.has(z)));
  }
  if (state.browseSearch.trim()) {
    const q = normalize(state.browseSearch);
    filtered = filtered.filter((r) => normalize(r.nom + " " + r.descriptif + " " + r.public + " " + r.zone).includes(q));
  }

  const results = document.getElementById("browse-results");
  results.innerHTML = "";
  if (state.resources.length) results.appendChild(resultCount(filtered.length, "ressource", "ressources"));
  renderResourceList(results, filtered);
}

// ---------- Démarches administratives ----------
function renderDemarches() {
  const sim = document.getElementById("simulator-callout");
  if (sim && !sim.childElementCount) {
    const callout = simulatorCallout();
    if (callout) sim.appendChild(callout);
  }
  renderGlossaryList();

  const filterWrap = document.getElementById("demarches-filters");
  filterWrap.innerHTML = "";
  renderThemeFilterRow(filterWrap, state.demarchesActiveThemes, () => {
    leaveDemarcheFocus();
    renderDemarches();
  });

  const results = document.getElementById("demarches-results");
  results.innerHTML = "";
  // Lien direct vers une fiche : elle passe en premier, sans filtres au-dessus.
  document.getElementById("view-demarches").classList.toggle("is-focus", !!state.demarcheFocusId);

  // Fiche ouverte par un lien direct (#/demarches/<id>) : on n'affiche qu'elle.
  if (state.demarcheFocusId) {
    const focused = DEMARCHES.find((d) => d.id === state.demarcheFocusId);
    results.appendChild(
      el("div", { class: "focus-banner" }, [
        el("p", {}, "Tu regardes une seule démarche."),
        el("button", { type: "button", class: "btn btn-ghost btn-small", "data-route": "#/demarches" }, "Voir toutes les démarches"),
      ])
    );
    const list = el("div", { class: "resource-list" });
    list.appendChild(demarcheCard(focused, { expanded: true }));
    results.appendChild(list);
    return;
  }

  let filtered = DEMARCHES;
  if (state.demarchesActiveThemes.size) {
    filtered = filtered.filter((d) => d.themeIds.some((id) => state.demarchesActiveThemes.has(id)));
  }
  if (state.demarchesSearch.trim()) {
    const q = normalize(state.demarchesSearch);
    filtered = filtered.filter((d) => normalize(d.title + " " + d.summary + " " + (d.tips || "")).includes(q));
  }

  results.appendChild(resultCount(filtered.length, "démarche", "démarches"));
  if (!filtered.length) {
    results.appendChild(el("p", { class: "empty-state" }, "Aucune démarche ne correspond à ce filtre."));
    return;
  }
  const list = el("div", { class: "resource-list" });
  filtered.forEach((d) => list.appendChild(demarcheCard(d)));
  results.appendChild(list);
}

// ---------- Initialisation ----------
// Fonctionne indépendamment du chargement des ressources (réseau lent/absent
// ne doit jamais empêcher de quitter le site rapidement).
// Efface tout ce que le site a stocké sur l'appareil (checklists, progression
// des assistants Cerfa : nom, adresse, situation de santé...).
function clearLocalData() {
  try {
    [CHECKLIST_STORAGE_KEY, WIZARD_PROGRESS_KEY].forEach((k) => localStorage.removeItem(k));
  } catch (err) {
    // Stockage indisponible : rien n'a donc été enregistré.
  }
  state.checklist = {};
}

function setupSafetyControls() {
  // Ne laisse aucune trace sur un appareil partagé : les données locales sont
  // effacées avant de quitter.
  const quickExit = () => {
    clearLocalData();
    window.location.replace("https://www.google.com");
  };
  document.getElementById("quick-exit").addEventListener("click", quickExit);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    // Échap sert aussi à vider un champ de recherche ou à fermer une saisie :
    // on ne quitte pas le site quand la personne est en train d'écrire.
    const t = e.target;
    const isTyping = t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
    if (!isTyping) quickExit();
  });

  document.getElementById("clear-data").addEventListener("click", () => {
    if (!window.confirm("Effacer de cet appareil ta checklist de documents et les réponses enregistrées dans les assistants ?")) return;
    clearLocalData();
    wizardState.answers = {};
    window.alert("C'est fait : plus rien n'est enregistré sur cet appareil.");
  });
}

async function init() {
  setupSafetyControls();
  document.getElementById("app-year").textContent = new Date().getFullYear();
  state.checklist = loadChecklist();

  // Les boutons sont branchés AVANT le chargement du Google Sheet : sur une
  // connexion lente, le questionnaire et les démarches restent utilisables.
  setupNavigation();
  window.addEventListener("hashchange", route);
  route();

  try {
    state.resources = await loadResources();
  } catch (err) {
    state.loadError = err;
  }

  const loadingBanner = document.getElementById("loading-banner");
  if (loadingBanner) loadingBanner.remove();

  if (state.loadError) {
    document.getElementById("global-error").hidden = false;
  } else if (!state.resources.length) {
    document.getElementById("global-empty").hidden = false;
  }

  // Rafraîchit la vue si la personne y est arrivée pendant le chargement.
  const active = document.querySelector(".view.active");
  if (active && active.id === "view-browse") renderBrowse();
  if (active && active.id === "view-results") renderResults();
}

function setupNavigation() {
  // Tout élément portant data-route="#/..." navigue vers cet écran.
  document.addEventListener("click", (e) => {
    const target = e.target.closest("[data-route]");
    if (!target) return;
    e.preventDefault();
    navigate(target.dataset.route);
  });

  const startQuiz = () => {
    startQuizState();
    navigate("#/quiz/1");
  };
  document.getElementById("start-quiz").addEventListener("click", startQuiz);
  document.getElementById("retake-quiz").addEventListener("click", startQuiz);

  document.getElementById("quiz-back").addEventListener("click", () => {
    if (state.currentQuestion > 0) navigate(`#/quiz/${state.currentQuestion}`);
  });

  document.getElementById("quiz-next").addEventListener("click", () => {
    if (state.currentQuestion < QUESTIONS.length - 1) {
      navigate(`#/quiz/${state.currentQuestion + 2}`);
    } else {
      state.quizDone = true;
      navigate("#/resultats");
    }
  });

  document.getElementById("wizard-quit").addEventListener("click", () => {
    const hasAnswers = wizardState.wizard && wizardState.persist && Object.keys(wizardState.answers).length > 0;
    if (hasAnswers) {
      const leave = window.confirm(
        "Quitter l'assistant ? Ta progression est sauvegardée sur cet appareil, tu pourras reprendre plus tard."
      );
      if (!leave) return;
    }
    navigate(wizardState.demarche ? `#/demarches/${wizardState.demarche.id}` : "#/demarches");
  });

  document.getElementById("wizard-back").addEventListener("click", () => {
    if (wizardState.currentStep > 0) {
      wizardState.currentStep--;
      renderWizardStep();
    }
  });

  document.getElementById("wizard-next").addEventListener("click", () => {
    if (wizardState.currentStep < wizardState.wizard.steps.length) {
      wizardState.currentStep++;
      renderWizardStep();
    }
  });

  document.getElementById("browse-search").addEventListener("input", (e) => {
    state.browseSearch = e.target.value;
    renderBrowse();
  });

  document.getElementById("demarches-search").addEventListener("input", (e) => {
    state.demarchesSearch = e.target.value;
    leaveDemarcheFocus();
    renderDemarches();
  });

  // Impression (résultats, ou une seule checklist via printElement).
  document.querySelectorAll(".js-print-page").forEach((btn) => btn.addEventListener("click", () => window.print()));
  window.addEventListener("beforeprint", () => {
    const dateEl = document.getElementById("print-date");
    if (dateEl) dateEl.textContent = new Date().toLocaleDateString("fr-FR");
    // Les descriptifs repliés sont imprimés en entier.
    document.querySelectorAll(".descriptif.collapsed").forEach((d) => d.classList.add("print-expanded"));
  });
  window.addEventListener("afterprint", () => {
    document.querySelectorAll(".print-expanded").forEach((d) => d.classList.remove("print-expanded"));
  });

  // Le lien Discord de l'asso est centralisé dans js/soutien.js.
  if (typeof ASSO_CONTACT !== "undefined") {
    document.querySelectorAll(".js-asso-discord").forEach((a) => (a.href = ASSO_CONTACT.discordUrl));
  }
}

document.addEventListener("DOMContentLoaded", init);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {
      // Hors-ligne indisponible (navigation privée, navigateur trop ancien...) :
      // le site continue de fonctionner normalement en ligne.
    });
  });
}
