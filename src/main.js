// Bootstrap: load the bank, wire repository → matcher → deck → engine → screens.
// The core stays pure; everything browser-specific lives here and in src/ui/.

import { CONFIG, RARITY, SELECTION } from './config.js';
import { createGame } from './core/engine.js';
import { createDeck } from './core/selector.js';
import { createSelectionEngine } from './core/selection.js';
import { createMatcher, matcherConfig } from './core/match.js';
import { mulberry32, randomSeed } from './core/rng.js';
import { LocalJsonRepository } from './data/questionRepo.js';
import { EstimateProvider } from './data/popularity.js';
import { ExperimentalProvider, resolveRarityMode, resolveBank, DEFAULT_POLICY } from './data/experimentalRarity.js';
import { createEventLog } from './data/eventLog.js';
import { createHistory } from './data/history.js';
import { resolveSelection } from './data/selectionMode.js';
import { icon } from './ui/icons.js';
import { createOcean } from './ui/ocean.js';
import { createClock, trackViewport, showScreen, enableRipples, announce } from './ui/platform.js';
import { createMenu } from './ui/screens/menu.js';
import { createQuestionScreen } from './ui/screens/question.js';
import { createFeedbackScreen } from './ui/screens/feedback.js';
import { createResultsScreen } from './ui/screens/results.js';
import { devCompareHTML, devTotalsHTML, devBadgeHTML, devSelectionHTML } from './ui/dev.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;

// ── Static chrome ─────────────────────────────────────────────────────────
for (const el of document.querySelectorAll('[data-icon]')) el.insertAdjacentHTML('beforeend', icon(el.dataset.icon));
trackViewport();
enableRipples();
const ocean = createOcean($('snow'));

// ── Settings (this session only; nothing is stored) ───────────────────────
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const settings = { reduced: motionQuery.matches, particles: true };
function applySettings() {
  root.classList.toggle('rm', settings.reduced);
  ocean.setReduced(settings.reduced);
  ocean.setEnabled(settings.particles);
  $('set-motion').checked = settings.reduced;
  $('set-particles').checked = settings.particles;
}
$('set-motion').addEventListener('change', (e) => { settings.reduced = e.target.checked; applySettings(); });
$('set-particles').addEventListener('change', (e) => { settings.particles = e.target.checked; applySettings(); });
motionQuery.addEventListener?.('change', (e) => { settings.reduced = e.matches; applySettings(); });
applySettings();

// ── Session state ─────────────────────────────────────────────────────────
// Rarity scoring: Classic (editorial values) unless the flag says otherwise. The game talks to
// `provider`, which forwards to whichever scoring is active; the choice is fixed at boot.
const rarity = resolveRarityMode(RARITY, { search: location.search, hostname: location.hostname });
const bankSource = resolveBank(RARITY, { search: location.search, hostname: location.hostname });
// Question selection: 'legacy' (production default) or 'balanced' (Task 7, staging).
const selection = resolveSelection(SELECTION, RARITY, { search: location.search, hostname: location.hostname, bankName: bankSource.name });
let selector = null;      // balanced selection engine, built once at boot
let history = null;       // question memory (localStorage), balanced selection only
const providers = { classic: new EstimateProvider(), experimental: null };
let scoring = providers.classic;
const provider = { get: (q, i) => scoring.get(q, i), source: (q) => scoring.source(q) };
const log = createEventLog();
const seen = new Set();   // question ids seen this session, shared across games
const clock = createClock();
let bank = null;          // { questions, matcher, categories }
let game = null;
let deck = null;
let raf = 0;
let feedbackAt = 0;

const menu = createMenu({ onStart: startGame });
const question = createQuestionScreen({ onSubmit: submit, onQuit: askQuit });
const feedback = createFeedbackScreen({ provider });
const results = createResultsScreen({ onAgain: startGame, onHome: goHome });

