// Mode 6: Test (Configurable practice exam: True/False, Multiple Choice, Matching, Written)

import { api, escapeHtml, langLabel } from '../api.js';
import { createAccentBar } from '../accent_bar.js';
import { buildCharDiffHtml, gradeAnswer } from '../grading.js';

export function renderTestMode(container, app, set) {
  const allCards = (set.cards || []).map((c) => ({ ...c }));
  let config = {
    count: Math.min(20, allCards.length),
    tf: true,
    mc: true,
    match: allCards.length >= 4,
    written: true,
    answerWith: 'term',
    grading: app.settings.default_grading || 'moderate',
    onlyStarred: false,
  };

  let questions = [];
  let submitted = false;
  let startTime = Date.now();

  function pair(c) {
    return config.answerWith === 'term'
      ? { prompt: c.definition, target: c.term, targetLang: set.term_lang, card: c }
      : { prompt: c.term, target: c.definition, targetLang: set.def_lang, card: c };
  }

  function generateTest(customCards = null) {
    const source = (customCards || (config.onlyStarred ? allCards.filter((c) => c.starred) : allCards))
      .slice()
      .sort(() => Math.random() - 0.5)
      .slice(0, config.count);

    const enabledTypes = [];
    if (config.tf && allCards.length >= 2) enabledTypes.push('tf');
    if (config.mc && allCards.length >= 2) enabledTypes.push('mc');
    if (config.match && source.length >= 4) enabledTypes.push('match');
    if (config.written) enabledTypes.push('written');
    if (!enabledTypes.length) enabledTypes.push('written');

    questions = [];
    let idx = 0;

    // Reserve up to 4 cards for a Matching block if enabled
    if (enabledTypes.includes('match') && source.length >= 4) {
      const mCards = source.slice(0, Math.min(5, Math.max(4, Math.floor(source.length * 0.25))));
      const pairs = mCards.map(pair);
      const shuffledTargets = pairs.map((p) => p.target).sort(() => Math.random() - 0.5);
      questions.push({
        type: 'match',
        pairs,
        shuffledTargets,
        answers: pairs.map(() => ''),
      });
      idx = mCards.length;
    }

    const otherTypes = enabledTypes.filter((t) => t !== 'match');
    for (let i = idx; i < source.length; i++) {
      const t = otherTypes[(i - idx) % otherTypes.length] || 'written';
      const p = pair(source[i]);
      if (t === 'tf') {
        const isTrue = Math.random() < 0.5;
        let shown = p.target;
        if (!isTrue) {
          const other = allCards.find((x) => x.id !== p.card.id);
          shown = other ? pair(other).target : p.target;
        }
        questions.push({ type: 'tf', ...p, shown, expectedBool: shown === p.target, answer: null });
      } else if (t === 'mc') {
        const distractors = allCards
          .filter((x) => x.id !== p.card.id)
          .sort(() => Math.random() - 0.5)
          .slice(0, 3)
          .map((x) => pair(x).target);
        const choices = [p.target, ...distractors].sort(() => Math.random() - 0.5);
        questions.push({ type: 'mc', ...p, choices, answer: null });
      } else {
        questions.push({ type: 'written', ...p, answer: '', overridden: false });
      }
    }

    submitted = false;
    startTime = Date.now();
    renderExam();
  }

  function renderSetup() {
    container.innerHTML = `
      <div class="card" style="max-width:620px; margin:20px auto; padding:28px">
        <div class="between">
          <h2>📝 Configurar Examen — ${escapeHtml(set.title)}</h2>
          <button class="btn btn-sm" id="tsBack">← Volver</button>
        </div>
        <div class="stack mt-20">
          <div class="grid-2">
            <div>
              <label class="field-label">Número de preguntas (máx. ${allCards.length})</label>
              <input type="number" class="input" id="tsCount" min="1" max="${allCards.length}" value="${config.count}" />
            </div>
            <div>
              <label class="field-label">Responder en</label>
              <select class="select" id="tsDir">
                <option value="term" ${config.answerWith === 'term' ? 'selected' : ''}>${langLabel(set.term_lang)}</option>
                <option value="definition" ${config.answerWith === 'definition' ? 'selected' : ''}>${langLabel(set.def_lang)}</option>
              </select>
            </div>
          </div>

          <div>
            <label class="field-label">Tipos de preguntas</label>
            <div class="grid-2">
              <label class="row small"><input type="checkbox" id="tsTf" ${config.tf ? 'checked' : ''} /> Verdadero / Falso</label>
              <label class="row small"><input type="checkbox" id="tsMc" ${config.mc ? 'checked' : ''} /> Opción múltiple</label>
              <label class="row small"><input type="checkbox" id="tsMatch" ${config.match ? 'checked' : ''} /> Emparejar</label>
              <label class="row small"><input type="checkbox" id="tsWr" ${config.written ? 'checked' : ''} /> Escrito</label>
            </div>
          </div>

          <div class="grid-2">
            <div>
              <label class="field-label">Corrección escrita</label>
              <select class="select" id="tsGrade">
                <option value="strict" ${config.grading === 'strict' ? 'selected' : ''}>Estricto</option>
                <option value="moderate" ${config.grading === 'moderate' ? 'selected' : ''}>Moderado</option>
                <option value="relaxed" ${config.grading === 'relaxed' ? 'selected' : ''}>Relajado</option>
              </select>
            </div>
            <label class="row small" style="align-self:end; padding-bottom:10px">
              <input type="checkbox" id="tsStar" ${config.onlyStarred ? 'checked' : ''} /> Solo tarjetas ⭐
            </label>
          </div>

          <button class="btn btn-primary btn-lg mt-12" id="tsStart">Comenzar Examen →</button>
        </div>
      </div>
    `;

    container.querySelector('#tsBack').addEventListener('click', () => app.navigate('set', { id: set.id }));
    container.querySelector('#tsStart').addEventListener('click', () => {
      config.count = Math.max(1, Math.min(allCards.length, Number(container.querySelector('#tsCount').value) || 10));
      config.answerWith = container.querySelector('#tsDir').value;
      config.tf = container.querySelector('#tsTf').checked;
      config.mc = container.querySelector('#tsMc').checked;
      config.match = container.querySelector('#tsMatch').checked;
      config.written = container.querySelector('#tsWr').checked;
      config.grading = container.querySelector('#tsGrade').value;
      config.onlyStarred = container.querySelector('#tsStar').checked;
      generateTest();
    });
  }

  function evaluateAll() {
    let total = 0;
    let right = 0;
    const wrongCards = [];

    for (const q of questions) {
      if (q.type === 'match') {
        q.pairResults = q.pairs.map((p, i) => {
          total++;
          const ok = q.answers[i] === p.target;
          if (ok) right++;
          else wrongCards.push(p.card);
          return ok;
        });
      } else if (q.type === 'tf') {
        total++;
        q.isCorrect = q.answer === q.expectedBool;
        if (q.isCorrect) right++;
        else wrongCards.push(q.card);
      } else if (q.type === 'mc') {
        total++;
        q.isCorrect = q.answer === q.target;
        if (q.isCorrect) right++;
        else wrongCards.push(q.card);
      } else {
        total++;
        const g = gradeAnswer(q.answer, q.target, {
          level: config.grading,
          requireOneAnswer: app.settings.require_one_answer,
          ignoreParentheses: app.settings.ignore_parentheses,
        });
        q.isCorrect = q.overridden || g.correct;
        q.gradeReason = g.reason;
        if (q.isCorrect) right++;
        else wrongCards.push(q.card);
      }
    }
    return { total, right, pct: total ? Math.round((right / total) * 100) : 0, wrongCards };
  }

  function renderExam() {
    const score = submitted ? evaluateAll() : null;

    container.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:16px">
        <div class="row">
          <button class="btn btn-sm" id="exBack">← Configurar</button>
          <h3>📝 Examen — ${escapeHtml(set.title)}</h3>
        </div>
        ${
          submitted
            ? `<div class="row-wrap">
                 <span class="badge ${score.pct >= 70 ? 'badge-success' : 'badge-danger'}" style="font-size:15px; padding:6px 14px">Nota: ${score.pct}% (${score.right}/${score.total})</span>
                 ${score.wrongCards.length ? `<button class="btn btn-primary btn-sm" id="exRetryWrong">🔁 Repetir solo los ${score.wrongCards.length} fallos</button>` : ''}
                 <button class="btn btn-sm" id="exNew">🔄 Nuevo examen</button>
               </div>`
            : ''
        }
      </div>

      <div class="stack" id="exQuestions"></div>

      ${
        !submitted
          ? `<div style="text-align:center; margin-top:24px"><button class="btn btn-primary btn-lg" id="exSubmit">✅ Entregar y Corregir Examen</button></div>`
          : ''
      }
    `;

    const list = container.querySelector('#exQuestions');
    questions.forEach((q, qi) => {
      const box = document.createElement('div');
      box.className = 'card';

      if (q.type === 'tf') {
        box.innerHTML = `
          <div class="between small muted"><span>Pregunta ${qi + 1} · Verdadero / Falso</span></div>
          <div class="grid-2 mt-12" style="align-items:center">
            <div><span class="small muted">Pregunta</span><div style="font-size:18px; font-weight:700">${escapeHtml(q.prompt)}</div></div>
            <div><span class="small muted">Propuesta</span><div style="font-size:18px; font-weight:700">${escapeHtml(q.shown)}</div></div>
          </div>
          <div class="choices-grid">
            <button type="button" class="choice-btn ${q.answer === true ? 'selected' : ''} ${submitted ? (q.expectedBool === true ? 'correct' : q.answer === true ? 'wrong' : '') : ''}" data-tf="true" ${submitted ? 'disabled' : ''}>Verdadero</button>
            <button type="button" class="choice-btn ${q.answer === false ? 'selected' : ''} ${submitted ? (q.expectedBool === false ? 'correct' : q.answer === false ? 'wrong' : '') : ''}" data-tf="false" ${submitted ? 'disabled' : ''}>Falso</button>
          </div>
          ${submitted && !q.isCorrect ? `<div class="small muted mt-12">Correcta: <strong>${escapeHtml(q.target)}</strong></div>` : ''}
        `;
        box.querySelectorAll('[data-tf]').forEach((b) => {
          b.addEventListener('click', () => {
            q.answer = b.dataset.tf === 'true';
            renderExam();
          });
        });
      } else if (q.type === 'mc') {
        box.innerHTML = `
          <div class="small muted">Pregunta ${qi + 1} · Opción múltiple</div>
          <div style="font-size:19px; font-weight:700; margin-top:8px">${escapeHtml(q.prompt)}</div>
          <div class="choices-grid">
            ${q.choices
              .map(
                (ch, ci) => `<button type="button" class="choice-btn ${q.answer === ch ? 'selected' : ''} ${
                  submitted ? (ch === q.target ? 'correct' : q.answer === ch ? 'wrong' : '') : ''
                }" data-mc="${ci}" ${submitted ? 'disabled' : ''}><span class="choice-num">${ci + 1}</span><span>${escapeHtml(ch)}</span></button>`
              )
              .join('')}
          </div>
        `;
        box.querySelectorAll('[data-mc]').forEach((b) => {
          b.addEventListener('click', () => {
            q.answer = q.choices[Number(b.dataset.mc)];
            renderExam();
          });
        });
      } else if (q.type === 'match') {
        box.innerHTML = `
          <div class="small muted">Bloque ${qi + 1} · Emparejar</div>
          <div class="stack mt-12">
            ${q.pairs
              .map(
                (p, pi) => `
              <div class="grid-2" style="align-items:center">
                <div style="font-weight:700">${pi + 1}. ${escapeHtml(p.prompt)}</div>
                <div>
                  <select class="select" data-mp="${pi}" ${submitted ? 'disabled' : ''}>
                    <option value="">-- Elegir pareja --</option>
                    ${q.shuffledTargets.map((t) => `<option value="${escapeHtml(t)}" ${q.answers[pi] === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
                  </select>
                  ${
                    submitted
                      ? q.pairResults[pi]
                        ? `<span class="small" style="color:var(--success)">✅ Correcto</span>`
                        : `<span class="small" style="color:var(--danger)">❌ Correcta: <strong>${escapeHtml(p.target)}</strong></span>`
                      : ''
                  }
                </div>
              </div>`
              )
              .join('')}
          </div>
        `;
        box.querySelectorAll('[data-mp]').forEach((sel) => {
          sel.addEventListener('change', (e) => (q.answers[Number(sel.dataset.mp)] = e.target.value));
        });
      } else {
        box.innerHTML = `
          <div class="small muted">Pregunta ${qi + 1} · Escrito (${langLabel(q.targetLang)})</div>
          <div style="font-size:19px; font-weight:700; margin:8px 0">${escapeHtml(q.prompt)}</div>
          <input class="input" data-wr placeholder="Escribe tu respuesta..." value="${escapeHtml(q.answer)}" ${submitted ? 'disabled' : ''} />
          <div data-acc></div>
          ${
            submitted
              ? `<div class="feedback-banner ${q.isCorrect ? 'ok' : 'bad'}">
                   <div class="between row-wrap">
                     <div>
                       <strong>${q.isCorrect ? '✅ Correcta' : '❌ Incorrecta'}</strong>
                       ${!q.isCorrect ? `<div class="small mt-12">Tu respuesta: ${buildCharDiffHtml(q.answer, q.target)} · Correcta: <strong>${escapeHtml(q.target)}</strong></div>` : ''}
                     </div>
                     ${!q.isCorrect ? `<button type="button" class="btn btn-sm" data-ovr>✓ Anular: era correcta</button>` : ''}
                   </div>
                 </div>`
              : ''
          }
        `;
        const inp = box.querySelector('[data-wr]');
        inp.addEventListener('input', (e) => (q.answer = e.target.value));
        if (!submitted) box.querySelector('[data-acc]').appendChild(createAccentBar(q.targetLang, inp));
        box.querySelector('[data-ovr]')?.addEventListener('click', () => {
          q.overridden = true;
          renderExam();
        });
      }

      list.appendChild(box);
    });

    container.querySelector('#exBack').addEventListener('click', renderSetup);
    container.querySelector('#exNew')?.addEventListener('click', () => generateTest());
    container.querySelector('#exRetryWrong')?.addEventListener('click', () => generateTest(score.wrongCards));
    container.querySelector('#exSubmit')?.addEventListener('click', async () => {
      submitted = true;
      const res = evaluateAll();
      await api.recordSession({
        set_id: set.id || null,
        mode: 'test',
        cards_reviewed: res.total,
        correct_count: res.right,
        score: res.pct,
        duration_sec: Math.round((Date.now() - startTime) / 1000),
      });
      app.refreshSidebar();
      renderExam();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  renderSetup();
}
