// Beta-only chrome (Task 8): label, consent prompt, privacy dialog, feedback buttons, link
// sharing, slow-load and retry states. Loaded only by the beta build's profile; the production
// page never imports this file. No redesign: it reuses the existing classes (.btn, .panel,
// .link-btn, dialog .dlg) and adds a few small rules in css/beta.css.

import { esc } from './format.js';
import { icon } from './icons.js';
export { reportableAttempts } from './betaText.js';
import { CONSENT_PROMPT, PRIVACY_TITLE, privacyHTML, roundFeedbackHTML, SEND_RESULT_TR, gameLinkText, cleanUrl } from './betaText.js';

const $ = (id) => document.getElementById(id);

/** Share or copy. Returns 'shared' | 'copied' | 'cancelled' | 'failed'. */
export async function shareOrCopy({ title, text, url }) {
  const full = url && !text.includes(url) ? `${text}\n${url}` : text;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title, text, url }); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  try { await navigator.clipboard.writeText(full); return 'copied'; } catch { /* fall through */ }
  const ta = Object.assign(document.createElement('textarea'), { value: full });
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok ? 'copied' : 'failed';
}

function dialog(id, title, bodyHTML) {
  const d = document.createElement('dialog');
  d.id = id;
  d.setAttribute('aria-labelledby', `${id}-title`);
  d.innerHTML = `<div class="dlg"><header><h2 id="${id}-title">${esc(title)}</h2><button class="icon-btn" type="button" data-close aria-label="Kapat">${icon('close')}</button></header>${bodyHTML}</div>`;
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  document.body.appendChild(d);
  return d;
}

