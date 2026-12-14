// Mode 3: Learn (Adaptive rounds: New -> Familiar -> Mastered, Multiple Choice -> Written/Spell, Answer Streak)

import { api, escapeHtml, langLabel } from '../api.js';
import { createAccentBar } from '../accent_bar.js';
import { prefetchSpeech, speakText, stopAudio } from '../audio.js';
import { buildCharDiffHtml, gradeAnswer } from '../grading.js';
import { t } from '../i18n.js';

const SPANISH_META_RE = /^(?:regla|fórmula|formula|sustantivo|verbo|adjetivo|prefijo|familia|expresión|expresion|collocation|el contexto|¡ojo|¡trampa)/i;

function pickSpeechForCard(card, target) {
  const ex = (card?.example || '').trim();
  if (ex && !SPANISH_META_RE.test(ex)) {
    return ex;
  }
  return target;
}

function formatStudyPrompt(text) {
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

export function renderLearnMode(container, app, set) {
  const startTime = Date.now();
  const roundSize = Number(app.settings.learn_round_size || 7);

  let opts = {
    answerWith: 'term', // 'term' (prompt Spanish -> answer EN/FR) | 'definition'
    allowMc: true,
    allowWritten: true,
    allowAudio: false,
    grading: app.settings.default_grading || 'moderate',
    retypeOnWrong: true,
    onlyStarred: false,
  };

  const allCards = (set.cards || []).map((c) => ({
    ...c,
    stage: 0, // 0=Nuevo, 1=Familiar, 2=Dominado (within session)
  }));

  let pool = [];
  let currentRound = [];
  let roundPos = 0;
  let roundNumber = 1;
  let streak = 0;
  let bestStreak = 0;
  let totalReviewed = 0;
  let totalCorrect = 0;
  let lastResult = null;
  let mustRetype = false;
  let currentQuestion = null;

  function initPool() {
    stopAudio();
    pool = (opts.onlyStarred ? allCards.filter((c) => c.starred) : [...allCards]).map((c) => ({ ...c, stage: 0 }));
    roundNumber = 1;
    buildNextRound();
  }

  function buildNextRound() {
    stopAudio();
    const remaining = pool.filter((c) => c.stage < 2);
    if (!remaining.length) {
      currentRound = [];
      return;
    }
    currentRound = remaining.slice(0, roundSize);
    roundPos = 0;
    prepareQuestion();
  }

  function getPromptAndTarget(card) {
    if (opts.answerWith === 'term') {
      return {
        prompt: card.definition,
        promptLang: set.def_lang,
        target: card.term,
        targetLang: set.term_lang,
        targetAudio: card.term_audio_path,
      };
    }
    return {
      prompt: card.term,
      promptLang: set.term_lang,
      target: card.definition,
      targetLang: set.def_lang,
      targetAudio: card.def_audio_path,
    };
  }

  function prepareQuestion() {
    lastResult = null;
    mustRetype = false;
    const card = currentRound[roundPos];
    if (!card) {
      currentQuestion = null;
      return;
    }
    const { prompt, promptLang, target, targetLang, targetAudio } = getPromptAndTarget(card);

    // Choose question type adaptively: stage 0 prefers MC if enabled & enough cards; stage 1 prefers Written/Audio
    let qType = 'written';
    if (card.stage === 0 && opts.allowMc && allCards.length >= 2) {
      qType = 'mc';
    } else if (opts.allowAudio && !opts.allowWritten) {
      qType = 'audio';
    } else if (opts.allowWritten) {
      qType = 'written';
    } else if (opts.allowMc && allCards.length >= 2) {
      qType = 'mc';
    }

    let choices = [];
    if (qType === 'mc') {
      const distractors = allCards
        .filter((x) => x.id !== card.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((x) => getPromptAndTarget(x).target);
      choices = [target, ...distractors].sort(() => Math.random() - 0.5);
    }

    currentQuestion = { card, prompt, promptLang, target, targetLang, targetAudio, qType, choices };

    // Pre-warm neural audio for current card AND the next 2 cards in the round so feedback plays instantaneously!
    const prewarmCard = (c) => {
      if (!c) return;
      const p = getPromptAndTarget(c);
      if (p.targetLang === set.term_lang) {
        const toSpeak = pickSpeechForCard(c, p.target);
        const useCustom = toSpeak === p.target ? p.targetAudio : null;
        prefetchSpeech(toSpeak, p.targetLang, { customAudioUrl: useCustom, settings: app.settings });
      }
    };
    prewarmCard(card);
    prewarmCard(currentRound[roundPos + 1]);
    prewarmCard(currentRound[roundPos + 2]);

    if (qType === 'audio') {
      speakText(target, targetLang, { customAudioUrl: targetAudio, settings: app.settings });
    }
  }

  async function recordOutcome(correct, userAnswer = '', reason = '') {
    const q = currentQuestion;
    totalReviewed++;
    if (correct) {
      totalCorrect++;
      streak++;
      bestStreak = Math.max(bestStreak, streak);
      q.card.stage = Math.min(2, q.card.stage + 1);
      api.updateLearnProgress(q.card.id, q.card.stage).catch(() => {});
    } else {
      streak = 0;
      q.card.stage = Math.max(0, q.card.stage - 1);
      // Push card to end of current round to practice again
      currentRound.push(q.card);
      if (opts.retypeOnWrong && q.qType !== 'mc') mustRetype = true;
    }
    lastResult = { correct, userAnswer, reason };
    if (app.settings.tts_autoplay && q.targetLang === set.term_lang) {
      const toSpeak = pickSpeechForCard(q.card, q.target);
      const useCustom = toSpeak === q.target ? q.targetAudio : null;
      speakText(toSpeak, q.targetLang, { customAudioUrl: useCustom, settings: app.settings });
    }
    draw();
  }

  function advance() {
    stopAudio();
    roundPos++;
    if (roundPos >= currentRound.length) {
      const stillLeft = pool.filter((c) => c.stage < 2);
      if (!stillLeft.length) {
        return finishLearn();
      }
      return showRoundSummary();
    }
    prepareQuestion();
    draw();
  }

  async function finishLearn() {
    stopAudio();
    const duration = Math.round((Date.now() - startTime) / 1000);
    await api.recordSession({
      set_id: set.id || null,
      mode: 'learn',
      cards_reviewed: totalReviewed,
      correct_count: totalCorrect,
      score: totalReviewed ? Math.round((totalCorrect / totalReviewed) * 100) : 100,
      duration_sec: duration,
    });
    app.refreshSidebar();

    container.innerHTML = `
      <div class="card" style="max-width:620px; margin:32px auto; text-align:center; padding:36px">
        <div style="font-size:50px">🏆</div>
        <h1 class="mt-12">¡Has dominado el 100 % del set!</h1>
        <p class="muted mt-12">Todas las ${pool.length} tarjetas pasaron a estado <strong>Dominado</strong>.</p>
        <div class="row-wrap mt-12" style="justify-content:center">
          <span class="badge badge-success">Precisión: ${totalReviewed ? Math.round((totalCorrect / totalReviewed) * 100) : 100}%</span>
          <span class="badge badge-warning">🔥 Mejor racha: ${bestStreak}</span>
          <span class="badge">⏱️ ${duration}s</span>
        </div>
        <div class="row-wrap mt-20" style="justify-content:center">
          <button class="btn btn-primary" id="lnRestart">🔄 Estudiar de nuevo</button>
          <button class="btn" id="lnBack">← Volver al Set</button>
        </div>
      </div>
    `;
    container.querySelector('#lnRestart').addEventListener('click', () => { initPool(); draw(); });
    container.querySelector('#lnBack').addEventListener('click', () => {
      if (set.id) app.navigate('set', { id: set.id });
      else app.navigate('library');
    });
  }

  function showRoundSummary() {
    const mastered = pool.filter((c) => c.stage >= 2).length;
    const familiar = pool.filter((c) => c.stage === 1).length;
    const pct = Math.round((mastered / pool.length) * 100);
    container.innerHTML = `
      <div class="card" style="max-width:640px; margin:28px auto; padding:32px; text-align:center">
        <div style="font-size:40px">⚡</div>
        <h2 class="mt-12">¡Ronda ${roundNumber} completada!</h2>
        <p class="muted mt-12">Llevas <strong>${mastered}</strong> dominadas y <strong>${familiar}</strong> familiares de ${pool.length}.</p>
        <div class="progress-bar mt-12"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="row-wrap mt-20" style="justify-content:center">
          <button class="btn btn-primary btn-lg" id="lnNextRound">Continuar a la Ronda ${roundNumber + 1} →</button>
        </div>
      </div>
    `;
    container.querySelector('#lnNextRound').addEventListener('click', () => {
      roundNumber++;
      buildNextRound();
      draw();
    });
  }

  function openOptions() {
    app.openModal(
      'Opciones de Learn',
      `
      <div class="stack">
        <div>
          <label class="field-label">Responder en</label>
          <select class="select" id="optDir">
            <option value="term" ${opts.answerWith === 'term' ? 'selected' : ''}>Término (${langLabel(set.term_lang)})</option>
            <option value="definition" ${opts.answerWith === 'definition' ? 'selected' : ''}>Definición (${langLabel(set.def_lang)})</option>
          </select>
        </div>
        <div>
          <label class="field-label">Nivel de corrección (Smart Grading)</label>
          <select class="select" id="optGrade">
            <option value="strict" ${opts.grading === 'strict' ? 'selected' : ''}>Estricto</option>
            <option value="moderate" ${opts.grading === 'moderate' ? 'selected' : ''}>Moderado (tolera tildes y 1 typo)</option>
            <option value="relaxed" ${opts.grading === 'relaxed' ? 'selected' : ''}>Relajado / Smart</option>
          </select>
        </div>
        <label class="row small"><input type="checkbox" id="optMc" ${opts.allowMc ? 'checked' : ''} /> Incluir opción múltiple</label>
        <label class="row small"><input type="checkbox" id="optWr" ${opts.allowWritten ? 'checked' : ''} /> Incluir preguntas escritas</label>
        <label class="row small"><input type="checkbox" id="optAu" ${opts.allowAudio ? 'checked' : ''} /> Incluir dictado por audio</label>
        <label class="row small"><input type="checkbox" id="optRe" ${opts.retypeOnWrong ? 'checked' : ''} /> Pedir reescribir cuando falle</label>
        <label class="row small"><input type="checkbox" id="optSt" ${opts.onlyStarred ? 'checked' : ''} /> Estudiar solo tarjetas ⭐ destacadas</label>
        <button class="btn btn-primary mt-12" id="optApply">Aplicar y reiniciar ronda</button>
      </div>`
    );
    document.getElementById('optApply').addEventListener('click', () => {
      opts.answerWith = document.getElementById('optDir').value;
      opts.grading = document.getElementById('optGrade').value;
      opts.allowMc = document.getElementById('optMc').checked;
      opts.allowWritten = document.getElementById('optWr').checked;
      opts.allowAudio = document.getElementById('optAu').checked;
      opts.retypeOnWrong = document.getElementById('optRe').checked;
      opts.onlyStarred = document.getElementById('optSt').checked;
      if (!opts.allowMc && !opts.allowWritten && !opts.allowAudio) opts.allowWritten = true;
      app.closeModal();
      initPool();
      draw();
    });
  }

  function draw() {
    if (!currentQuestion) {
      container.innerHTML = `<div class="card" style="max-width:520px; margin:40px auto; text-align:center; padding:32px"><h3>Sin tarjetas disponibles</h3><button class="btn mt-12" id="lnBackEmpty">← Volver</button></div>`;
      container.querySelector('#lnBackEmpty')?.addEventListener('click', () => app.navigate('set', { id: set.id }));
      return;
    }

    const q = currentQuestion;
    const isCloze = /___/.test(q.prompt || '');
    const hasKeyword = /^\[[A-Z'\-\s]{2,24}\]/i.test(q.prompt || '');
    const mastered = pool.filter((c) => c.stage >= 2).length;
    const pct = Math.round((mastered / pool.length) * 100);

    const mcInstruction = hasKeyword || isCloze
      ? `${t('fillClozeIn')} <strong>${langLabel(q.targetLang)}</strong>:`
      : `${t('chooseIn')} <strong>${langLabel(q.targetLang)}</strong>:`;

    const writeInstruction = hasKeyword || isCloze
      ? `${t('fillClozeIn')} ${langLabel(q.targetLang)}`
      : `${t('writeIn')} ${langLabel(q.targetLang)}`;

    container.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:12px">
        <div class="row">
          <button class="btn btn-sm" id="lnExit">${t('exit')}</button>
          <h3>⚡ Learn — ${escapeHtml(set.title)}</h3>
        </div>
        <div class="row">
          <span class="badge badge-warning">${t('streak')}: ${streak}</span>
          <span class="badge badge-success">${t('mastered')}: ${mastered}/${pool.length}</span>
          <button class="btn btn-sm" id="lnOptions">${t('options')}</button>
        </div>
      </div>

      <div class="progress-bar" style="margin-bottom:18px"><div class="progress-fill" style="width:${pct}%"></div></div>

      <div class="card" style="max-width:760px; margin:0 auto; padding:28px">
        <div class="between small muted">
          <span>${q.qType === 'audio' ? '🎧 Audio' : hasKeyword ? '🎯 Cloze / Transformation' : langLabel(q.promptLang)}</span>
          <span class="badge">${q.card.stage === 0 ? t('stageNew') : t('stageFam')}</span>
        </div>

        <div style="margin:20px 0">
          ${
            q.qType === 'audio'
              ? `<button class="btn btn-primary btn-lg" id="lnPlayAudio">🔊 Reproducir audio (R)</button>
                 <button class="btn btn-sm" id="lnPlaySlow" style="margin-left:8px">🐢 Lento</button>`
              : `<div class="row" style="justify-content:space-between; align-items:flex-start">
                   <div style="font-size:23px; font-weight:800; line-height:1.45">${formatStudyPrompt(q.prompt)}</div>
                   <button class="icon-btn" id="lnSpeakPrompt" title="Escuchar">🔊</button>
                 </div>`
          }
          ${q.card.image_path ? `<img src="${q.card.image_path}" class="flashcard-img mt-12" />` : ''}
        </div>

        ${
          q.qType === 'mc'
            ? `
          <div class="small muted">${mcInstruction}</div>
          <div class="choices-grid" id="lnChoices">
            ${q.choices
              .map((ch, i) => {
                let cls = '';
                if (lastResult) {
                  if (ch === q.target) cls = 'correct';
                  else if (ch === lastResult.userAnswer && !lastResult.correct) cls = 'wrong';
                }
                return `<button class="choice-btn ${cls}" data-choice="${i}" ${lastResult ? 'disabled' : ''}>
                          <span class="choice-num">${i + 1}</span>
                          <span>${escapeHtml(ch)}</span>
                        </button>`;
              })
              .join('')}
          </div>`
            : `
          <form id="lnWriteForm">
            <label class="field-label">${writeInstruction}</label>
            <div class="row">
              <input class="input" id="lnInput" autocomplete="off" autofocus placeholder="Escribe tu respuesta..." ${lastResult && !mustRetype ? 'disabled' : ''} />
              <button class="btn btn-primary" type="submit">${mustRetype ? 'Confirmar copia' : 'Comprobar'}</button>
            </div>
            <div id="lnAccentSlot"></div>
          </form>`
        }

        ${
          lastResult
            ? `
          <div class="feedback-banner ${lastResult.correct ? 'ok' : 'bad'}">
            <div class="between row-wrap">
              <div>
                <strong>${lastResult.correct ? t('correct') : t('wrong')}</strong>
                ${lastResult.reason ? `<span class="small muted"> — ${escapeHtml(lastResult.reason)}</span>` : ''}
                ${
                  !lastResult.correct
                    ? `<div class="mt-12 small">${t('yourAnswer')} ${buildCharDiffHtml(lastResult.userAnswer, q.target)}</div>
                       <div class="small">${t('rightAnswer')} <strong>${escapeHtml(q.target)}</strong></div>`
                    : ''
                }
                ${q.card.example ? `<div class="small muted mt-12 row" style="font-style:italic"><span>"${escapeHtml(q.card.example)}"</span><button type="button" class="icon-btn-xs" id="lnSpeakFeedback" title="🔊">🔊</button></div>` : ''}
              </div>
              <div class="row-wrap">
                ${!lastResult.correct ? `<button class="btn btn-sm" id="lnOverride">${t('override')}</button>` : ''}
                ${!mustRetype ? `<button class="btn btn-primary btn-sm" id="lnContinue">${t('continueEnter')}</button>` : ''}
              </div>
            </div>
          </div>`
            : ''
        }
      </div>
    `;

    container.querySelector('#lnExit').addEventListener('click', () => {
      stopAudio();
      if (set.id) app.navigate('set', { id: set.id });
      else app.navigate('library');
    });
    container.querySelector('#lnOptions').addEventListener('click', openOptions);

    container.querySelector('#lnSpeakPrompt')?.addEventListener('click', () => {
      speakText(q.prompt, q.promptLang, { settings: app.settings });
    });
    container.querySelector('#lnPlayAudio')?.addEventListener('click', () => {
      speakText(q.target, q.targetLang, { customAudioUrl: q.targetAudio, settings: app.settings });
    });
    container.querySelector('#lnPlaySlow')?.addEventListener('click', () => {
      speakText(q.target, q.targetLang, { rate: 0.65, customAudioUrl: q.targetAudio, settings: app.settings });
    });

    // Multiple choice handlers
    container.querySelectorAll('[data-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = q.choices[Number(btn.dataset.choice)];
        recordOutcome(chosen === q.target, chosen);
      });
    });

    // Written form
    const inputEl = container.querySelector('#lnInput');
    const accentSlot = container.querySelector('#lnAccentSlot');
    if (inputEl && accentSlot) {
      accentSlot.appendChild(createAccentBar(q.targetLang, inputEl));
      setTimeout(() => inputEl.focus(), 10);
    }

    container.querySelector('#lnWriteForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = inputEl.value.trim();
      if (!val) return;
      if (mustRetype) {
        const check = gradeAnswer(val, q.target, { level: opts.grading, requireOneAnswer: app.settings.require_one_answer, ignoreParentheses: app.settings.ignore_parentheses });
        if (check.correct) {
          mustRetype = false;
          advance();
        } else {
          inputEl.value = '';
          inputEl.placeholder = `Copia exactamente: ${q.target}`;
        }
        return;
      }
      if (lastResult) return advance();
      const res = gradeAnswer(val, q.target, {
        level: opts.grading,
        requireOneAnswer: app.settings.require_one_answer,
        ignoreParentheses: app.settings.ignore_parentheses,
      });
      recordOutcome(res.correct, val, res.reason);
    });

    container.querySelector('#lnOverride')?.addEventListener('click', () => {
      // Undo failure and count as correct
      if (currentRound[currentRound.length - 1] === q.card) currentRound.pop();
      q.card.stage = Math.min(2, q.card.stage + 1);
      totalCorrect++;
      streak++;
      bestStreak = Math.max(bestStreak, streak);
      mustRetype = false;
      api.updateLearnProgress(q.card.id, q.card.stage).catch(() => {});
      advance();
    });

    container.querySelector('#lnContinue')?.addEventListener('click', advance);
    container.querySelector('#lnSpeakFeedback')?.addEventListener('click', () => {
      speakText(pickSpeechForCard(q.card, q.target), q.targetLang, { settings: app.settings });
    });
  }

  const onKey = (e) => {
    if (!currentQuestion) return;
    if (lastResult && !mustRetype && e.key === 'Enter') {
      e.preventDefault();
      advance();
      return;
    }
    if (currentQuestion.qType === 'mc' && !lastResult && ['1', '2', '3', '4'].includes(e.key)) {
      const i = Number(e.key) - 1;
      if (currentQuestion.choices[i] !== undefined) {
        e.preventDefault();
        recordOutcome(currentQuestion.choices[i] === currentQuestion.target, currentQuestion.choices[i]);
      }
    }
  };

  window.addEventListener('keydown', onKey);
  app.registerCleanup(() => {
    window.removeEventListener('keydown', onKey);
    stopAudio();
  });

  initPool();
  draw();
}
