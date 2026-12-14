// Exam-Style 2-Voice Neural Listening View:
// Realistic 2-speaker dialogues (EN B2, FR B1, ES C1, NL C1) with speed control,
// optional hidden transcript, exam comprehension questions, and XP logging.

import { api, escapeHtml, showToast } from '../api.js';
import { getUiLang, t } from '../i18n.js';
import { icon } from '../icons.js';

const LANG_BADGE = {
  en: { label: 'English · B2 First', short: 'EN', cls: '' },
  fr: { label: 'Français · DELF B1', short: 'FR', cls: 'warn' },
  es: { label: 'Español · DELE C1', short: 'ES', cls: 'hot' },
  nl: { label: 'Nederlands · CNaVT C1', short: 'NL', cls: 'ok' },
};

function copy() {
  const ui = getUiLang();
  if (ui === 'fr') {
    return {
      title: 'Listening Type Examen (2 Voix Neuronales)',
      sub: 'Dialogues réalistes à deux voix natives avec questions de compréhension officielles et transcription masquable.',
      showTr: 'Afficher la transcription',
      hideTr: 'Masquer la transcription',
      checkBtn: 'Corriger mes réponses',
      speed: 'Vitesse',
      audioTip: 'Astuce examen : écoutez 2 fois avant d’afficher la transcription.',
      result: (ok, tot) => `Score : ${ok} / ${tot} (+${ok * 35 + 30} XP)`,
    };
  }
  if (ui === 'en') {
    return {
      title: 'Exam-Style Listening (2 Neural Voices)',
      sub: 'Realistic two-speaker dialogues with official comprehension questions and toggleable transcript.',
      showTr: 'Show transcript',
      hideTr: 'Hide transcript',
      checkBtn: 'Check answers',
      speed: 'Speed',
      audioTip: 'Exam tip: listen twice before revealing the transcript.',
      result: (ok, tot) => `Score: ${ok} / ${tot} (+${ok * 35 + 30} XP)`,
    };
  }
  if (ui === 'nl') {
    return {
      title: 'Luistertoets Examen (2 Neurale Stemmen)',
      sub: 'Realistische tweegesprekken met officiële begripsvragen en verbergbare transcriptie.',
      showTr: 'Toon transcriptie',
      hideTr: 'Verberg transcriptie',
      checkBtn: 'Antwoorden nakijken',
      speed: 'Snelheid',
      audioTip: 'Examentip: luister twee keer voordat je de transcriptie opent.',
      result: (ok, tot) => `Score: ${ok} / ${tot} (+${ok * 35 + 30} XP)`,
    };
  }
  return {
    title: 'Listening Tipo Examen (2 Voces Neuronales)',
    sub: 'Diálogos realistas con dos voces nativas distintas, preguntas de comprensión oficial y transcripción ocultable.',
    showTr: 'Ver transcripción',
    hideTr: 'Ocultar transcripción',
    checkBtn: 'Corregir respuestas',
    speed: 'Velocidad',
    audioTip: 'Consejo de examen: escucha el audio 2 veces antes de abrir la transcripción.',
    result: (ok, tot) => `Puntuación: ${ok} / ${tot} (+${ok * 35 + 30} XP)`,
  };
}

