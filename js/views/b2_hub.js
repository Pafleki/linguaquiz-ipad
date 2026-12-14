// Cambridge B2 First (FCE) Spain Exam Prep Hub
// Tabs: 1) Guide & 8 Curated Sets, 2) Use of English Parts 1-4 Trainer, 3) Writing Studio (140-190w), 4) Speaking Simulator (Parts 1-4), 5) Spanish Traps

import { api, escapeHtml, showToast } from '../api.js';
import { speakText, stopAudio, VoiceRecorder } from '../audio.js';

function countCambridgeWords(text) {
  const tokens = String(text || '').trim().split(/\s+/).filter(Boolean);
  let count = 0;
  for (const tok of tokens) {
    const clean = tok.replace(/[’‘]/g, "'");
    if (clean.includes("'") && !clean.startsWith("'") && !clean.endsWith("'")) count += 2;
    else count += 1;
  }
  return count;
}

function normAnswer(s) {
  return String(s || '')
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export async function renderB2Hub(container, app) {
  let hub = await api.b2Hub();
  await app.refreshSidebar();

  let activeTab = 'guide'; // guide | uoe | writing | speaking | traps

  // UOE state
  let uoePart = 'part1'; // part1 | part2 | part3 | part4
  let uoeIdx = 0;
  let uoeScore = 0;
  let uoeMaxScore = 0;
  let uoeFeedback = null;

  // Writing state
  let selectedPromptId = hub.writing_prompts[0]?.id || 'essay_1';
  let draftId = null;
  let draftTitle = '';
  let draftContent = '';

  // Speaking state
  let spPart = 'part2';
  let spIdx = 0;
  let timerLeft = 60;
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
    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="row-wrap">
            <span class="badge badge-success">🎓 Cambridge B2 First (FCE) · España</span>
            <span class="badge badge-accent">Objetivo: 180–190 pts = Grade A (Nivel C1)</span>
          </div>
          <h1 class="page-title" style="margin-top:8px">Centro de Preparación B2 First</h1>
          <p class="page-subtitle">8 sets oficiales (~170 tarjetas), simulador real de Use of English (Parts 1–4), Writing Studio (140–190 palabras) y Speaking Simulator.</p>
        </div>
      </div>

      <div class="pill-tabs" style="margin-bottom:20px">
        <button class="pill-tab ${activeTab === 'guide' ? 'active' : ''}" data-b2tab="guide">🎯 Guía y 8 Sets B2</button>
        <button class="pill-tab ${activeTab === 'uoe' ? 'active' : ''}" data-b2tab="uoe">📝 Use of English (Parts 1–4)</button>
        <button class="pill-tab ${activeTab === 'writing' ? 'active' : ''}" data-b2tab="writing">✍️ Writing Studio (140–190w)</button>
        <button class="pill-tab ${activeTab === 'speaking' ? 'active' : ''}" data-b2tab="speaking">🗣️ Speaking Simulator</button>
        <button class="pill-tab ${activeTab === 'traps' ? 'active' : ''}" data-b2tab="traps">🇪🇸 Trampas España</button>
      </div>

      <div id="b2TabContent"></div>
    `;

    container.querySelectorAll('[data-b2tab]').forEach((b) => {
      b.addEventListener('click', () => {
        stopTimer();
        stopAudio();
        activeTab = b.dataset.b2tab;
        render();
      });
    });

    const slot = container.querySelector('#b2TabContent');
    if (activeTab === 'guide') renderGuideTab(slot);
    else if (activeTab === 'uoe') renderUoeTab(slot);
    else if (activeTab === 'writing') renderWritingTab(slot);
    else if (activeTab === 'speaking') renderSpeakingTab(slot);
    else if (activeTab === 'traps') renderTrapsTab(slot);
  }

  // ==================== TAB 1: GUIDE & 8 SETS ====================
  function renderGuideTab(slot) {
    const g = hub.guide;
    const sets = hub.pack?.sets || [];

    slot.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>📊 Escala Oficial Cambridge English (España)</h3>
          <p class="small muted mt-12">Se promedian 5 notas (Reading, Use of English, Writing, Listening, Speaking). Con 180+ obtienes certificado de nivel <strong>C1</strong>.</p>
          <div class="stack mt-12">
            ${g.scale
              .map(
                (r) => `
              <div class="between" style="padding:8px 10px; border-radius:8px; background:var(--bg-input)">
                <div><strong>${escapeHtml(r.range)}</strong> · <span class="badge ${r.badge}">${escapeHtml(r.grade)}</span></div>
                <div class="small muted">${escapeHtml(r.cefr)} — ${escapeHtml(r.note)}</div>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          <h3>🇪🇸 Claves para sacar Grade A en España</h3>
          <ul class="stack small" style="padding-left:18px; margin-top:12px">
            ${g.spain_tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
          </ul>
        </div>
      </div>

      <h2 class="mt-20">Las 4 Pruebas Oficiales y Estrategia de Tiempo</h2>
      <div class="grid-4 mt-12">
        ${g.papers
          .map(
            (p) => `
          <div class="card">
            <div class="between">
              <span class="badge badge-accent">${escapeHtml(p.weight)}</span>
              <span class="small muted">⏱️ ${escapeHtml(p.time)}</span>
            </div>
            <h3 class="mt-12" style="font-size:16px">${escapeHtml(p.name)}</h3>
            <div class="small muted">${escapeHtml(p.parts)}</div>
            <p class="small mt-12" style="margin-bottom:0; line-height:1.45">${escapeHtml(p.strategy)}</p>
          </div>`
          )
          .join('')}
      </div>

      <div class="between row-wrap mt-20">
        <div>
          <h2>📚 Pack Oficial Cambridge B2 First (${sets.length} sets listos)</h2>
          <p class="small muted">Haz clic en cualquier set para estudiarlo con Flashcards, SRS, Learn, Spell, Test, Match o Gravity.</p>
        </div>
        <div class="row-wrap">
          <button class="btn btn-primary btn-sm" id="b2StudyAllLearn">⚡ Estudiar TODOS combinados en Learn</button>
          <button class="btn btn-sm" id="b2SyncPack">🔄 Restaurar sets faltantes</button>
        </div>
      </div>

      <div class="grid-3 mt-12">
        ${sets
          .map(
            (s) => `
          <div class="set-card" data-b2-set="${s.id}">
            <div class="between">
              <span class="badge">🇬🇧 B2 First</span>
              <span class="badge ${s.memory_score >= 70 ? 'badge-success' : 'badge-warning'}">Memoria ${s.memory_score}%</span>
            </div>
            <div class="set-card-title">${escapeHtml(s.title)}</div>
            <div class="set-card-desc">${escapeHtml(s.description)}</div>
            <div class="between small muted" style="margin-top:auto">
              <span>${s.card_count} tarjetas</span>
              <span>${s.due_count} pendientes</span>
            </div>
          </div>`
          )
          .join('')}
      </div>
    `;

    slot.querySelectorAll('[data-b2-set]').forEach((el) => {
      el.addEventListener('click', () => app.navigate('set', { id: Number(el.dataset.b2Set) }));
    });
    slot.querySelector('#b2StudyAllLearn')?.addEventListener('click', async () => {
      if (!sets.length) return;
      const combined = await api.combineSets(sets.map((s) => s.id));
      app.navigate('study', { mode: 'learn', combinedSet: combined });
    });
    slot.querySelector('#b2SyncPack')?.addEventListener('click', async () => {
      const res = await api.b2InstallPack();
      hub = await api.b2Hub();
      await app.refreshSidebar();
      showToast(`Pack B2 sincronizado (${res.total_sets} sets disponibles)`, 'ok');
      render();
    });
  }

  // ==================== TAB 2: USE OF ENGLISH TRAINER (PARTS 1–4) ====================
  function renderUoeTab(slot) {
    const list = hub.exercises[uoePart] || [];
    const ex = list[uoeIdx];

    const partMeta = {
      part1: { title: 'Part 1 — Multiple-Choice Cloze', desc: 'Elige la opción exacta (A, B, C o D). Evalúa collocations, phrasal verbs y matices.' },
      part2: { title: 'Part 2 — Open Cloze', desc: 'Escribe UNA sola palabra gramatical (sin contracciones). Evalúa preposiciones, relativos, auxiliares y conectores.' },
      part3: { title: 'Part 3 — Word Formation', desc: 'Transforma la palabra raíz en MAYÚSCULAS. ¡Vigila prefijos negativos y plurales!' },
      part4: { title: 'Part 4 — Key Word Transformations', desc: 'Usa entre 2 y 5 palabras incluyendo la PALABRA CLAVE sin modificarla. Contracciones = 2 palabras. Vale hasta 2 puntos.' },
    };

    if (!ex) {
      const pct = uoeMaxScore ? Math.round((uoeScore / uoeMaxScore) * 100) : 0;
      const estScale = Math.min(190, Math.round(135 + pct * 0.55));
      slot.innerHTML = `
        <div class="card" style="max-width:620px; margin:20px auto; text-align:center; padding:34px">
          <div style="font-size:48px">${pct >= 80 ? '🏆' : pct >= 60 ? '✅' : '💪'}</div>
          <h2 class="mt-12">¡${partMeta[uoePart].title} completado!</h2>
          <p class="mt-12" style="font-size:22px; font-weight:800">${uoeScore} / ${uoeMaxScore} puntos (${pct}%)</p>
          <p class="small muted">Estimación Cambridge Scale en esta parte: <strong>~${estScale} pts</strong> (${estScale >= 180 ? 'Grade A · C1!' : estScale >= 173 ? 'Grade B' : estScale >= 160 ? 'Grade C (Aprobado B2)' : 'Sigue practicando'})</p>
          <div class="row-wrap mt-20" style="justify-content:center">
            <button class="btn btn-primary" id="uoeRetry">🔄 Repetir esta parte</button>
          </div>
        </div>
      `;
      slot.querySelector('#uoeRetry').addEventListener('click', () => {
        uoeIdx = 0; uoeScore = 0; uoeMaxScore = 0; uoeFeedback = null;
        render();
      });
      return;
    }

    slot.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:14px">
        <div class="pill-tabs">
          <button class="pill-tab ${uoePart === 'part1' ? 'active' : ''}" data-uoe="part1">Part 1 (Cloze MC)</button>
          <button class="pill-tab ${uoePart === 'part2' ? 'active' : ''}" data-uoe="part2">Part 2 (Open Cloze)</button>
          <button class="pill-tab ${uoePart === 'part3' ? 'active' : ''}" data-uoe="part3">Part 3 (Word Formation)</button>
          <button class="pill-tab ${uoePart === 'part4' ? 'active' : ''}" data-uoe="part4">Part 4 (Transformations)</button>
        </div>
        <span class="badge badge-success">Puntuación: ${uoeScore} / ${uoeMaxScore} · Pregunta ${uoeIdx + 1}/${list.length}</span>
      </div>

      <div class="card" style="max-width:820px; margin:0 auto; padding:28px">
        <div class="between">
          <h3>${partMeta[uoePart].title}</h3>
          <span class="badge">${uoePart === 'part4' ? '2 puntos' : '1 punto'}</span>
        </div>
        <p class="small muted mt-12">${partMeta[uoePart].desc}</p>

        ${
          uoePart === 'part1'
            ? `
          <div style="font-size:21px; font-weight:700; margin:20px 0; line-height:1.45">${escapeHtml(ex.sentence)}</div>
          <div class="choices-grid">
            ${ex.options
              .map((opt, i) => {
                let cls = '';
                if (uoeFeedback) {
                  if (opt === ex.answer) cls = 'correct';
                  else if (opt === uoeFeedback.user && !uoeFeedback.ok) cls = 'wrong';
                }
                return `<button class="choice-btn ${cls}" data-p1="${i}" ${uoeFeedback ? 'disabled' : ''}>
                          <span class="choice-num">${['A', 'B', 'C', 'D'][i]}</span>
                          <span>${escapeHtml(opt)}</span>
                        </button>`;
              })
              .join('')}
          </div>`
            : uoePart === 'part2' || uoePart === 'part3'
            ? `
          ${uoePart === 'part3' ? `<div class="mt-12"><span class="badge badge-warning" style="font-size:15px; padding:6px 14px">Palabra raíz: ${escapeHtml(ex.root)}</span></div>` : ''}
          <div style="font-size:21px; font-weight:700; margin:18px 0; line-height:1.45">${escapeHtml(ex.sentence)}</div>
          <form id="uoeTextForm" class="row">
            <input class="input" id="uoeInput" autocomplete="off" autofocus placeholder="${uoePart === 'part2' ? 'Escribe UNA sola palabra...' : 'Escribe la palabra transformada...'}" ${uoeFeedback ? 'disabled' : ''} />
            <button class="btn btn-primary" type="submit">${uoeFeedback ? 'Siguiente' : 'Comprobar'}</button>
          </form>`
            : `
          <div class="card mt-12" style="background:var(--bg-input)">
            <div class="small muted">Frase original:</div>
            <div style="font-size:18px; font-weight:700; margin-top:4px">${escapeHtml(ex.s1)}</div>
            <div class="mt-12"><span class="badge badge-warning" style="font-size:15px; padding:5px 14px">KEY WORD: ${escapeHtml(ex.keyword)}</span></div>
            <div class="small muted mt-12">Completa con 2 a 5 palabras (sin cambiar la Key Word):</div>
            <div style="font-size:18px; font-weight:600; margin-top:6px">
              ${escapeHtml(ex.s2_before)} <span style="color:var(--accent)">[ ______ ]</span> ${escapeHtml(ex.s2_after)}
            </div>
          </div>
          <form id="uoeTextForm" class="stack mt-12">
            <div class="row">
              <input class="input" id="uoeInput" autocomplete="off" autofocus placeholder="Escribe aquí las 2–5 palabras del hueco..." ${uoeFeedback ? 'disabled' : ''} />
              <button class="btn btn-primary" type="submit">${uoeFeedback ? 'Siguiente' : 'Corregir (0–2 pts)'}</button>
            </div>
            <div class="small muted" id="uoeWordCountLive">Contador Cambridge: 0 palabras (objetivo: 2–5)</div>
          </form>`
        }

        ${
          uoeFeedback
            ? `
          <div class="feedback-banner ${uoeFeedback.marks > 0 ? 'ok' : 'bad'}">
            <div class="between row-wrap">
              <div>
                <strong>${uoeFeedback.headline}</strong>
                <div class="small mt-12">Respuesta oficial: <strong>${escapeHtml(uoeFeedback.official)}</strong></div>
                <div class="small muted mt-12">💡 ${escapeHtml(ex.explanation)}</div>
              </div>
              <button class="btn btn-primary btn-sm" id="uoeNext">Siguiente →</button>
            </div>
          </div>`
            : ''
        }
      </div>
    `;

    slot.querySelectorAll('[data-uoe]').forEach((b) => {
      b.addEventListener('click', () => {
        uoePart = b.dataset.uoe;
        uoeIdx = 0; uoeScore = 0; uoeMaxScore = 0; uoeFeedback = null;
        render();
      });
    });

    const goNext = async () => {
      uoeIdx++;
      uoeFeedback = null;
      if (uoeIdx >= list.length) {
        await api.recordSession({
          set_id: null,
          mode: `b2_${uoePart}`,
          cards_reviewed: list.length,
          correct_count: uoeScore,
          score: uoeMaxScore ? Math.round((uoeScore / uoeMaxScore) * 100) : 0,
          duration_sec: list.length * 15,
        });
        app.refreshSidebar();
      }
      render();
    };

    slot.querySelector('#uoeNext')?.addEventListener('click', goNext);

    // Part 1 click
    slot.querySelectorAll('[data-p1]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = ex.options[Number(btn.dataset.p1)];
        const ok = chosen === ex.answer;
        uoeMaxScore += 1;
        if (ok) uoeScore += 1;
        uoeFeedback = {
          ok,
          marks: ok ? 1 : 0,
          user: chosen,
          official: ex.answer,
          headline: ok ? '✅ ¡Correcto! (+1 punto)' : `❌ Elegiste "${chosen}" (0 puntos)`,
        };
        render();
      });
    });

    // Live Cambridge word counter for Part 4
    const inp = slot.querySelector('#uoeInput');
    if (inp && uoePart === 'part4') {
      inp.addEventListener('input', () => {
        const wc = countCambridgeWords(inp.value);
        const lbl = slot.querySelector('#uoeWordCountLive');
        if (lbl) {
          lbl.innerHTML = `Contador Cambridge: <strong>${wc} palabra(s)</strong> ${wc < 2 || wc > 5 ? '<span style="color:var(--danger)">(debe estar entre 2 y 5)</span>' : '<span style="color:var(--success)">✓ rango válido</span>'}`;
        }
      });
    }
    if (inp && !uoeFeedback) setTimeout(() => inp.focus(), 10);

    // Parts 2, 3, 4 submit
    slot.querySelector('#uoeTextForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (uoeFeedback) return goNext();
      const val = (inp?.value || '').trim();
      if (!val) return;

      if (uoePart === 'part2' || uoePart === 'part3') {
        const ok = ex.answers.some((a) => normAnswer(a) === normAnswer(val));
        uoeMaxScore += 1;
        if (ok) uoeScore += 1;
        uoeFeedback = {
          ok,
          marks: ok ? 1 : 0,
          user: val,
          official: ex.answers.join(' / '),
          headline: ok ? '✅ ¡Exacto! (+1 punto)' : `❌ Escribiste "${val}" (0 puntos)`,
        };
        render();
      } else {
        // Part 4 official rules: 2-5 words, unchanged KEY WORD, 0 / 1 / 2 marks
        const wc = countCambridgeWords(val);
        const hasKey = new RegExp(`\\b${ex.keyword.toLowerCase()}\\b`, 'i').test(val);
        const nVal = normAnswer(val);
        const exact = ex.answers.some((a) => normAnswer(a) === nVal);
        let marks = 0;
        let reason = '';
        if (!hasKey) {
          marks = 0;
          reason = `Falta la palabra clave exacta "${ex.keyword}" (sin modificar).`;
        } else if (wc < 2 || wc > 5) {
          marks = 0;
          reason = `Usaste ${wc} palabras (Cambridge exige estrictamente de 2 a 5 palabras; las contracciones cuentan como 2).`;
        } else if (exact) {
          marks = 2;
          reason = '¡Transformación perfecta de Grade A!';
        } else if (nVal.includes(normAnswer(ex.part_a)) || nVal.includes(normAnswer(ex.part_b))) {
          marks = 1;
          reason = 'Crédito parcial Cambridge: una de las dos mitades de la estructura es correcta.';
        } else {
          marks = 0;
          reason = 'La estructura no coincide con la transformación esperada.';
        }
        uoeMaxScore += 2;
        uoeScore += marks;
        uoeFeedback = {
          ok: marks === 2,
          marks,
          user: val,
          official: ex.answers[0],
          headline: `${marks === 2 ? '🏆 2/2 puntos' : marks === 1 ? '🟡 1/2 puntos (parcial)' : '❌ 0/2 puntos'} — ${reason}`,
        };
        render();
      }
    });
  }

  // ==================== TAB 3: WRITING STUDIO (140–190 WORDS) ====================
  function renderWritingTab(slot) {
    const prompt = hub.writing_prompts.find((p) => p.id === selectedPromptId) || hub.writing_prompts[0];
    const words = draftContent.trim() ? draftContent.trim().split(/\s+/).filter(Boolean).length : 0;
    const isFormal = prompt.register.toLowerCase().includes('formal') && !prompt.register.toLowerCase().includes('semiformal');
    const hasContraction = /\b(don't|doesn't|didn't|can't|won't|isn't|aren't|haven't|hasn't|i'm|it's|they're|we're|you're|that's)\b/i.test(draftContent);
    const wordBadgeCls = words >= 140 && words <= 190 ? 'badge-success' : words < 140 ? 'badge-warning' : 'badge-danger';

    slot.innerHTML = `
      <div class="grid-2" style="grid-template-columns: 1.35fr 0.85fr; align-items:start">
        <div class="card stack">
          <div class="between row-wrap">
            <select class="select" id="wrPromptSel" style="max-width:340px">
              ${hub.writing_prompts
                .map((p) => `<option value="${p.id}" ${p.id === prompt.id ? 'selected' : ''}>${escapeHtml(p.type)} — ${escapeHtml(p.title)}</option>`)
                .join('')}
            </select>
            <span class="badge ${wordBadgeCls}" id="wrWordBadge" style="font-size:14px; padding:6px 12px">${words} / 140–190 palabras</span>
          </div>

          <div class="card" style="background:var(--bg-input); white-space:pre-line; font-size:14px; line-height:1.5">
            <div class="small muted" style="margin-bottom:6px"><strong>Registro:</strong> ${escapeHtml(prompt.register)}</div>
            ${escapeHtml(prompt.prompt)}
          </div>

          ${
            isFormal && hasContraction
              ? `<div class="feedback-banner bad small">⚠️ <strong>Alerta de Registro Formal:</strong> Has usado contracciones (ej. <em>don't, it's</em>). En un ${escapeHtml(prompt.type)} evita contracciones para no perder puntos en <em>Communicative Achievement</em>.</div>`
              : ''
          }

          <input class="input" id="wrTitle" placeholder="Título de tu texto (obligatorio en Article, Review y Report)..." value="${escapeHtml(draftTitle)}" />
          <textarea class="textarea" id="wrArea" style="min-height:270px; line-height:1.6" placeholder="Empieza a redactar tu texto de 140–190 palabras aquí... Haz clic en las frases de la derecha para insertarlas.">${escapeHtml(draftContent)}</textarea>

          <div class="between row-wrap">
            <span class="small muted">Zona óptima Cambridge: <strong>160–180 palabras</strong></span>
            <div class="row">
              <button class="btn btn-sm" id="wrNewDraft">📄 Limpiar</button>
              <button class="btn btn-primary" id="wrSaveDraft">💾 Guardar borrador</button>
            </div>
          </div>
        </div>

        <div class="stack">
          <div class="card">
            <h4>✅ Checklist Grade A (4 Criterios Cambridge)</h4>
            <div class="stack small mt-12">
              ${prompt.checklist.map((c) => `<label class="row"><input type="checkbox" /> <span>${escapeHtml(c)}</span></label>`).join('')}
            </div>
          </div>

          <div class="card">
            <h4>✨ Banco de Frases Grade A (clic para insertar)</h4>
            <div class="stack mt-12">
              ${Object.entries(hub.writing_phrases)
                .map(
                  ([cat, phrases]) => `
                <div>
                  <div class="field-label">${escapeHtml(cat)}</div>
                  <div class="row-wrap" style="gap:6px">
                    ${phrases
                      .map(
                        (ph) => `<button type="button" class="btn btn-sm" style="font-size:12px; padding:4px 8px" data-ins-phrase="${escapeHtml(ph)}">+ ${escapeHtml(ph.trim())}</button>`
                      )
                      .join('')}
                  </div>
                </div>`
                )
                .join('')}
            </div>
          </div>

          <div class="card">
            <h4>📂 Tus borradores guardados (${hub.drafts.length})</h4>
            <div class="stack mt-12">
              ${
                hub.drafts.length
                  ? hub.drafts
                      .map(
                        (d) => `
                    <div class="between" style="padding:8px; border-radius:8px; background:var(--bg-input)">
                      <div style="cursor:pointer" data-load-draft="${d.id}">
                        <div style="font-weight:700; font-size:13px">${escapeHtml(d.title)}</div>
                        <div class="small muted">${escapeHtml(d.task_type)} · ${d.word_count} palabras</div>
                      </div>
                      <button class="icon-btn-xs" data-del-draft="${d.id}" title="Borrar">✕</button>
                    </div>`
                      )
                      .join('')
                  : `<div class="small muted">Aún no has guardado ningún borrador.</div>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    slot.querySelector('#wrPromptSel').addEventListener('change', (e) => {
      selectedPromptId = e.target.value;
      render();
    });
    slot.querySelector('#wrTitle').addEventListener('input', (e) => (draftTitle = e.target.value));
    const area = slot.querySelector('#wrArea');
    area.addEventListener('input', () => {
      draftContent = area.value;
      const wc = draftContent.trim() ? draftContent.trim().split(/\s+/).filter(Boolean).length : 0;
      const badge = slot.querySelector('#wrWordBadge');
      if (badge) {
        badge.textContent = `${wc} / 140–190 palabras`;
        badge.className = `badge ${wc >= 140 && wc <= 190 ? 'badge-success' : wc < 140 ? 'badge-warning' : 'badge-danger'}`;
      }
    });

    slot.querySelectorAll('[data-ins-phrase]').forEach((b) => {
      b.addEventListener('click', () => {
        const phrase = b.dataset.insPhrase;
        const start = area.selectionStart ?? area.value.length;
        const end = area.selectionEnd ?? area.value.length;
        area.value = area.value.slice(0, start) + phrase + area.value.slice(end);
        draftContent = area.value;
        area.focus();
        area.dispatchEvent(new Event('input'));
      });
    });

    slot.querySelector('#wrNewDraft').addEventListener('click', () => {
      draftId = null;
      draftTitle = '';
      draftContent = '';
      render();
    });

    slot.querySelector('#wrSaveDraft').addEventListener('click', async () => {
      if (!draftContent.trim()) return showToast('Escribe algo antes de guardar', 'err');
      const saved = await api.b2SaveDraft({
        id: draftId,
        prompt_id: prompt.id,
        task_type: prompt.type,
        title: draftTitle.trim() || `${prompt.type} — ${prompt.title}`,
        content: draftContent,
      });
      draftId = saved.id;
      hub = await api.b2Hub();
      showToast(`Borrador guardado (${saved.word_count} palabras)`, 'ok');
      render();
    });

    slot.querySelectorAll('[data-load-draft]').forEach((el) => {
      el.addEventListener('click', () => {
        const d = hub.drafts.find((x) => x.id === Number(el.dataset.loadDraft));
        if (!d) return;
        draftId = d.id;
        selectedPromptId = d.prompt_id || selectedPromptId;
        draftTitle = d.title;
        draftContent = d.content;
        render();
      });
    });

    slot.querySelectorAll('[data-del-draft]').forEach((el) => {
      el.addEventListener('click', async () => {
        await api.b2DeleteDraft(Number(el.dataset.delDraft));
        if (draftId === Number(el.dataset.delDraft)) draftId = null;
        hub = await api.b2Hub();
        showToast('Borrador eliminado', 'ok');
        render();
      });
    });
  }

  // ==================== TAB 4: SPEAKING SIMULATOR (PARTS 1–4) ====================
  function renderSpeakingTab(slot) {
    const prompts = hub.speaking_prompts[spPart] || [];
    const cur = prompts[spIdx % prompts.length];

    const fmtSec = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

    slot.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:14px">
        <div class="pill-tabs">
          <button class="pill-tab ${spPart === 'part1' ? 'active' : ''}" data-sp="part1">Part 1 (Interview)</button>
          <button class="pill-tab ${spPart === 'part2' ? 'active' : ''}" data-sp="part2">Part 2 (Long Turn 1m)</button>
          <button class="pill-tab ${spPart === 'part3' ? 'active' : ''}" data-sp="part3">Part 3 (Collaborative 2m+1m)</button>
          <button class="pill-tab ${spPart === 'part4' ? 'active' : ''}" data-sp="part4">Part 4 (Discussion)</button>
        </div>
        <button class="btn btn-sm" id="spNextPrompt">🔀 Otro tema (${(spIdx % prompts.length) + 1}/${prompts.length})</button>
      </div>

      <div class="grid-2">
        <div class="card stack">
          <div class="between">
            <h3>${escapeHtml(cur.title)}</h3>
            <button class="btn btn-sm btn-primary" id="spReadExaminer">🔊 Escuchar al Examinador (UK)</button>
          </div>
          <div class="card" style="background:var(--bg-input); white-space:pre-line; font-size:15px; line-height:1.6">
            ${escapeHtml(cur.prompt)}
          </div>
          ${cur.followup ? `<div class="small muted"><strong>${escapeHtml(cur.followup)}</strong></div>` : ''}
          ${cur.decision ? `<div class="small muted"><strong>${escapeHtml(cur.decision)}</strong></div>` : ''}

          <div class="card between row-wrap" style="background:var(--bg-elevated)">
            <div>
              <div class="small muted">Cronómetro Oficial</div>
              <div id="spClock" style="font-size:34px; font-weight:800; color:${timerLeft <= 10 ? 'var(--danger)' : 'var(--success)'}">${fmtSec(timerLeft)}</div>
            </div>
            <div class="row-wrap">
              <button class="btn btn-primary btn-sm" id="spTimerToggle">${timerRunning ? '⏸️ Pausar' : '▶️ Iniciar'}</button>
              <button class="btn btn-sm" id="spTimerReset">↺ Reiniciar</button>
              ${cur.followup_seconds ? `<button class="btn btn-sm" id="spTimer30">30s Follow-up</button>` : ''}
              ${cur.decision_seconds ? `<button class="btn btn-sm" id="spTimer60">1m Decisión</button>` : ''}
            </div>
          </div>

          <div class="row-wrap">
            <button class="btn ${isRecording ? 'btn-danger' : 'btn-success'}" id="spRecToggle">
              ${isRecording ? '⏹️ Detener grabación' : '🎙️ Grabar mi respuesta para escucharme'}
            </button>
            ${recordedUrl ? `<audio controls src="${recordedUrl}" style="height:36px"></audio>` : ''}
          </div>
        </div>

        <div class="card stack">
          <h3>✨ Frases Estrella para esta parte</h3>
          <div class="stack small">
            <div><strong>Part 2 (Comparar y Especular):</strong><br/>"Both situations involve..., whereas the first one..." · "It looks as though..." · "They must be feeling..." · "It's hard to tell, but perhaps..."</div>
            <div><strong>Part 3 (Interactuar y Negociar):</strong><br/>"Shall we start with...?" · "What's your take on...?" · "You've got a point there, although..." · "I see where you're coming from, but..." · "So, shall we agree on...?"</div>
            <div><strong>Part 1 & 4 (Desarrollar y Ganar Tiempo):</strong><br/>"That's an interesting question; off the top of my head..." · "Speaking from personal experience..." · "It largely depends on..." · "Not only that, but..."</div>
          </div>
          <div class="feedback-banner ok small">
            <strong>Autoevaluación rápida al escucharte:</strong>
            <ul style="margin:6px 0 0; padding-left:18px">
              <li>¿Evitaste decir <em>es-sport / es-Spain / es-student</em>?</li>
              <li>¿Pronunciaste bien el pasado <code>-ed</code> (<em>walked</em> = /wɔːkt/, no "walk-ed")?</li>
              <li>¿Usaste al menos 2 conectores o modales de especulación?</li>
            </ul>
          </div>
        </div>
      </div>
    `;

    slot.querySelectorAll('[data-sp]').forEach((b) => {
      b.addEventListener('click', () => {
        stopTimer();
        spPart = b.dataset.sp;
        spIdx = 0;
        timerLeft = hub.speaking_prompts[spPart][0].seconds;
        render();
      });
    });

    slot.querySelector('#spNextPrompt').addEventListener('click', () => {
      stopTimer();
      spIdx++;
      const nxt = prompts[spIdx % prompts.length];
      timerLeft = nxt.seconds;
      render();
    });

    slot.querySelector('#spReadExaminer').addEventListener('click', () => {
      speakText(cur.prompt.replace(/[•\n]/g, ' '), 'en-GB', { settings: app.settings });
    });

    slot.querySelector('#spTimerToggle').addEventListener('click', () => {
      if (timerRunning) {
        stopTimer();
        render();
      } else {
        if (timerLeft <= 0) timerLeft = cur.seconds;
        timerRunning = true;
        render();
        timerInterval = setInterval(() => {
          timerLeft--;
          const clk = slot.querySelector('#spClock');
          if (clk) {
            clk.textContent = fmtSec(Math.max(0, timerLeft));
            clk.style.color = timerLeft <= 10 ? 'var(--danger)' : 'var(--success)';
          }
          if (timerLeft <= 0) {
            stopTimer();
            showToast('⏰ ¡Tiempo cumplido! Buen trabajo.', 'ok');
            render();
          }
        }, 1000);
      }
    });

    slot.querySelector('#spTimerReset').addEventListener('click', () => {
      stopTimer();
      timerLeft = cur.seconds;
      render();
    });
    slot.querySelector('#spTimer30')?.addEventListener('click', () => {
      stopTimer();
      timerLeft = 30;
      render();
    });
    slot.querySelector('#spTimer60')?.addEventListener('click', () => {
      stopTimer();
      timerLeft = 60;
      render();
    });

    slot.querySelector('#spRecToggle').addEventListener('click', async () => {
      if (isRecording) {
        const blob = await recorder.stop();
        isRecording = false;
        if (blob) {
          if (recordedUrl) URL.revokeObjectURL(recordedUrl);
          recordedUrl = URL.createObjectURL(blob);
          showToast('Grabación lista para escuchar', 'ok');
        }
        render();
      } else {
        try {
          await recorder.start();
          isRecording = true;
          showToast('Grabando micrófono...');
          render();
        } catch (err) {
          showToast('Error al acceder al micrófono: ' + err.message, 'err');
        }
      }
    });
  }

  // ==================== TAB 5: SPANISH TRAPS CHEAT SHEET ====================
  function renderTrapsTab(slot) {
    const falseFriends = [
      ['actually', 'en realidad (≠ actualmente → currently)'],
      ['sensible', 'sensato/prudente (≠ sensible → sensitive)'],
      ['attend', 'asistir a un evento (≠ ayudar → assist)'],
      ['pretend', 'fingir (≠ pretender → intend)'],
      ['eventually', 'finalmente (≠ posiblemente → possibly)'],
      ['realise', 'darse cuenta (≠ realizar → carry out)'],
      ['compromise', 'acuerdo intermedio (≠ compromiso → commitment)'],
      ['sympathetic', 'comprensivo (≠ simpático → friendly)'],
      ['library', 'biblioteca (≠ librería → bookshop)'],
      ['carpet', 'alfombra (≠ carpeta → folder)'],
    ];
    const grammarTraps = [
      ['depend ON', 'NUNCA "depend of" ❌'],
      ['people ARE', '"People" es siempre plural (NUNCA "people is" ❌)'],
      ['It is important...', 'Nunca omitas el sujeto "It" (NUNCA "Is important" ❌)'],
      ['suggest + -ing', 'I suggest taking the train (NUNCA "suggest to take" ❌)'],
      ['advice / news / information', 'Incontables: NUNCA llevan -s ni "an advice" ❌'],
      ['I agree with you', 'NUNCA "I am agree" ❌'],
      ['explain it TO me', 'NUNCA "explain me" ❌'],
    ];
    const pronTraps = [
      ['sport / Spain / student', 'Empieza directamente en /s/, sin añadir "e-" delante'],
      ['comfortable / vegetables', 'Acento fuerte en la 1.ª sílaba: /ˈkʌmf.tə.bəl/, /ˈvedʒ.tə.bəlz/'],
      ['walked / stopped / worked', 'Terminación -ed suena /t/ en una sola sílaba, no "walk-ed"'],
      ['pronunciation', 'Sin "o" en la segunda sílaba: /prəˌnʌn.siˈeɪ.ʃən/'],
    ];

    slot.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>⚠️ Top 10 False Friends (Haz clic en 🔊 para oír)</h3>
          <div class="stack mt-12">
            ${falseFriends
              .map(
                ([en, es]) => `
              <div class="between" style="padding:7px 10px; border-radius:8px; background:var(--bg-input)">
                <div><strong>${en}</strong> — <span class="small muted">${es}</span></div>
                <button class="icon-btn-xs" data-say="${en}" title="Escuchar">🔊</button>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="stack">
          <div class="card">
            <h3>🧱 Errores Gramaticales Clásicos de España</h3>
            <div class="stack mt-12">
              ${grammarTraps
                .map(
                  ([ok, note]) => `
                <div style="padding:7px 10px; border-radius:8px; background:var(--bg-input)">
                  <strong style="color:var(--success)">✅ ${ok}</strong> · <span class="small muted">${note}</span>
                </div>`
                )
                .join('')}
            </div>
          </div>

          <div class="card">
            <h3>🗣️ Trampas de Pronunciación (Speaking)</h3>
            <div class="stack mt-12">
              ${pronTraps
                .map(
                  ([w, note]) => `
                <div class="between" style="padding:7px 10px; border-radius:8px; background:var(--bg-input)">
                  <div><strong>${w}</strong><div class="small muted">${note}</div></div>
                  <button class="icon-btn-xs" data-say="${w.split('/')[0].trim()}" title="Escuchar">🔊</button>
                </div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    slot.querySelectorAll('[data-say]').forEach((b) => {
      b.addEventListener('click', () => speakText(b.dataset.say, 'en-GB', { settings: app.settings }));
    });
  }

  render();
}
