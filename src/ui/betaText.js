// Beta texts and pure HTML builders (Task 8). No DOM: unit-tested in Node.
// Everything that ends up in innerHTML goes through esc().

import { esc } from './format.js';
import { cleanText, textKey, textProblem } from '../core/reportText.js';

export const PRIVACY_TITLE = 'Gizlilik ve oyun verisi';

/** Short consent prompt (menu). */
export const CONSENT_PROMPT = 'Nadir’i geliştirmemize yardım eder misin? İzin verirsen oyun verilerin (çıkan sorular, kabul edilen cevaplar, süreler) rastgele bir katılımcı koduyla kaydedilir. Adın, e-postan ve konumun alınmaz. İzin vermesen de oyun aynen çalışır.';

/** Full privacy notice (dialog). `sid` is shown only while analytics is on. */
export function privacyHTML({ state, sid, retentionDays = 180, contact = null }) {
  const who = contact ? esc(contact) : 'oyunu seninle paylaşan kişi';
  const status = state === 'granted' ? 'Açık' : state === 'denied' ? 'Kapalı' : 'Henüz seçmedin (kapalı)';
  return `
    <p>Bu beta, Nadir’in arkadaşlarla yapılan oyun testi içindir. Oyun verisi paylaşımı <strong>isteğe bağlıdır</strong>; kapalıyken oyunun tamamı aynen çalışır.</p>
    <h3>İzin verirsen kaydedilenler</h3>
    <ul>
      <li>Çıkan sorular ve oyundaki sıraları, oyun uzunluğu ve modu.</li>
      <li>Kabul edilen cevabın, listemizdeki kimliğiyle (yazdığın metin değil); deneme sayısı, cevap süresi, aldığın kademe ve puan.</li>
      <li>Süre dolması, oyunu yarıda bırakma, tekrar oynama.</li>
      <li>Oyun, soru bankası ve puanlama sürümü; olayların zamanı.</li>
      <li>Bunlar yalnızca bu cihazda rastgele üretilen bir <strong>katılımcı koduyla</strong> birleştirilir.</li>
    </ul>
    <h3>Kaydetmediklerimiz</h3>
    <ul>
      <li>Adın, e-postan, telefonun, konumun, reklam kimliğin, cihaz parmak izin; IP adresin veritabanına yazılmaz.</li>
      <li>Kabul edilmeyen cevaplarının metni. Yalnızca sen bir bildirimde “Gönder”e basarsan, sana gösterilen metin gönderilir.</li>
    </ul>
    <h3>Neden?</h3>
    <p>Cevapların oyuncular arasında gerçekte ne kadar nadir verildiğini ölçmek ve puanlamayı buna göre düzeltmek için. Veriler satılmaz, reklam için kullanılmaz; puanlar oyun sırasında otomatik değişmez.</p>
    <h3>Saklama ve haklar</h3>
    <p>Veriler en fazla ${esc(retentionDays)} gün saklanır, sonra silinir. Barındırma hizmeti bağlantıyı kurmak için IP adresini görür; bu, oyunun veritabanına kaydedilmez. İzni istediğin an geri alabilirsin: bu cihazdaki katılımcı kodu ve gönderilmeyi bekleyen veriler silinir. Daha önce gönderilenlerin silinmesini istersen katılımcı kodunu ${who} ile paylaş.</p>
    <p>Soru geçmişin (son 100 soru, tekrarları önlemek için) ve bu tercih yalnızca bu cihazda tutulur.</p>
    <p class="pv-state">Oyun verisi paylaşımı: <strong id="pv-state">${status}</strong>${sid ? `<br>Katılımcı kodun: <code id="pv-sid">${esc(sid)}</code>` : ''}</p>`;
}

export const REASON_TR = {
  miss: 'listede yok',
  'known-elsewhere': 'listede yok',
  'known-wrong': 'bu sorunun cevabı değil',
  ambiguous: 'belirsiz',
};

/**
 * The round's rejected attempts that may be reported: counted attempts the game rejected,
 * cleaned, deduplicated, at most `max` (the latest), never ones that look like contact details.
 */
