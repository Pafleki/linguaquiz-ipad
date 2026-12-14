// Modes 4 & 5: Write (Pure written rounds) & Spell (Listening & Dictation mode)

import { api, escapeHtml, langLabel } from '../api.js';
import { createAccentBar } from '../accent_bar.js';
import { prefetchSpeech, speakText, stopAudio } from '../audio.js';
import { buildCharDiffHtml, gradeAnswer } from '../grading.js';

const SPANISH_META_RE = /^(?:regla|fórmula|formula|sustantivo|verbo|adjetivo|prefijo|familia|expresión|expresion|collocation|el contexto|¡ojo|¡trampa)/i;

function pickSpeechForCard(card, target) {
  const ex = (card?.example || '').trim();
  if (ex && !SPANISH_META_RE.test(ex)) return ex;
  return target;
}

function formatPromptHtml(text) {
  let html = escapeHtml(text || '');
  html = html.replace(
    /^\[([A-Z'\-\s]{2,24})\]\s*/i,
    '<span class="badge badge-warning" style="font-size:14px; padding:4px 11px; margin-right:8px; vertical-align:middle">KEY WORD: $1</span>'
  );
  html = html.replace(
    /___+/g,
    '<span style="display:inline-block; padding:0 10px; border-bottom:3px solid var(--accent); color:var(--accent); font-weight:800">______</span>'
  );
  return html;
}

export function renderWriteSpellMode(container, app, set, { isSpell = false } = {}) {
  const startTime = Date.now();
  let direction = 'term'; // answer in term_lang (EN/FR) by default
  let gradingLevel = isSpell ? 'strict' : (app.settings.default_grading || 'moderate');
  let slowMode = false;
  let showHintDef = true;

  let queue = (set.cards || []).map((c) => ({ ...c }));
  let missed = [];
  let idx = 0;
  let reviewed = 0;
  let correct = 0;
  let feedback = null;

  function currentPair() {
    const c = queue[idx];
    if (!c) return null;
    if (direction === 'term') {
      return {
        card: c,
        prompt: c.definition,
        promptLang: set.def_lang,
        target: c.term,
        targetLang: set.term_lang,
        audioUrl: c.term_audio_path,
      };
    }
    return {
      card: c,
      prompt: c.term,
      promptLang: set.term_lang,
      target: c.definition,
      targetLang: set.def_lang,
      audioUrl: c.def_audio_path,
    };
  }

  function playTarget(rateOverride = null) {
    const p = currentPair();
    if (!p) return;
    const rate = rateOverride || (slowMode ? 0.65 : Number(app.settings.tts_rate || 1.0));
    speakText(p.target, p.targetLang, { rate, customAudioUrl: p.audioUrl, settings: app.settings });
  }

  async function finish() {
    stopAudio();
    const duration = Math.round((Date.now() - startTime) / 1000);
    await api.recordSession({
      set_id: set.id || null,
      mode: isSpell ? 'spell' : 'write',
      cards_reviewed: reviewed,
      correct_count: correct,
      score: reviewed ? Math.round((correct / reviewed) * 100) : 100,
      duration_sec: duration,
    });
    app.refreshSidebar();

    container.innerHTML = `
      <div class="card" style="max-width:600px; margin:32px auto; text-align:center; padding:36px">
        <div style="font-size:48px">${isSpell ? '🎧' : '✍️'}</div>
        <h1 class="mt-12">${isSpell ? '¡Dictado completado!' : '¡Práctica escrita completada!'}</h1>
        <p class="muted mt-12">Precisión: <strong>${reviewed ? Math.round((correct / reviewed) * 100) : 100}%</strong> (${correct}/${reviewed}) en ${duration}s.</p>
        <div class="row-wrap mt-20" style="justify-content:center">
          <button class="btn btn-primary" id="wsRestart">🔄 Repetir set</button>
          <button class="btn" id="wsBack">← Volver al Set</button>
        </div>
      </div>
    `;
    container.querySelector('#wsRestart').addEventListener('click', () => {
      queue = (set.cards || []).map((c) => ({ ...c }));
      missed = [];
      idx = 0;
      feedback = null;
      draw();
    });
    container.querySelector('#wsBack').addEventListener('click', () => {
      if (set.id) app.navigate('set', { id: set.id });
      else app.navigate('library');
    });
  }

  function nextCard() {
    stopAudio();
    feedback = null;
    idx++;
    if (idx >= queue.length) {
      if (missed.length) {
        queue = [...missed];
        missed = [];
        idx = 0;
      } else {
        return finish();
      }
    }
    draw();
    if (isSpell) playTarget();
  }

  function draw() {
    const p = currentPair();
    if (!p) return finish();

    // Pre-warm audio for current and next card
    const toSpeakCur = isSpell ? p.target : pickSpeechForCard(p.card, p.target);
    prefetchSpeech(toSpeakCur, p.targetLang, { customAudioUrl: toSpeakCur === p.target ? p.audioUrl : null, settings: app.settings });
    if (queue[idx + 1]) {
      const nc = queue[idx + 1];
      const nTarget = direction === 'term' ? nc.term : nc.definition;
      const nLang = direction === 'term' ? set.term_lang : set.def_lang;
      const toSpeakNxt = isSpell ? nTarget : pickSpeechForCard(nc, nTarget);
      prefetchSpeech(toSpeakNxt, nLang, { settings: app.settings });
    }

    const pct = Math.round((idx / queue.length) * 100);
    const hasKeyword = /^\[[A-Z'\-\s]{2,24}\]/i.test(p.prompt || '');
    container.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:12px">
        <div class="row">
          <button class="btn btn-sm" id="wsExit">← Salir</button>
          <h3>${isSpell ? '🎧 Spell (Dictado)' : '✍️ Write (Escribir)'} — ${escapeHtml(set.title)}</h3>
        </div>
        <div class="row-wrap">
          <select class="select" id="wsGrading" style="width:auto; padding:6px 10px">
            <option value="strict" ${gradingLevel === 'strict' ? 'selected' : ''}>Estricto</option>
            <option value="moderate" ${gradingLevel === 'moderate' ? 'selected' : ''}>Moderado</option>
            <option value="relaxed" ${gradingLevel === 'relaxed' ? 'selected' : ''}>Relajado</option>
          </select>
          <button class="btn btn-sm" id="wsDir">⇄ ${direction === 'term' ? langLabel(set.term_lang) : langLabel(set.def_lang)}</button>
          ${isSpell ? `<button class="btn btn-sm ${slowMode ? 'btn-primary' : ''}" id="wsSlow">🐢 Lento</button>` : ''}
        </div>
      </div>

      <div class="progress-bar" style="margin-bottom:18px"><div class="progress-fill" style="width:${pct}%"></div></div>

      <div class="card" style="max-width:740px; margin:0 auto; padding:28px">
        <div class="between small muted">
          <span>${isSpell ? `Escucha y escribe en ${langLabel(p.targetLang)}` : hasKeyword ? `Completa el hueco en ${langLabel(p.targetLang)} usando la palabra clave` : `Traduce a ${langLabel(p.targetLang)}`}</span>
          <span>${idx + 1} / ${queue.length} ${missed.length ? `· 🔁 ${missed.length} para repetir` : ''}</span>
        </div>

        <div style="margin:20px 0">
          ${
            isSpell
              ? `<div class="row-wrap">
                   <button class="btn btn-primary btn-lg" id="wsPlay">🔊 Escuchar (R)</button>
                   <button class="btn" id="wsPlaySlow">🐢 Escuchar lento</button>
                   <label class="row small muted" style="margin-left:auto">
                     <input type="checkbox" id="wsShowHint" ${showHintDef ? 'checked' : ''} /> Ver traducción
                   </label>
                 </div>
                 ${showHintDef ? `<div class="mt-12 muted" style="font-size:18px">💡 ${formatPromptHtml(p.prompt)}</div>` : ''}`
              : `<div style="font-size:23px; font-weight:800; line-height:1.45">${formatPromptHtml(p.prompt)}</div>`
          }
        </div>

        <form id="wsForm">
          <div class="row">
            <input class="input" id="wsInput" autocomplete="off" placeholder="Escribe exactamente aquí..." ${feedback ? 'disabled' : ''} />
            <button class="btn btn-primary" type="submit">${feedback ? 'Siguiente' : 'Comprobar'}</button>
          </div>
          <div id="wsAccentSlot"></div>
        </form>

        ${
          feedback
            ? `
          <div class="feedback-banner ${feedback.correct ? 'ok' : 'bad'}">
            <div class="between row-wrap">
              <div>
                <strong>${feedback.correct ? '✅ ¡Excelente!' : '❌ Revisa la ortografía'}</strong>
                <span class="small muted"> ${escapeHtml(feedback.reason || '')}</span>
                ${
                  !feedback.correct
                    ? `<div class="mt-12 small">Tu escritura: ${buildCharDiffHtml(feedback.user, p.target)}</div>
                       <div class="small">Correcta: <strong>${escapeHtml(p.target)}</strong></div>`
                    : ''
                }
                ${p.card.example ? `<div class="small muted mt-12" style="font-style:italic">"${escapeHtml(p.card.example)}"</div>` : ''}
              </div>
              <div class="row-wrap">
                ${!feedback.correct ? `<button class="btn btn-sm" id="wsOverride">✓ Era correcta</button>` : ''}
                <button class="btn btn-primary btn-sm" id="wsNext">Continuar (Enter) →</button>
              </div>
            </div>
          </div>`
            : ''
        }
      </div>
    `;

    container.querySelector('#wsExit').addEventListener('click', () => {
      stopAudio();
      if (set.id) app.navigate('set', { id: set.id });
      else app.navigate('library');
    });
    container.querySelector('#wsGrading').addEventListener('change', (e) => (gradingLevel = e.target.value));
    container.querySelector('#wsDir').addEventListener('click', () => {
      direction = direction === 'term' ? 'definition' : 'term';
      feedback = null;
      draw();
      if (isSpell) playTarget();
    });
    container.querySelector('#wsSlow')?.addEventListener('click', () => {
      slowMode = !slowMode;
      draw();
      playTarget();
    });
    container.querySelector('#wsShowHint')?.addEventListener('change', (e) => {
      showHintDef = e.target.checked;
      draw();
    });
    container.querySelector('#wsPlay')?.addEventListener('click', () => playTarget());
    container.querySelector('#wsPlaySlow')?.addEventListener('click', () => playTarget(0.62));

    const inp = container.querySelector('#wsInput');
    const slot = container.querySelector('#wsAccentSlot');
    slot.appendChild(createAccentBar(p.targetLang, inp));
    if (!feedback) setTimeout(() => inp.focus(), 10);

    container.querySelector('#wsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (feedback) return nextCard();
      const val = inp.value.trim();
      if (!val) return;
      reviewed++;
      const res = gradeAnswer(val, p.target, {
        level: gradingLevel,
        requireOneAnswer: app.settings.require_one_answer,
        ignoreParentheses: app.settings.ignore_parentheses,
      });
      if (res.correct) {
        correct++;
      } else {
        missed.push(p.card);
      }
      feedback = { correct: res.correct, user: val, reason: res.reason };
      if (!isSpell && app.settings.tts_autoplay) {
        const toSpeak = pickSpeechForCard(p.card, p.target);
        speakText(toSpeak, p.targetLang, {
          rate: slowMode ? 0.65 : Number(app.settings.tts_rate || 1.0),
          customAudioUrl: toSpeak === p.target ? p.audioUrl : null,
          settings: app.settings,
        });
      }
      draw();
    });

    container.querySelector('#wsOverride')?.addEventListener('click', () => {
      if (missed[missed.length - 1] === p.card) missed.pop();
      correct++;
      nextCard();
    });
    container.querySelector('#wsNext')?.addEventListener('click', nextCard);
  }

  const onKey = (e) => {
    if (e.key === 'Enter' && feedback) {
      e.preventDefault();
      nextCard();
    } else if (isSpell && e.key.toLowerCase() === 'r' && !e.target.matches('input, textarea')) {
      e.preventDefault();
      playTarget();
    }
  };
  window.addEventListener('keydown', onKey);
  app.registerCleanup(() => {
    window.removeEventListener('keydown', onKey);
    stopAudio();
  });

  draw();
  if (isSpell) setTimeout(() => playTarget(), 150);
}
