// Service worker : permet de consulter les ressources, démarches et checklists
// hors-ligne après une première visite.
//
// Stratégie "réseau d'abord" pour TOUT (fichiers du site et Google Sheet) : en
// ligne, le visiteur a toujours la dernière version publiée ; la copie en cache
// ne sert qu'en secours, hors-ligne. Plus besoin de penser à changer CACHE_NAME
// à chaque mise en ligne pour que les mises à jour arrivent (le changer reste
// utile pour forcer le re-téléchargement complet de l'app shell).
const CACHE_NAME = "2gether-v3";

const APP_SHELL = [
  "index.html",
  "css/style.css",
  "manifest.json",
  "js/themes.js",
  "js/soutien.js",
  "js/glossaire.js",
  "js/rappels.js",
  "js/demarches.js",
  "js/mdph-form.js",
  "js/logement-form.js",
  "js/sante-solidaire-form.js",
  "js/pdf-assistant.js",
  "js/app.js",
  "js/vendor/pdf-lib.min.js",
  "assets/logo-2gether.png",
  "assets/icons/icon-16.png",
  "assets/icons/icon-32.png",
  "assets/icons/icon-180.png",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/cerfa/cerfa-15692-mdph.pdf",
  "assets/cerfa/cerfa-14069-logement-social.pdf",
  "assets/cerfa/cerfa-12504-css.pdf",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Met en cache une copie de la réponse (si elle est valide) pour un usage hors-ligne.
function networkFirst(request) {
  return fetch(request)
    .then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return res;
    })
    .catch(() =>
      caches.match(request).then((cached) => {
        if (cached) return cached;
        // Navigation hors-ligne vers une URL jamais visitée : on sert l'accueil.
        if (request.mode === "navigate") return caches.match("index.html");
        return Response.error();
      })
    );
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isGoogleSheet = url.hostname.endsWith("google.com") || url.hostname.endsWith("googleusercontent.com");

  // Autres domaines (statistiques...) : laissés au navigateur, jamais mis en cache.
  if (!isSameOrigin && !isGoogleSheet) return;

  event.respondWith(networkFirst(event.request));
});