export function reportableAttempts(attempts, max = 3) {
  const out = new Map();
  for (const a of attempts ?? []) {
    if (!REASON_TR[a.status]) continue;
    const text = cleanText(a.input);
    if (textProblem(text)) continue;
    out.delete(textKey(text));
    out.set(textKey(text), { text, key: textKey(text), reason: a.status });
  }
  return [...out.values()].slice(-max);
}

/** Feedback block under a round's result. reported(kind, value) -> bool. */
export function roundFeedbackHTML(round, rejected, { reported = () => false } = {}) {
  const parts = [];
  if (round.result === 'correct') {
    const done = reported('score', round.aid);
    parts.push(`
      <div class="bf-score" data-aid="${esc(round.aid)}">
        ${done ? '<p class="bf-done">Bu cevabın puanı için bildirimin alındı.</p>' : `
        <button class="link-btn bf-open" type="button" aria-expanded="false">Bu cevabın puanı adil değil.</button>
        <div class="bf-choices" hidden>
          <button class="btn bf-dir" type="button" data-dir="rarer">Daha nadir olmalıydı.</button>
          <button class="btn bf-dir" type="button" data-dir="more_common">Daha yaygın olmalıydı.</button>
          <button class="link-btn bf-cancel" type="button">Vazgeç</button>
          <p class="bf-note">Gönderilen: bu soru, bu cevap, kademesi, seçtiğin yön ve oyunun sürüm bilgisi. Puanlar otomatik değişmez.</p>
        </div>`}
        <p class="bf-msg" role="status"></p>
      </div>`);
  }
  if (rejected.length) {
    parts.push(`
      <div class="bf-missing">
        <h3>Kabul edilmeyen denemelerin</h3>
        <ul>${rejected.map((r, i) => `
          <li data-i="${i}">
            <span class="bf-text">${esc(r.text)}</span>
            ${reported('missing_answer', r.key) ? '<span class="bf-done">bildirildi</span>' : `
            <button class="link-btn bf-report" type="button" aria-expanded="false">Bu cevap kabul edilmeliydi.</button>
            <div class="bf-confirm" hidden>
              <p>Gönderilecek bilgi:</p>
              <dl><div><dt>Soru</dt><dd>${esc(round.question.prompt)}</dd></div><div><dt>Cevabın</dt><dd>“${esc(r.text)}”</dd></div></dl>
              <p class="bf-note">Bunlarla birlikte yalnızca oyunun sürüm bilgisi, cevabın neden kabul edilmediği ve veri paylaşımını açtıysan rastgele oturum kimliğin gider; adın, e-postan ya da konumun gönderilmez. Editör inceler; cevap otomatik eklenmez.</p>
              <div class="bf-actions"><button class="btn primary bf-send" type="button">Gönder</button><button class="btn bf-cancel" type="button">Vazgeç</button></div>
            </div>`}
            <p class="bf-msg" role="status"></p>
          </li>`).join('')}
        </ul>
      </div>`);
  }
  return parts.length ? `<section class="panel beta-fb" aria-label="Geri bildirim">${parts.join('')}</section>` : '';
}

export const SEND_RESULT_TR = {
  ok: 'Teşekkürler! Bildirimin editör incelemesine gitti; puanlar ve cevaplar otomatik değişmez.',
  duplicate: 'Bunu zaten bildirmiştin.',
  'too-many': 'Çok sık bildirim gönderildi; biraz sonra tekrar dene.',
  invalid: 'Bu bildirim gönderilemedi.',
  network: 'Gönderilemedi (bağlantı yok). Oyun etkilenmez; sonra tekrar deneyebilirsin.',
  unavailable: 'Şu an gönderilemiyor. Oyun etkilenmez.',
  offline: 'Şu an gönderilemiyor. Oyun etkilenmez.',
};

/** Link-only share text for the game itself. */
export function gameLinkText() {
  return 'Nadir: herkesin değil, kimsenin aklına gelmeyen cevabı bul. Türkçe nadir cevap oyunu (beta).';
}

/** The page's shareable address: no query string, no fragment. */
export function cleanUrl(href) {
  const u = new URL(href);
  return `${u.origin}${u.pathname}`;
}
