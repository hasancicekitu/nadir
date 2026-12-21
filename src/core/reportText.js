// Text rules for a player's voluntary "this answer should count" report. Shared by the game
// (preview: the player sees exactly what will be sent) and the beta backend (validation), so
// both apply the same cleaning. Pure, no DOM.

export const REPORT_TEXT_MAX = 60; // same as the answer field's maxlength

/** NFC, control and invisible characters removed, single spaces, trimmed. */
export function cleanText(s) {
  return String(s ?? '').normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

/** Dedupe key: Turkish lower case of the cleaned text. */
export function textKey(s) {
  return cleanText(s).toLocaleLowerCase('tr-TR');
}

/**
 * A report must look like an answer, not like contact details or a link: no e-mail address, no
 * URL, no run of 7+ digits (a phone number), no markup. Returns an error code or null.
 */
export function textProblem(s) {
  if (!s) return 'empty';
  if ([...s].length > REPORT_TEXT_MAX) return 'too-long';
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(s)) return 'email';
  if (/(https?:|www\.|\.(com|net|org|io|tr)\b)/i.test(s)) return 'url';
  if ((s.match(/\d/g) || []).length >= 7) return 'digits';
  if (/[<>{}]/.test(s)) return 'markup';
  return null;
}