function setDive(v) { root.style.setProperty('--dive', Math.max(0, Math.min(1, v)).toFixed(3)); }
function diveLevel() {
  const n = game.state.rounds.length;
  return game.state.mode === 'classic' ? n / (deck?.length || CONFIG.classicLength) : Math.min(n / 12, 1);
}

// ── Flow ──────────────────────────────────────────────────────────────────
function startGame(mode) {
  if (!bank) return;
  results.hide();
  const seed = randomSeed();
  deck = selector
    ? selector.deck({ mode, length: menu.length ?? SELECTION.defaultLength, rand: mulberry32(seed), history })
    : createDeck({ questions: bank.questions, mode, rand: mulberry32(seed), seen });
  game = createGame({ mode, deck, matcher: bank.matcher, provider, seed, log });
  clock.reset();
  clock.start();
  game.start(clock.now());
  setDive(0);
  showQuestion();
}

function showQuestion() {
  const s = game.state;
  // build this question's matcher index before the clock starts: on large questions the first
  // lookup is the costly one, and it must not come out of the player's time
  bank.matcher.indexOf(s.current.question);
  // memory: a question counts as seen when it is displayed (never the unplayed rest of a game)
  if (history) history.record(s.current.question.id);
  question.show(s, deck.length);
  showScreen('s-question');
  question.focus();
  announce(`Soru ${s.rounds.length + 1}. ${s.current.question.prompt}`);
  clock.start();
  loop();
}