export function installBeta({ profile, consent, retentionDays = 180, contact = null }) {
  document.documentElement.classList.add('beta');
  document.title = 'Nadir · V0.2 Beta';
  const url = cleanUrl(location.href);

  // Label: a subtle eyebrow above the logo.
  const tag = document.createElement('p');
  tag.className = 'beta-tag';
  tag.textContent = profile.label;
  document.querySelector('.menu-text')?.prepend(tag);

  // Settings: these choices ARE kept on this device in the beta (history, consent).
  const setNote = $('dlg-settings')?.querySelector('.dlg > p');
  if (setNote) setNote.textContent = 'Hareket ve parçacık ayarları yalnızca bu oturum içindir. Soru geçmişin ve veri paylaşım tercihin bu cihazda saklanır.';
  const setRow = document.createElement('div');
  setRow.className = 'beta-set';
  setRow.innerHTML = `<span>Oyun verisi paylaşımı<small id="set-consent-state"></small></span><button class="btn" type="button" id="btn-privacy-2">Gizlilik</button>`;
  $('dlg-settings')?.querySelector('.dlg > p')?.before(setRow);

  // Help: how feedback works.
  $('help-modes')?.insertAdjacentHTML('afterend', `
    <p><strong>Beta:</strong> Bu sürüm bir oyun testidir. Her sorudan sonra, kabul edilmeyen bir cevabını “Bu cevap kabul edilmeliydi.” ile, puanını adil bulmadığın bir cevabı “Bu cevabın puanı adil değil.” ile bildirebilirsin. Bildirimler editöre gider; puanlar oyun sırasında değişmez.</p>`);

  // Footer: privacy + share the game.
  const foot = document.querySelector('.menu-foot');
  const links = document.createElement('div');
  links.className = 'beta-links';
  links.innerHTML = `<button class="link-btn" id="btn-privacy" type="button">Gizlilik</button><button class="link-btn" id="btn-share-game" type="button">${icon('share')}Oyunu paylaş</button>`;
  foot?.prepend(links);
  const shareMsg = document.createElement('p');
  shareMsg.className = 'beta-share-msg';
  shareMsg.setAttribute('role', 'status');
  foot?.append(shareMsg);
  $('btn-share-game').addEventListener('click', async () => {
    const r = await shareOrCopy({ title: 'Nadir', text: gameLinkText(), url });
    shareMsg.textContent = r === 'copied' ? 'Oyun bağlantısı kopyalandı.' : r === 'failed' ? `Bağlantı: ${url}` : '';
  });

  // Privacy dialog.
  const pv = dialog('dlg-privacy', PRIVACY_TITLE, '<div id="pv-body"></div><div class="dlg-actions"><button class="btn" type="button" id="pv-deny">Paylaşma</button><button class="btn primary" type="button" id="pv-grant">Paylaş</button></div>');
  const renderPrivacy = () => {
    $('pv-body').innerHTML = privacyHTML({ state: consent.state, sid: consent.sid, retentionDays, contact });
    $('pv-grant').textContent = consent.state === 'granted' ? 'Açık kalsın' : 'Paylaş';
    $('pv-deny').textContent = consent.state === 'granted' ? 'İzni geri al' : 'Paylaşma';
    const st = $('set-consent-state');
    if (st) st.textContent = consent.state === 'granted' ? 'Açık' : 'Kapalı';
  };
  const openPrivacy = () => { renderPrivacy(); pv.showModal(); };
  $('btn-privacy').addEventListener('click', openPrivacy);
  $('btn-privacy-2')?.addEventListener('click', () => { $('dlg-settings').close(); openPrivacy(); });
  $('pv-grant').addEventListener('click', () => { consent.grant(); renderPrivacy(); pv.close(); });
  $('pv-deny').addEventListener('click', () => { consent.deny(); renderPrivacy(); pv.close(); });

  // Consent prompt: on the menu until the player chooses; never blocks the game.
  const sheet = document.createElement('aside');
  sheet.className = 'consent panel';
  sheet.setAttribute('aria-labelledby', 'consent-title');
  sheet.innerHTML = `
    <h2 id="consent-title">Oyun testine katkı</h2>
    <p>${esc(CONSENT_PROMPT)}</p>
    <div class="consent-actions">
      <button class="btn" type="button" id="consent-no">Hayır, teşekkürler</button>
      <button class="btn primary" type="button" id="consent-yes">Katılıyorum</button>
    </div>
    <button class="link-btn" type="button" id="consent-more">Ayrıntılar: neler kaydedilir?</button>`;
  document.querySelector('#s-menu .modes')?.prepend(sheet);
  const syncSheet = () => { sheet.hidden = consent.state !== 'unset'; renderPrivacy(); };
  $('consent-yes').addEventListener('click', () => consent.grant());
  $('consent-no').addEventListener('click', () => consent.deny());
  $('consent-more').addEventListener('click', openPrivacy);
  consent.onChange(syncSheet);
  syncSheet();

  // Results: share without answers by default, with the game link.
  const opt = document.createElement('label');
  opt.className = 'beta-share-opt';
  opt.innerHTML = '<input type="checkbox" id="share-answers"> En derin cevabımı da ekle';
  $('res-copied')?.before(opt);

  return {
    url,
    async shareResult(summary, text) {
      const r = await shareOrCopy({ title: 'Nadir', text, url });
      $('res-copied').textContent = r === 'copied' ? 'Sonuç ve oyun bağlantısı panoya kopyalandı.' : r === 'failed' ? 'Kopyalanamadı.' : '';
    },
    get includeAnswer() { return $('share-answers')?.checked === true; },

    /** Feedback block under a round (beta). handlers: { score(dir), missing(item) } -> Promise<result> */
    showRoundFeedback(container, round, rejected, { reported, onScore, onMissing }) {
      const html = roundFeedbackHTML(round, rejected, { reported });
      if (!html) return;
      container.insertAdjacentHTML('beforeend', html);
      const box = container.querySelector('.beta-fb');
      const say = (el, res) => { el.textContent = SEND_RESULT_TR[res.ok ? (res.duplicate ? 'duplicate' : 'ok') : res.error] ?? SEND_RESULT_TR.unavailable; };
      const score = box.querySelector('.bf-score');
      if (score && score.querySelector('.bf-open')) {
        const open = score.querySelector('.bf-open');
        const choices = score.querySelector('.bf-choices');
        open.addEventListener('click', () => { choices.hidden = false; open.setAttribute('aria-expanded', 'true'); choices.querySelector('button').focus(); });
        score.querySelector('.bf-cancel').addEventListener('click', () => { choices.hidden = true; open.setAttribute('aria-expanded', 'false'); open.focus(); });
        for (const b of score.querySelectorAll('.bf-dir')) {
          b.addEventListener('click', async () => {
            for (const x of score.querySelectorAll('button')) x.disabled = true;
            const res = await onScore(b.dataset.dir);
            say(score.querySelector('.bf-msg'), res);
            if (res.ok) { choices.hidden = true; open.hidden = true; } else for (const x of score.querySelectorAll('button')) x.disabled = false;
          });
        }
      }
      for (const li of box.querySelectorAll('.bf-missing li')) {
        const item = rejected[Number(li.dataset.i)];
        const rep = li.querySelector('.bf-report');
        if (!rep) continue;
        const confirm = li.querySelector('.bf-confirm');
        rep.addEventListener('click', () => { confirm.hidden = false; rep.setAttribute('aria-expanded', 'true'); li.querySelector('.bf-send').focus(); });
        li.querySelector('.bf-cancel').addEventListener('click', () => { confirm.hidden = true; rep.setAttribute('aria-expanded', 'false'); rep.focus(); });
        li.querySelector('.bf-send').addEventListener('click', async (e) => {
          e.currentTarget.disabled = true;
          const res = await onMissing(item);
          say(li.querySelector('.bf-msg'), res);
          if (res.ok) { confirm.hidden = true; rep.hidden = true; } else e.currentTarget.disabled = false;
        });
      }
    },
  };
}

/** Loading states for the beta menu: a slow-connection note and a retry button on failure. */
export function loadingStates({ onRetry, slowAfterMs = 6000 }) {
  const status = $('load-status');
  let slowTimer = setTimeout(() => {
    if (status && !status.classList.contains('err')) status.textContent = 'Bağlantı yavaş; sorular hâlâ yükleniyor…';
  }, slowAfterMs);
  return {
    done() { clearTimeout(slowTimer); slowTimer = null; },
    failed() {
      clearTimeout(slowTimer);
      if (!status || $('btn-retry')) return;
      const b = document.createElement('button');
      b.className = 'btn';
      b.id = 'btn-retry';
      b.type = 'button';
      b.textContent = 'Tekrar dene';
      b.addEventListener('click', () => { b.remove(); status.classList.remove('err'); status.textContent = 'Sorular yükleniyor…'; onRetry(); });
      status.after(b);
    },
  };
}
