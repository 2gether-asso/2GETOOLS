/**
 * Rappels d'agenda (.ics) pour les démarches à renouveler.
 *
 * Le fichier est généré dans le navigateur et ouvert par l'application
 * d'agenda du téléphone / de l'ordinateur : rien n'est envoyé nulle part, pas
 * de compte à créer.
 *
 * Une démarche déclare son rappel dans js/demarches.js via "reminder" :
 *   - { inMonths: 11, ... } : X mois après une date choisie par la personne
 *     (par défaut aujourd'hui) ;
 *   - { fixedDate: "03-01", ... } : prochaine occurrence d'une date fixe (MM-JJ).
 */

function addMonths(date, months) {
  const d = new Date(date.getFullYear(), date.getMonth() + months, date.getDate());
  // 31 janvier + 1 mois → fin février plutôt que 3 mars.
  if (d.getDate() !== date.getDate()) d.setDate(0);
  return d;
}

function nextFixedDate(mmdd, from = new Date()) {
  const [mm, dd] = mmdd.split("-").map(Number);
  const candidate = new Date(from.getFullYear(), mm - 1, dd);
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  if (candidate <= today) candidate.setFullYear(candidate.getFullYear() + 1);
  return candidate;
}

function reminderDate(reminder, startDate = new Date()) {
  if (reminder.fixedDate) return nextFixedDate(reminder.fixedDate, startDate);
  return addMonths(startDate, reminder.inMonths || 0);
}

function icsDate(d) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

function icsEscape(text) {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

// RFC 5545 : lignes de 75 octets max, les suivantes commencent par un espace.
function icsFold(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts = [];
  let current = "";
  let currentBytes = 0;
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length;
    if (currentBytes + len > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      currentBytes = 0;
    }
    current += ch;
    currentBytes += len;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function buildIcs({ title, description, date, url, uid }) {
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//2GETHER//Ressources//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid || Date.now() + "-" + Math.random().toString(36).slice(2)}@ressources.2gether-asso.fr`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${icsDate(date)}`,
    `DTEND;VALUE=DATE:${icsDate(end)}`,
    `SUMMARY:${icsEscape(title)}`,
    `DESCRIPTION:${icsEscape(description)}`,
  ];
  if (url) lines.push(`URL:${url}`);
  lines.push(
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsEscape(title)}`,
    // Notification à 9h le jour J (l'événement dure toute la journée).
    "TRIGGER:PT9H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  );
  return lines.map(icsFold).join("\r\n") + "\r\n";
}

function downloadIcs(filename, content) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

if (typeof module !== "undefined") module.exports = { addMonths, nextFixedDate, reminderDate, buildIcs, icsFold, icsEscape };