function loop() {
  cancelAnimationFrame(raf);
  let lastAnnounced = null;
  const frame = () => {
    if (!game || game.state.phase !== 'question') return;
    const now = clock.now();
    const round = game.tick(now);
    if (round) { showFeedback(round); return; }
    const s = question.time(game.timeLeft(now), clock.running);
    if (CONFIG.announceAt.includes(s) && s !== lastAnnounced) {
      lastAnnounced = s;
      announce(`${s} saniye`);
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

function submit(input) {
  if (!game || game.state.phase !== 'question' || !clock.running) return;
  const q = game.state.current.question;
  const res = game.submit(input, clock.now());
  if (res.kind === 'correct') return showFeedback(res.round);
  if (res.round) return showFeedback(res.round); // time ran out as they pressed enter
  question.attempt(res, q);
}

function showFeedback(round) {
  cancelAnimationFrame(raf);
  question.lock();
  clock.pause();
  setDive(diveLevel());
  const last = game.isOver();
  feedback.show(round, game.state, deck.length, { last });
  if (rarity.dev) $('fb-body').insertAdjacentHTML('beforeend', devCompareHTML(round, providers, rarity.mode));
  if (rarity.dev && deck?.current) $('fb-body').insertAdjacentHTML('beforeend', devSelectionHTML(deck.current()));
  showScreen('s-feedback');
  feedbackAt = performance.now();
  feedback.focus();
  announce(round.result === 'correct'
    ? `${round.answer.text}: ${round.tier.name}, ${round.points} puan.`
    : `Süre doldu.${game.state.lives !== null ? ` ${game.state.lives} can kaldı.` : ''}`);
}

$('btn-next').addEventListener('click', () => {
  if (performance.now() - feedbackAt < 350) return; // swallow a held Enter from the answer bar
  if (!game) return;
  clock.start();
  const q = game.next(clock.now());
  if (q) showQuestion();
  else showResults();
});

function showResults() {
  clock.pause();
  setDive(diveLevel());
  const s = { ...game.summary(), length: selector && game.state.mode === 'classic' ? deck.length : null };
  showScreen('s-results');
  results.show(s, { reduced: settings.reduced });
  if (rarity.dev) {
    document.getElementById('res-dev')?.remove();
    $('res-stats').insertAdjacentHTML('afterend', devTotalsHTML(s, providers, rarity.mode).replace('<aside ', '<aside id="res-dev" '));
  }
  announce(`${s.score} puan. ${s.rank.title}.`);
}

function goHome() {
  cancelAnimationFrame(raf);
  results.hide();
  game = null;
  clock.reset();
  setDive(0);
  showScreen('s-menu');
  menu.focus();
}

// ── Quit dialog (pauses the clock) ────────────────────────────────────────
const quitDlg = $('dlg-quit');
function askQuit() {
  clock.pause();
  question.time(game.timeLeft(clock.now()), false);
  quitDlg.showModal();
}
quitDlg.addEventListener('close', () => {
  if (game && game.state.phase === 'question' && !document.hidden) {
    clock.start();
    question.focus();
  }
});
$('btn-quit-yes').addEventListener('click', () => {
  if (game) game.end();
  quitDlg.close();
  goHome();
});

// Tab hidden: the clock stops, so nobody loses time (or looks answers up for free).
document.addEventListener('visibilitychange', () => {
  if (!game || game.state.phase !== 'question') return;
  if (document.hidden) clock.pause();
  else if (!quitDlg.open) clock.start();
});

// ── Experimental rarity dataset (only fetched when the flag or the dev view needs it) ──
async function loadExperimental() {
  if (rarity.mode !== 'experimental' && !rarity.dev) return;
  try {
    const res = await fetch(RARITY.dataset);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    providers.experimental = new ExperimentalProvider({ dataset: await res.json(), policy: { ...DEFAULT_POLICY, ...RARITY.policy } });
  } catch (err) {
    console.warn('Deneysel nadirlik verisi yüklenemedi; Klasik puanlama kullanılıyor.', err);
    rarity.mode = 'classic';
  }
  if (rarity.mode === 'experimental') scoring = providers.experimental;
}

function showDevBadge() {
  if (!rarity.dev) return;
  const el = document.createElement('div');
  el.className = 'dev-badge';
  el.innerHTML = devBadgeHTML(rarity.mode, providers.experimental?.version ?? null, bankSource.name, selection);
  document.body.appendChild(el);
  window.nadirDev = { rarity, providers, bank: bankSource, get scoring() { return scoring === providers.classic ? 'classic' : 'experimental'; },
    get matcher() { return bank?.matcher ?? null; }, get questions() { return bank?.questions ?? null; },
    selection: { ...selection, get engine() { return selector; }, get history() { return history; }, get deck() { return deck; } } };
}

// ── Load the bank ─────────────────────────────────────────────────────────
async function boot() {
  try {
    const repo = new LocalJsonRepository({ baseUrl: bankSource.baseUrl });
    const [categories, questions, gazetteer, manifest, selMeta] = await Promise.all([repo.getCategories(), repo.getQuestions(), repo.getGazetteer(), repo.manifest(),
      selection.mode === 'balanced' ? repo.getSelection() : null, loadExperimental()]);
    if (selection.mode === 'balanced') {
      if (selMeta?.questions) {
        selector = createSelectionEngine({ questions, meta: selMeta.questions, includeIneligible: selection.includeIneligible });
        history = createHistory({ key: SELECTION.memory.historyKey, limit: SELECTION.memory.fade });
        menu.enableLengths(SELECTION.lengths, SELECTION.defaultLength);
      } else {
        console.warn('Seçim metaverisi (selection.json) yok; eski soru seçimi kullanılıyor.');
        selection.mode = 'legacy';
      }
    }
    showDevBadge();
    const matcher = createMatcher({ questions, gazetteer, config: matcherConfig(manifest) });
    bank = { questions, matcher, categories };
    question.setCategories(categories);
    menu.ready(questions.length);
  } catch (err) {
    console.error(err);
    menu.error(location.protocol === 'file:'
      ? 'Sorular yüklenemedi: oyunu bir sunucu üzerinden aç (npm run serve).'
      : 'Sorular yüklenemedi. Sayfayı yenilemeyi dene.');
  }
}

boot();
