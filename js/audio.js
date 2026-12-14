// iPadOS-Optimized Offline Audio Engine:
// Uses Apple Enhanced / Premium / Siri native voices via Web Speech API (0 ms latency, 100% offline)
// + Safari first-gesture audio unlock + instant playbackToken cancellation + VoiceRecorder.

let cachedVoices = [];
let activeAudioEl = null;
let playbackToken = 0;
let iosUnlocked = false;

function refreshVoices() {
  if (!('speechSynthesis' in window)) return [];
  cachedVoices = window.speechSynthesis.getVoices() || [];
  return cachedVoices;
}

if ('speechSynthesis' in window) {
  refreshVoices();
  window.speechSynthesis.onvoiceschanged = refreshVoices;
}

// Unlock iOS/iPadOS WebKit SpeechSynthesis on first user tap
function unlockIosSpeech() {
  if (iosUnlocked || !('speechSynthesis' in window)) return;
  iosUnlocked = true;
  try {
    const u = new SpeechSynthesisUtterance('');
    u.volume = 0;
    window.speechSynthesis.speak(u);
    refreshVoices();
  } catch (_) {}
}

window.addEventListener('touchstart', unlockIosSpeech, { once: true, passive: true });
window.addEventListener('pointerdown', unlockIosSpeech, { once: true, passive: true });

export async function getNeuralCatalog() {
  // Static offline PWA: Apple iPadOS Enhanced/Premium voices are handled natively via getAvailableVoices()
  return { available: false, voices: {}, defaults: {} };
}

export function getAvailableVoices() {
  if (!cachedVoices.length) refreshVoices();
  return cachedVoices;
}

export function pickBestVoice(langCode, preferredMap = {}) {
  const voices = getAvailableVoices();
  if (!voices.length) return null;

  const prefName = preferredMap && preferredMap[langCode];
  if (prefName) {
    const exactPref = voices.find((v) => v.name === prefName);
    if (exactPref) return exactPref;
  }

  const exactLang = (langCode || 'en-GB').toLowerCase();
  const base = exactLang.slice(0, 2);

  const candidates = voices.filter((v) => {
    const vl = (v.lang || '').toLowerCase();
    return vl === exactLang || vl.startsWith(base + '-') || vl === base;
  });

  if (!candidates.length) return null;

  // Prefer Apple Premium / Enhanced / Siri / Natural voices on iPadOS & macOS
  const scoreVoice = (v) => {
    let s = 0;
    const n = (v.name || '').toLowerCase();
    const vl = (v.lang || '').toLowerCase();
    if (vl === exactLang) s += 30;
    if (n.includes('premium')) s += 80;
    if (n.includes('enhanced') || n.includes('mejorada') || n.includes('améliorée')) s += 70;
    if (n.includes('siri')) s += 60;
    if (n.includes('natural')) s += 55;
    if (n.includes('google')) s += 35;
    if (/(daniel|serena|martha|samantha|thomas|am[eé]lie|audrey|m[oó]nica|jorge|marisol|xander|ellen|claire)/i.test(n)) s += 25;
    if (v.localService) s += 10;
    return s;
  };

  candidates.sort((a, b) => scoreVoice(b) - scoreVoice(a));
  return candidates[0];
}

function cleanSpeechText(text) {
  let s = String(text || '').trim();
  s = s.replace(/^\[[^\]]+\]\s*/, '');
  s = s.replace(/\s*\([^)]*\)/g, '');
  s = s.replace(/___+/g, ', ');
  if (s.includes('/')) s = s.split('/')[0];
  if (s.includes('→')) {
    const after = s.split('→').pop().trim();
    if (after) s = after;
  }
  s = s.replace(/[+↔≠❌✅•●]|(?:\.{2,})|…/g, ' ').replace(/\s+/g, ' ').trim();
  return s || String(text || '').trim();
}

export function stopAudio() {
  playbackToken++;
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.onended = null;
      activeAudioEl.onerror = null;
      activeAudioEl.pause();
      activeAudioEl.removeAttribute('src');
      activeAudioEl.load();
    } catch (_) {}
    activeAudioEl = null;
  }
}

export function prefetchSpeech() {
  // Native Apple iPadOS SpeechSynthesis is 100% local & 0 ms latency — no prefetch network call needed!
}

export function speakText(text, langCode = 'en-GB', { rate = 1.0, customAudioUrl = null, settings = {} } = {}) {
  stopAudio();
  if (!text) return;
  const token = playbackToken;
  const clampedRate = Math.max(0.55, Math.min(1.6, Number(rate) || 1.0));

  if (customAudioUrl) {
    const audio = new Audio(customAudioUrl);
    audio.playbackRate = clampedRate;
    activeAudioEl = audio;
    audio.play().catch(() => {
      if (token === playbackToken) speakNative(text, langCode, clampedRate, settings);
    });
    return;
  }

  speakNative(text, langCode, clampedRate, settings);
}

function speakNative(text, langCode, rate, settings) {
  if (!('speechSynthesis' in window)) return;
  const clean = cleanSpeechText(text);
  if (!clean) return;
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = langCode || 'en-GB';
  utter.rate = rate;
  const voice = pickBestVoice(langCode, (settings && settings.voices) || {});
  if (voice) utter.voice = voice;
  window.speechSynthesis.speak(utter);
}

export function hasVoiceForLang(prefix) {
  const voices = getAvailableVoices();
  return voices.some((v) => (v.lang || '').toLowerCase().startsWith(prefix.toLowerCase()));
}

export class VoiceRecorder {
  constructor() {
    this.mediaRecorder = null;
    this.chunks = [];
    this.stream = null;
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.chunks = [];
    this.mediaRecorder = new MediaRecorder(this.stream);
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.chunks.push(e.data);
    };
    this.mediaRecorder.start();
  }

  stop() {
    return new Promise((resolve) => {
      if (!this.mediaRecorder) return resolve(null);
      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: this.mediaRecorder.mimeType || 'audio/webm' });
        if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
        this.mediaRecorder = null;
        this.stream = null;
        resolve(blob);
      };
      this.mediaRecorder.stop();
    });
  }
}