export async function renderListeningView(container, app, params = {}) {
  const c = copy();
  const learning = new Set(
    (app.settings.learning_langs || ['en', 'fr', 'es', 'nl']).map((x) => x.slice(0, 2).toLowerCase())
  );
  const { exercises: allEx } = await api.getListening();
  const visible = allEx.filter((e) => learning.has(e.lang));
  const list = visible.length ? visible : allEx;

  let activeId = params.id || (list[0] && list[0].id);
  let showTranscript = false;
  let answers = {};
  let checked = false;
  let speed = 1.0;

  function draw() {
    const ex = list.find((e) => e.id === activeId) || list[0];
    if (!ex) {
      container.innerHTML = `<div class="muted" style="padding:36px">No hay ejercicios de Listening disponibles.</div>`;
      return;
    }

    const totalQ = ex.questions.length;
    const correctCount = checked
      ? ex.questions.reduce((acc, q, i) => acc + (answers[i] === q.answer_index ? 1 : 0), 0)
      : 0;

    container.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:18px">
        <div>
          <h1 class="page-title">${c.title}</h1>
          <p class="page-subtitle">${c.sub}</p>
        </div>
      </div>

      <!-- Exercise selector tabs -->
      <div class="pill-tabs" style="margin-bottom:18px">
        ${list
          .map((item) => {
            const lb = LANG_BADGE[item.lang] || { short: item.lang.toUpperCase() };
            return `<button class="pill-tab ${item.id === ex.id ? 'active' : ''}" data-ex-id="${item.id}">
              <strong>${lb.short}</strong> · ${escapeHtml(item.title)}
            </button>`;
          })
          .join('')}
      </div>

      <!-- Signature Violet Audio Hero -->
      <section class="hero-banner" style="grid-template-columns:1fr; gap:14px; padding:22px 26px">
        <div class="between row-wrap">
          <div>
            <span class="hero-eyebrow">${icon('headphones', 13)} ${escapeHtml(ex.exam)}</span>
            <h2 style="margin-top:10px; font-size:21px; font-weight:800; color:#fff">${escapeHtml(ex.title)}</h2>
            <p style="margin:4px 0 0; font-size:13.5px; color:rgba(255,255,255,0.85)">${escapeHtml(ex.context)}</p>
          </div>
          <div class="row" style="gap:6px">
            <span style="font-size:12px; color:rgba(255,255,255,0.8)">${c.speed}:</span>
            ${[0.85, 1.0, 1.15]
              .map(
                (r) => `<button type="button" class="btn-hero-glass" data-rate="${r}" style="min-height:32px; padding:0 10px; font-size:12px; ${speed === r ? 'background:#fff; color:#4338ca; font-weight:800' : ''}">${r}x</button>`
              )
              .join('')}
          </div>
        </div>

        <audio id="listenAudio" controls preload="metadata" src="${ex.audio_url}" style="width:100%; height:42px; border-radius:10px"></audio>

        <div class="between row-wrap">
          <span style="font-size:12px; color:rgba(255,255,255,0.8)">${c.audioTip}</span>
          <button type="button" class="btn-hero-glass" id="btnToggleTranscript" style="min-height:34px; padding:0 14px; font-size:12.5px">
            ${showTranscript ? c.hideTr : c.showTr}
          </button>
        </div>
      </section>

      ${
        showTranscript
          ? `
        <section class="open-section" style="padding-bottom:16px; border-bottom:1px solid var(--border)">
          <div class="section-hd"><span class="section-title">Transcripción</span></div>
          <div class="clean-list">
            ${ex.turns
              .map(
                (tr) => `
              <div class="clean-row" style="align-items:flex-start">
                <span class="badge badge-accent" style="margin-left:0; min-width:86px; justify-content:center">${escapeHtml(tr.speaker)}</span>
                <span style="font-size:14px; line-height:1.55">${escapeHtml(tr.text)}</span>
              </div>`
              )
              .join('')}
          </div>
        </section>`
          : ''
      }

      <!-- Comprehension Questions -->
      <section class="open-section">
        <div class="between row-wrap" style="margin-bottom:14px">
          <span class="section-title">Preguntas de comprensión (${totalQ})</span>
          ${checked ? `<span class="badge ${correctCount === totalQ ? 'badge-success' : 'badge-warning'}" style="font-size:13px; padding:4px 12px">${c.result(correctCount, totalQ)}</span>` : ''}
        </div>

        <div class="stack" style="gap:20px">
          ${ex.questions
            .map(
              (q, qi) => `
            <div style="padding-bottom:18px; border-bottom:1px solid var(--border)">
              <div style="font-weight:700; font-size:15px; margin-bottom:10px">${qi + 1}. ${escapeHtml(q.prompt)}</div>
              <div class="choices-grid" style="margin-top:8px">
                ${q.options
                  .map((opt, oi) => {
                    let cls = '';
                    if (checked) {
                      if (oi === q.answer_index) cls = 'correct';
                      else if (answers[qi] === oi && oi !== q.answer_index) cls = 'wrong';
                    } else if (answers[qi] === oi) {
                      cls = 'selected';
                    }
                    return `
                      <button type="button" class="choice-btn ${cls}" data-q="${qi}" data-o="${oi}" ${checked ? 'disabled' : ''} style="${!checked && answers[qi] === oi ? 'border-color:var(--accent); background:var(--accent-soft)' : ''}">
                        <span class="choice-num">${String.fromCharCode(65 + oi)}</span>
                        <span>${escapeHtml(opt)}</span>
                      </button>`;
                  })
                  .join('')}
              </div>
              ${
                checked
                  ? `<div class="small muted mt-12" style="padding:8px 12px; border-radius:8px; background:var(--bg-card)">${escapeHtml(q.explanation)}</div>`
                  : ''
              }
            </div>`
            )
            .join('')}
        </div>

        <div class="row-wrap mt-20">
          ${
            !checked
              ? `<button class="btn btn-primary btn-lg" id="btnCheckListen">${icon('check', 16)} ${c.checkBtn}</button>`
              : `<button class="btn" id="btnResetListen">↻ Reintentar</button>`
          }
        </div>
      </section>
    `;

    const audioEl = container.querySelector('#listenAudio');
    if (audioEl) audioEl.playbackRate = speed;

    container.querySelectorAll('[data-ex-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeId = btn.dataset.exId;
        answers = {};
        checked = false;
        showTranscript = false;
        draw();
      });
    });

    container.querySelectorAll('[data-rate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        speed = Number(btn.dataset.rate);
        if (audioEl) audioEl.playbackRate = speed;
        container.querySelectorAll('[data-rate]').forEach((b) => {
          const active = Number(b.dataset.rate) === speed;
          b.style.background = active ? '#fff' : '';
          b.style.color = active ? '#4338ca' : '';
        });
      });
    });

    container.querySelector('#btnToggleTranscript')?.addEventListener('click', () => {
      showTranscript = !showTranscript;
      draw();
    });

    container.querySelectorAll('[data-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        answers[Number(btn.dataset.q)] = Number(btn.dataset.o);
        draw();
      });
    });

    container.querySelector('#btnCheckListen')?.addEventListener('click', async () => {
      if (Object.keys(answers).length < ex.questions.length) {
        return showToast('Responde todas las preguntas antes de corregir', 'err');
      }
      checked = true;
      const ok = ex.questions.reduce((acc, q, i) => acc + (answers[i] === q.answer_index ? 1 : 0), 0);
      await api.recordSession({
        set_id: null,
        mode: 'listening',
        cards_reviewed: ex.questions.length,
        correct_count: ok,
        score: Math.round((ok / ex.questions.length) * 100),
        duration_sec: 120,
      });
      await app.refreshSidebar();
      showToast(c.result(ok, ex.questions.length), 'ok');
      draw();
    });

    container.querySelector('#btnResetListen')?.addEventListener('click', () => {
      answers = {};
      checked = false;
      draw();
    });
  }

  draw();
}
