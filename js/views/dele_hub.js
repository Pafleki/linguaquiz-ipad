// DELE C1 (Instituto Cervantes) Exam Prep Hub — Bilingual UI support (FR/ES) for Francophone learners & Spanish speakers!
// Tabs: 1) Guide & 8 Sets, 2) Uso de la Lengua C1 Trainer, 3) Prueba 3 Escrita (Audio Conferencia + 220-250w / 180-220w), 4) Prueba 4 Oral (Tareas 1-3), 5) Pièges pour Francophones

import { api, escapeHtml, showToast } from '../api.js';
import { createAccentBar } from '../accent_bar.js';
import { speakText, stopAudio, VoiceRecorder } from '../audio.js';
import { getUiLang } from '../i18n.js';

function normEs(s) {
  return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export async function renderDeleHub(container, app) {
  let hub = await api.deleHub();
  await app.refreshSidebar();

  const isFr = getUiLang() === 'fr';
  let activeTab = 'guide';

  // Exercises state
  let exMod = 'subjuntivo';
  let exIdx = 0;
  let exScore = 0;
  let exFeedback = null;

  // Writing state
  let selectedPromptId = hub.writing_prompts[0]?.id || 'dele_t1_1';
  let draftId = null;
  let draftTitle = '';
  let draftContent = '';

  // Oral state
  let orPart = 'tarea1';
  let orIdx = 0;
  let timerLeft = 240;
  let timerRunning = false;
  let timerInterval = null;
  const recorder = new VoiceRecorder();
  let isRecording = false;
  let recordedUrl = null;

  function stopTimer() {
    timerRunning = false;
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  app.registerCleanup(() => {
    stopTimer();
    stopAudio();
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
  });

  function render() {
    const fr = getUiLang() === 'fr';
    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="row-wrap">
            <span class="badge badge-danger">🇪🇸 DELE C1 · Instituto Cervantes</span>
            <span class="badge badge-success">${fr ? 'Objectif APTO : ≥ 30/50 Groupe 1 ET ≥ 30/50 Groupe 2' : 'Objetivo APTO: ≥ 30/50 Grupo 1 Y ≥ 30/50 Grupo 2'}</span>
          </div>
          <h1 class="page-title" style="margin-top:8px">${fr ? 'Centre de Préparation DELE C1 (Espagnol)' : 'Centro de Preparación DELE C1 (Español)'}</h1>
          <p class="page-subtitle">${
            fr
              ? '8 listes officielles (~164 cartes) avec voix neuronale espagnole, entraîneur C1, Atelier d’Écrit (avec conférence audio) et Simulateur Oral.'
              : '8 sets oficiales (~164 tarjetas) con voz neuronal española, entrenador C1, Prueba 3 Escrita (con conferencia hablada) y Simulador Oral.'
          }</p>
        </div>
      </div>

      <div class="pill-tabs" style="margin-bottom:20px">
        <button class="pill-tab ${activeTab === 'guide' ? 'active' : ''}" data-eltab="guide">🎯 ${fr ? 'Guide & 8 Listes C1' : 'Guía y 8 Sets C1'}</button>
        <button class="pill-tab ${activeTab === 'grammar' ? 'active' : ''}" data-eltab="grammar">📝 ${fr ? 'Grammaire & Lexique C1' : 'Uso de la Lengua C1'}</button>
        <button class="pill-tab ${activeTab === 'writing' ? 'active' : ''}" data-eltab="writing">✍️ ${fr ? 'Épreuve 3 Écrite (220–250m)' : 'Prueba 3 Escrita (220–250w)'}</button>
        <button class="pill-tab ${activeTab === 'oral' ? 'active' : ''}" data-eltab="oral">🗣️ ${fr ? 'Épreuve 4 Orale (T1–T3)' : 'Prueba 4 Oral (T1–T3)'}</button>
        <button class="pill-tab ${activeTab === 'francophones' ? 'active' : ''}" data-eltab="francophones">🇫🇷 ${fr ? 'Pièges pour Francophones' : 'Trampas Francófonos → ES'}</button>
      </div>

      <div id="deleTabContent"></div>
    `;

    container.querySelectorAll('[data-eltab]').forEach((b) => {
      b.addEventListener('click', () => {
        stopTimer();
        stopAudio();
        activeTab = b.dataset.eltab;
        render();
      });
    });

    const slot = container.querySelector('#deleTabContent');
    if (activeTab === 'guide') renderGuideTab(slot);
    else if (activeTab === 'grammar') renderGrammarTab(slot);
    else if (activeTab === 'writing') renderWritingTab(slot);
    else if (activeTab === 'oral') renderOralTab(slot);
    else if (activeTab === 'francophones') renderFrancophoneTraps(slot);
  }

  function renderGuideTab(slot) {
    const g = hub.guide;
    const sets = hub.pack?.sets || [];
    const fr = getUiLang() === 'fr';

    slot.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>📊 ${fr ? 'Barème Officiel DELE C1 (Groupes 1 & 2)' : 'Sistema de Calificación Oficial DELE C1'}</h3>
          <p class="small muted mt-12">${
            fr
              ? 'Attention : un très bon score au Groupe 1 ne compense PAS un échec (< 30/50) au Groupe 2. Diplôme valable à vie.'
              : 'Atención: una nota alta en el Grupo 1 NO compensa un suspenso (< 30/50) en el Grupo 2. Diploma válido de por vida.'
          }</p>
          <div class="stack mt-12">
            ${g.scoring
              .map(
                (r) => `
              <div class="between" style="padding:8px 10px; border-radius:8px; background:var(--bg-input)">
                <div><strong>${escapeHtml(r.range)}</strong> · <span class="badge ${r.badge}">${escapeHtml(r.label)}</span></div>
                <div class="small muted">${escapeHtml(r.note)}</div>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          <h3>💡 ${fr ? 'Clés pour réussir avec mention' : 'Claves para aprobar con nota alta'}</h3>
          <ul class="stack small" style="padding-left:18px; margin-top:12px">
            ${g.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
          </ul>
        </div>
      </div>

      <h2 class="mt-20">${fr ? 'Les 4 Épreuves Officielles' : 'Las 4 Pruebas Oficiales (Grupo 1 y Grupo 2)'}</h2>
      <div class="grid-4 mt-12">
        ${g.pruebas
          .map(
            (p) => `
          <div class="card">
            <div class="between">
              <span class="badge badge-danger">${escapeHtml(p.group)}</span>
              <span class="small muted">⏱️ ${escapeHtml(p.time)}</span>
            </div>
            <h3 class="mt-12" style="font-size:15px">${escapeHtml(p.name)}</h3>
            <div class="small muted">${escapeHtml(p.parts)} · ${escapeHtml(p.points)}</div>
            <p class="small mt-12" style="margin-bottom:0; line-height:1.45">${escapeHtml(p.strategy)}</p>
          </div>`
          )
          .join('')}
      </div>

      <div class="between row-wrap mt-20">
        <div>
          <h2>📚 ${fr ? `Pack Officiel DELE C1 (${sets.length} listes prêtes)` : `Pack Oficial DELE C1 (${sets.length} sets listos)`}</h2>
          <p class="small muted">${fr ? 'Cliquez sur une liste pour l’étudier en Flashcards, SRS, Learn, Write, Spell, Test, Match ou Gravity.' : 'Haz clic en cualquier set para estudiarlo en los 10 modos de LinguaQuiz.'}</p>
        </div>
        <div class="row-wrap">
          <button class="btn btn-primary btn-sm" id="deleStudyAll">⚡ ${fr ? 'Tout étudier combiné (Learn)' : 'Estudiar TODOS combinados en Learn'}</button>
          <button class="btn btn-sm" id="deleSync">🔄 ${fr ? 'Synchroniser' : 'Restaurar sets'}</button>
        </div>
      </div>

      <div class="grid-3 mt-12">
        ${sets
          .map(
            (s) => `
          <div class="set-card" data-dele-set="${s.id}">
            <div class="between">
              <span class="badge">🇪🇸 DELE C1</span>
              <span class="badge ${s.memory_score >= 70 ? 'badge-success' : 'badge-warning'}">${fr ? 'Mémoire' : 'Memoria'} ${s.memory_score}%</span>
            </div>
            <div class="set-card-title">${escapeHtml(s.title)}</div>
            <div class="set-card-desc">${escapeHtml(s.description)}</div>
            <div class="between small muted" style="margin-top:auto">
              <span>${s.card_count} ${fr ? 'cartes' : 'tarjetas'}</span>
              <span>${s.due_count} ${fr ? 'dues' : 'pendientes'}</span>
            </div>
          </div>`
          )
          .join('')}
      </div>
    `;

    slot.querySelectorAll('[data-dele-set]').forEach((el) => {
      el.addEventListener('click', () => app.navigate('set', { id: Number(el.dataset.deleSet) }));
    });
    slot.querySelector('#deleStudyAll')?.addEventListener('click', async () => {
      if (!sets.length) return;
      const combined = await api.combineSets(sets.map((s) => s.id));
      app.navigate('study', { mode: 'learn', combinedSet: combined });
    });
    slot.querySelector('#deleSync')?.addEventListener('click', async () => {
      const res = await api.deleInstallPack();
      hub = await api.deleHub();
      await app.refreshSidebar();
      showToast(`Pack DELE C1 (${res.total_sets} sets)`, 'ok');
      render();
    });
  }

  function renderGrammarTab(slot) {
    const list = hub.exercises[exMod] || [];
    const ex = list[exIdx];
    const meta = {
      subjuntivo: { title: 'Subjuntivo Avanzado C1', desc: 'Conjuga el verbo en MAYÚSCULAS según el matiz (concesivas, de ahí que, rectificaciones).' },
      conectores: { title: 'Conectores Discursivos Cultos', desc: 'Elige el marcador supraoracional exacto de registro C1.' },
      colocaciones: { title: 'Colocaciones y Precisión Léxica', desc: 'Elige la combinación natural de nivel C1 (sin comodines).' },
      perifrasis: { title: 'Perífrasis Verbales y Modismos C1', desc: 'Domina las locuciones y perífrasis más evaluadas por el Instituto Cervantes.' },
    };

    if (!ex) {
      const pct = list.length ? Math.round((exScore / list.length) * 100) : 0;
      slot.innerHTML = `
        <div class="card" style="max-width:600px; margin:20px auto; text-align:center; padding:34px">
          <div style="font-size:48px">${pct >= 80 ? '🏆' : '🇪🇸'}</div>
          <h2 class="mt-12">¡${meta[exMod].title} completado!</h2>
          <p class="mt-12" style="font-size:22px; font-weight:800">${exScore} / ${list.length} (${pct}%)</p>
          <button class="btn btn-primary mt-20" id="deRetry">🔄 Repetir módulo</button>
        </div>
      `;
      slot.querySelector('#deRetry').addEventListener('click', () => {
        exIdx = 0; exScore = 0; exFeedback = null;
        render();
      });
      return;
    }

    const isWritten = Boolean(ex.root);
    const fullSentence = ex.sentence.replace('___', isWritten ? ex.answers[0] : ex.answer);

    slot.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:14px">
        <div class="pill-tabs">
          <button class="pill-tab ${exMod === 'subjuntivo' ? 'active' : ''}" data-emod="subjuntivo">Subjuntivo C1</button>
          <button class="pill-tab ${exMod === 'conectores' ? 'active' : ''}" data-emod="conectores">Conectores Cultos</button>
          <button class="pill-tab ${exMod === 'colocaciones' ? 'active' : ''}" data-emod="colocaciones">Colocaciones</button>
          <button class="pill-tab ${exMod === 'perifrasis' ? 'active' : ''}" data-emod="perifrasis">Perífrasis y Modismos</button>
        </div>
        <span class="badge badge-success">Aciertos: ${exScore}/${exIdx + (exFeedback ? 1 : 0)} · ${exIdx + 1}/${list.length}</span>
      </div>

      <div class="card" style="max-width:800px; margin:0 auto; padding:28px">
        <h3>${meta[exMod].title}</h3>
        <p class="small muted mt-12">${meta[exMod].desc}</p>
        ${isWritten ? `<div class="mt-12"><span class="badge badge-warning" style="font-size:15px; padding:5px 14px">VERBO: ${escapeHtml(ex.root)}</span></div>` : ''}
        <div style="font-size:22px; font-weight:700; margin:18px 0; line-height:1.45">${escapeHtml(ex.sentence)}</div>

        ${
          isWritten
            ? `
          <form id="deForm">
            <div class="row">
              <input class="input" id="deInput" autocomplete="off" autofocus placeholder="Escribe la forma correcta en subjuntivo..." ${exFeedback ? 'disabled' : ''} />
              <button class="btn btn-primary" type="submit">${exFeedback ? 'Siguiente' : 'Comprobar'}</button>
            </div>
            <div id="deAcc"></div>
          </form>`
            : `
          <div class="choices-grid">
            ${ex.options
              .map((opt, i) => {
                let cls = '';
                if (exFeedback) {
                  if (opt === ex.answer) cls = 'correct';
                  else if (opt === exFeedback.user && !exFeedback.ok) cls = 'wrong';
                }
                return `<button class="choice-btn ${cls}" data-deopt="${i}" ${exFeedback ? 'disabled' : ''}>
                          <span class="choice-num">${['A', 'B', 'C', 'D'][i]}</span>
                          <span>${escapeHtml(opt)}</span>
                        </button>`;
              })
              .join('')}
          </div>`
        }

        ${
          exFeedback
            ? `
          <div class="feedback-banner ${exFeedback.ok ? 'ok' : 'bad'}">
            <div class="between row-wrap">
              <div>
                <strong>${exFeedback.ok ? '✅ ¡Excelente nivel C1!' : `❌ Respuesta correcta: ${escapeHtml(exFeedback.official)}`}</strong>
                <div class="small mt-12 row">
                  <span style="font-style:italic">"${escapeHtml(fullSentence)}"</span>
                  <button type="button" class="icon-btn-xs" id="deSpeakFull" title="Escuchar en español">🔊</button>
                </div>
                <div class="small muted mt-12">💡 ${escapeHtml(ex.explanation)}</div>
              </div>
              <button class="btn btn-primary btn-sm" id="deNext">Siguiente →</button>
            </div>
          </div>`
            : ''
        }
      </div>
    `;

    slot.querySelectorAll('[data-emod]').forEach((b) => {
      b.addEventListener('click', () => {
        exMod = b.dataset.emod;
        exIdx = 0; exScore = 0; exFeedback = null;
        render();
      });
    });

    const goNext = async () => {
      exIdx++;
      exFeedback = null;
      if (exIdx >= list.length) {
        await api.recordSession({
          set_id: null,
          mode: `dele_${exMod}`,
          cards_reviewed: list.length,
          correct_count: exScore,
          score: Math.round((exScore / list.length) * 100),
          duration_sec: list.length * 14,
        });
        app.refreshSidebar();
      }
      render();
    };

    slot.querySelector('#deNext')?.addEventListener('click', goNext);
    slot.querySelector('#deSpeakFull')?.addEventListener('click', () => speakText(fullSentence, 'es-ES', { settings: app.settings }));

    if (isWritten) {
      const inp = slot.querySelector('#deInput');
      slot.querySelector('#deAcc').appendChild(createAccentBar('es-ES', inp));
      if (!exFeedback) setTimeout(() => inp.focus(), 10);
      slot.querySelector('#deForm').addEventListener('submit', (e) => {
        e.preventDefault();
        if (exFeedback) return goNext();
        const val = inp.value.trim();
        if (!val) return;
        const ok = ex.answers.some((a) => normEs(a) === normEs(val));
        if (ok) exScore++;
        exFeedback = { ok, user: val, official: ex.answers[0] };
        speakText(fullSentence, 'es-ES', { settings: app.settings });
        render();
      });
    } else {
      slot.querySelectorAll('[data-deopt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const chosen = ex.options[Number(btn.dataset.deopt)];
          const ok = chosen === ex.answer;
          if (ok) exScore++;
          exFeedback = { ok, user: chosen, official: ex.answer };
          speakText(fullSentence, 'es-ES', { settings: app.settings });
          render();
        });
      });
    }
  }

  function renderWritingTab(slot) {
    const prompt = hub.writing_prompts.find((p) => p.id === selectedPromptId) || hub.writing_prompts[0];
    const words = draftContent.trim() ? draftContent.trim().split(/\s+/).filter(Boolean).length : 0;
    const minW = prompt.min_words || 180;
    const maxW = prompt.max_words || 250;
    const badgeCls = words >= minW && words <= maxW ? 'badge-success' : words < minW ? 'badge-warning' : 'badge-danger';

    slot.innerHTML = `
      <div class="grid-2" style="grid-template-columns: 1.35fr 0.85fr; align-items:start">
        <div class="card stack">
          <div class="between row-wrap">
            <select class="select" id="dewPromptSel" style="max-width:340px">
              ${hub.writing_prompts
                .map((p) => `<option value="${p.id}" ${p.id === prompt.id ? 'selected' : ''}>${escapeHtml(p.type)} — ${escapeHtml(p.title)}</option>`)
                .join('')}
            </select>
            <span class="badge ${badgeCls}" id="dewWordBadge" style="font-size:14px; padding:6px 12px">${words} / ${minW}–${maxW} palabras</span>
          </div>

          <div class="card" style="background:var(--bg-input); white-space:pre-line; font-size:14px; line-height:1.5">
            <div class="small muted" style="margin-bottom:6px"><strong>Registro:</strong> ${escapeHtml(prompt.register)}</div>
            ${escapeHtml(prompt.prompt)}
          </div>

          ${
            prompt.audio_script
              ? `<div class="card between row-wrap" style="border-color:var(--accent)">
                   <div><strong>🎧 Audio oficial simulado (Tarea 1 — Conferencia):</strong><div class="small muted">Escúchala 2 veces y toma notas antes de redactar tu síntesis.</div></div>
                   <div class="row">
                     <button class="btn btn-primary btn-sm" id="dewPlayConf">🔊 Escuchar conferencia</button>
                     <button class="btn btn-sm" id="dewStopConf">⏹️</button>
                   </div>
                 </div>`
              : ''
          }

          <input class="input" id="dewTitle" placeholder="Título del artículo / informe / asunto..." value="${escapeHtml(draftTitle)}" />
          <textarea class="textarea" id="dewArea" style="min-height:260px; line-height:1.6" placeholder="Redacta tu texto C1 aquí...">${escapeHtml(draftContent)}</textarea>
          <div id="dewAccBar"></div>

          <div class="between row-wrap">
            <span class="small muted">Horquilla estricta Cervantes: <strong>${minW}–${maxW} palabras</strong></span>
            <div class="row">
              <button class="btn btn-sm" id="dewClear">📄 Limpiar</button>
              <button class="btn btn-primary" id="dewSave">💾 Guardar borrador</button>
            </div>
          </div>
        </div>

        <div class="stack">
          <div class="card">
            <h4>✅ Checklist Cervantes C1</h4>
            <div class="stack small mt-12">
              ${prompt.checklist.map((c) => `<label class="row"><input type="checkbox" /> <span>${escapeHtml(c)}</span></label>`).join('')}
            </div>
          </div>

          <div class="card">
            <h4>✨ Banco de Frases C1 (clic para insertar)</h4>
            <div class="stack mt-12">
              ${Object.entries(hub.writing_phrases)
                .map(
                  ([cat, phrases]) => `
                <div>
                  <div class="field-label">${escapeHtml(cat)}</div>
                  <div class="row-wrap" style="gap:6px">
                    ${phrases.map((ph) => `<button type="button" class="btn btn-sm" style="font-size:12px; padding:4px 8px" data-deins="${escapeHtml(ph)}">+ ${escapeHtml(ph.trim())}</button>`).join('')}
                  </div>
                </div>`
                )
                .join('')}
            </div>
          </div>

          <div class="card">
            <h4>📂 Tus borradores DELE C1 (${hub.drafts.length})</h4>
            <div class="stack mt-12">
              ${
                hub.drafts.length
                  ? hub.drafts
                      .map(
                        (d) => `
                    <div class="between" style="padding:8px; border-radius:8px; background:var(--bg-input)">
                      <div style="cursor:pointer" data-deload="${d.id}">
                        <div style="font-weight:700; font-size:13px">${escapeHtml(d.title)}</div>
                        <div class="small muted">${escapeHtml(d.task_type)} · ${d.word_count} palabras</div>
                      </div>
                      <button class="icon-btn-xs" data-dedel="${d.id}" title="Borrar">✕</button>
                    </div>`
                      )
                      .join('')
                  : `<div class="small muted">Aún no has guardado ningún borrador DELE C1.</div>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    slot.querySelector('#dewPromptSel').addEventListener('change', (e) => {
      stopAudio();
      selectedPromptId = e.target.value;
      render();
    });
    slot.querySelector('#dewPlayConf')?.addEventListener('click', () => {
      speakText(prompt.audio_script, 'es-ES', { settings: app.settings });
    });
    slot.querySelector('#dewStopConf')?.addEventListener('click', () => stopAudio());
    slot.querySelector('#dewTitle').addEventListener('input', (e) => (draftTitle = e.target.value));
    const area = slot.querySelector('#dewArea');
    slot.querySelector('#dewAccBar').appendChild(createAccentBar('es-ES', area));
    area.addEventListener('input', () => {
      draftContent = area.value;
      const wc = draftContent.trim() ? draftContent.trim().split(/\s+/).filter(Boolean).length : 0;
      const badge = slot.querySelector('#dewWordBadge');
      if (badge) {
        badge.textContent = `${wc} / ${minW}–${maxW} palabras`;
        badge.className = `badge ${wc >= minW && wc <= maxW ? 'badge-success' : wc < minW ? 'badge-warning' : 'badge-danger'}`;
      }
    });
    slot.querySelectorAll('[data-deins]').forEach((b) => {
      b.addEventListener('click', () => {
        const phrase = b.dataset.deins;
        const start = area.selectionStart ?? area.value.length;
        const end = area.selectionEnd ?? area.value.length;
        area.value = area.value.slice(0, start) + phrase + area.value.slice(end);
        draftContent = area.value;
        area.focus();
        area.dispatchEvent(new Event('input'));
      });
    });
    slot.querySelector('#dewClear').addEventListener('click', () => { draftId = null; draftTitle = ''; draftContent = ''; render(); });
    slot.querySelector('#dewSave').addEventListener('click', async () => {
      if (!draftContent.trim()) return showToast('Escribe algo antes de guardar', 'err');
      const saved = await api.b2SaveDraft({
        id: draftId,
        prompt_id: prompt.id,
        task_type: prompt.type,
        title: draftTitle.trim() || `${prompt.type} — ${prompt.title}`,
        content: draftContent,
      });
      draftId = saved.id;
      hub = await api.deleHub();
      showToast(`Borrador DELE C1 guardado (${saved.word_count} palabras)`, 'ok');
      render();
    });
    slot.querySelectorAll('[data-deload]').forEach((el) => {
      el.addEventListener('click', () => {
        const d = hub.drafts.find((x) => x.id === Number(el.dataset.deload));
        if (!d) return;
        draftId = d.id; selectedPromptId = d.prompt_id || selectedPromptId; draftTitle = d.title; draftContent = d.content;
        render();
      });
    });
    slot.querySelectorAll('[data-dedel]').forEach((el) => {
      el.addEventListener('click', async () => {
        await api.b2DeleteDraft(Number(el.dataset.dedel));
        if (draftId === Number(el.dataset.dedel)) draftId = null;
        hub = await api.deleHub();
        showToast('Borrador eliminado', 'ok');
        render();
      });
    });
  }

  function renderOralTab(slot) {
    const prompts = hub.oral_prompts[orPart] || [];
    const cur = prompts[orIdx % prompts.length];
    const fmtSec = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

    slot.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:14px">
        <div class="pill-tabs">
          <button class="pill-tab ${orPart === 'tarea1' ? 'active' : ''}" data-dep="tarea1">Tarea 1 (Monólogo 20m+4m)</button>
          <button class="pill-tab ${orPart === 'tarea2' ? 'active' : ''}" data-dep="tarea2">Tarea 2 (Debate 5m)</button>
          <button class="pill-tab ${orPart === 'tarea3' ? 'active' : ''}" data-dep="tarea3">Tarea 3 (Negociación 5m)</button>
        </div>
        <button class="btn btn-sm" id="deoNext">🔀 Otro tema (${(orIdx % prompts.length) + 1}/${prompts.length})</button>
      </div>

      <div class="grid-2">
        <div class="card stack">
          <div class="between">
            <h3>${escapeHtml(cur.title)}</h3>
            <button class="btn btn-sm btn-primary" id="deoSpeak">🔊 Escuchar enunciado (ES)</button>
          </div>
          <div class="card" style="background:var(--bg-input); white-space:pre-line; font-size:15px; line-height:1.6">
            ${escapeHtml(cur.prompt)}
          </div>

          <div class="card between row-wrap" style="background:var(--bg-elevated)">
            <div>
              <div class="small muted">Cronómetro Oficial Cervantes</div>
              <div id="deoClock" style="font-size:34px; font-weight:800; color:${timerLeft <= 15 ? 'var(--danger)' : 'var(--success)'}">${fmtSec(timerLeft)}</div>
            </div>
            <div class="row-wrap">
              <button class="btn btn-primary btn-sm" id="deoToggle">${timerRunning ? '⏸️ Pausar' : '▶️ Iniciar'}</button>
              <button class="btn btn-sm" id="deoReset">↺ Reiniciar</button>
              ${cur.prep_seconds ? `<button class="btn btn-sm" id="deoPrep">⏱️ 20:00 Prep</button>` : ''}
            </div>
          </div>

          <div class="row-wrap">
            <button class="btn ${isRecording ? 'btn-danger' : 'btn-success'}" id="deoRec">
              ${isRecording ? '⏹️ Detener grabación' : '🎙️ Grabar mi intervención para escucharme'}
            </button>
            ${recordedUrl ? `<audio controls src="${recordedUrl}" style="height:36px"></audio>` : ''}
          </div>
        </div>

        <div class="card stack">
          <h3>✨ Fórmulas C1 para las 3 Tareas Orales</h3>
          <div class="stack small">
            <div><strong>Tarea 1 (Monólogo 3–5m):</strong> "El texto aborda la cuestión de..." · "La tesis central que defiende el autor es..." · "Abordando la cuestión desde mi punto de vista..." · "A modo de síntesis final..."</div>
            <div><strong>Tarea 2 (Debate):</strong> "Comprendo perfectamente su planteamiento; sin embargo..." · "Si analizamos el trasfondo..." · "Habría que matizar que..."</div>
            <div><strong>Tarea 3 (Negociación):</strong> "Sopesando los pros y los contras..." · "¿Te parecería razonable si optáramos por...?" · "Podríamos ceder en ese punto a cambio de..."</div>
          </div>
        </div>
      </div>
    `;

    slot.querySelectorAll('[data-dep]').forEach((b) => {
      b.addEventListener('click', () => {
        stopTimer(); orPart = b.dataset.dep; orIdx = 0; timerLeft = hub.oral_prompts[orPart][0].seconds;
        render();
      });
    });
    slot.querySelector('#deoNext').addEventListener('click', () => {
      stopTimer(); orIdx++; timerLeft = prompts[orIdx % prompts.length].seconds; render();
    });
    slot.querySelector('#deoSpeak').addEventListener('click', () => speakText(cur.prompt, 'es-ES', { settings: app.settings }));
    slot.querySelector('#deoToggle').addEventListener('click', () => {
      if (timerRunning) { stopTimer(); render(); }
      else {
        if (timerLeft <= 0) timerLeft = cur.seconds;
        timerRunning = true; render();
        timerInterval = setInterval(() => {
          timerLeft--;
          const clk = slot.querySelector('#deoClock');
          if (clk) { clk.textContent = fmtSec(Math.max(0, timerLeft)); clk.style.color = timerLeft <= 15 ? 'var(--danger)' : 'var(--success)'; }
          if (timerLeft <= 0) { stopTimer(); showToast('⏰ ¡Tiempo cumplido!', 'ok'); render(); }
        }, 1000);
      }
    });
    slot.querySelector('#deoReset').addEventListener('click', () => { stopTimer(); timerLeft = cur.seconds; render(); });
    slot.querySelector('#deoPrep')?.addEventListener('click', () => { stopTimer(); timerLeft = 1200; render(); });
    slot.querySelector('#deoRec').addEventListener('click', async () => {
      if (isRecording) {
        const blob = await recorder.stop(); isRecording = false;
        if (blob) { if (recordedUrl) URL.revokeObjectURL(recordedUrl); recordedUrl = URL.createObjectURL(blob); showToast('Grabación lista', 'ok'); }
        render();
      } else {
        try { await recorder.start(); isRecording = true; showToast('Grabando micrófono...'); render(); }
        catch (err) { showToast('Error micrófono: ' + err.message, 'err'); }
      }
    });
  }

  // ==================== TAB 5: PIÈGES POUR FRANCOPHONES APPRENANT L'ESPAGNOL ====================
  function renderFrancophoneTraps(slot) {
    const fauxAmis = [
      ['embarazada', 'enceinte (≠ embarrassée → avergonzada)'],
      ['constipado', 'enrhumé (≠ constipé → estreñido)'],
      ['largo', 'long (≠ large → ancho)'],
      ['salir', 'sortir (≠ salir/ensuciar → manchar/ensuciar)'],
      ['oficina', 'bureau (≠ officine/pharmacie → farmacia)'],
      ['vaso', 'verre à boire (≠ vase → jarrón)'],
      ['aceite', 'huile (≠ assiette → plato)'],
      ['quitar', 'enlever (≠ quitter un lieu → marcharse / dejar)'],
      ['éxito', 'succès (≠ issue/sortie → salida)'],
      ['contestar', 'répondre (≠ contester → impugnar / cuestionar)'],
    ];
    const grammarTraps = [
      ['Cuando llegue (futur)', 'En espagnol, "cuando / en cuanto / tan pronto como" + futur exige le SUBJONCTIF (≠ français "quand j’arriverai").'],
      ['Ser vs Estar (nuances C1)', 'Ser listo (intelligent) ≠ Estar listo (prêt) · Ser aburrido (ennuyeux) ≠ Estar aburrido (s’ennuyer) · La reunión ES en la sala (événement = SER!).'],
      ['Por vs Para', 'Por = cause, échange, moyen, durée ("gracias por", "por la mañana") · Para = but, destinataire, date limite ("para mañana").'],
      ['Indefinido vs Perfecto', 'Ayer fui (passé clos = Indefinido) vs Hoy he ido (période ouverte = Perfecto). Ne pas tout mettre au passé composé comme en français !'],
      ['De ahí que + Subjuntivo', 'Connecteur star du DELE C1 : régit TOUJOURS le subjonctif ("de ahí que haya subido").'],
      ['"a" personnel', 'Obligatoire devant un COD personne définie : "He visto A María" (≠ "J’ai vu Marie").'],
    ];

    slot.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>⚠️ Faux amis Français ↔ Espagnol (Cliquez 🔊)</h3>
          <div class="stack mt-12">
            ${fauxAmis
              .map(
                ([es, frNote]) => `
              <div class="between" style="padding:7px 10px; border-radius:8px; background:var(--bg-input)">
                <div><strong>${es}</strong> — <span class="small muted">${frNote}</span></div>
                <button class="icon-btn-xs" data-sayes="${es}" title="Écouter en espagnol">🔊</button>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          <h3>🧠 Pièges grammaticaux classiques des Francophones au DELE C1</h3>
          <div class="stack mt-12">
            ${grammarTraps
              .map(
                ([title, desc]) => `
              <div style="padding:8px 10px; border-radius:8px; background:var(--bg-input)">
                <strong style="color:var(--success)">✅ ${title}</strong>
                <div class="small muted" style="margin-top:3px">${desc}</div>
              </div>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;

    slot.querySelectorAll('[data-sayes]').forEach((b) => {
      b.addEventListener('click', () => speakText(b.dataset.sayes, 'es-ES', { settings: app.settings }));
    });
  }

  render();
}
