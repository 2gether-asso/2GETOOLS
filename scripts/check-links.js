#!/usr/bin/env node
/**
 * Vérifie que les liens officiels des démarches (js/demarches.js) répondent
 * toujours (pas de 404/500). N'empêche pas de détecter un contenu déplacé sur
 * une page qui répond 200 — juste les liens franchement morts.
 *
 * Usage : node scripts/check-links.js
 */
const path = require("path");

const DEMARCHES = require(path.join(__dirname, "..", "js/demarches.js"));
const { SUPPORT_LINES, AIDES_SIMULATOR } = require(path.join(__dirname, "..", "js/soutien.js"));

// Certains sites officiels (visale.fr, banque-france.fr...) bloquent les robots
// avec un 403 alors que la page existe bien pour un humain : on le signale sans
// faire échouer la vérification.
const BOT_BLOCKED_STATUSES = [401, 403, 429];

async function checkUrl(url) {
  try {
    const headers = { "User-Agent": "Mozilla/5.0 (compatible; 2GETHER-link-checker)" };
    // Certains serveurs coupent la connexion sur une requête HEAD : on retente en GET.
    let res = await fetch(url, { method: "HEAD", redirect: "follow", headers }).catch(() => null);
    if (!res || (!res.ok && [403, 405, 501].includes(res.status))) {
      // Certains serveurs refusent HEAD : on retente en GET avant de conclure.
      res = await fetch(url, { method: "GET", redirect: "follow", headers });
    }
    return { ok: res.ok, status: res.status, blocked: BOT_BLOCKED_STATUSES.includes(res.status) };
  } catch (err) {
    return { ok: false, status: null, error: err.message };
  }
}

async function main() {
  const links = [
    ...DEMARCHES.filter((d) => d.officialLink && d.officialLink.url).map((d) => ({ title: d.title, url: d.officialLink.url })),
    ...SUPPORT_LINES.filter((l) => l.chat).map((l) => ({ title: `Écoute — ${l.name}`, url: l.chat.url })),
    { title: "Simulateur d'aides", url: AIDES_SIMULATOR.url },
  ];

  console.log(`Vérification de ${links.length} liens officiels...\n`);
  let hasError = false;

  for (const { title, url } of links) {
    const result = await checkUrl(url);
    if (result.ok) {
      console.log(`OK   ${title} -> ${url}`);
    } else if (result.blocked) {
      console.warn(`WARN ${title} -> ${url} (status=${result.status} : probablement un blocage anti-robot, à vérifier à la main)`);
    } else {
      hasError = true;
      console.error(`FAIL ${title} -> ${url} (status=${result.status ?? "?"}${result.error ? ", " + result.error : ""})`);
    }
  }

  if (hasError) {
    console.error("\nAu moins un lien officiel semble mort — à vérifier et corriger dans js/demarches.js ou js/soutien.js.");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("ERREUR", err);
  process.exit(1);
});
