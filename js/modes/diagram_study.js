// Interactive Diagram Study Mode (Hotspots / Image Occlusion)

import { api, escapeHtml, langLabel } from '../api.js';
import { createAccentBar } from '../accent_bar.js';
import { speakText } from '../audio.js';
import { gradeAnswer } from '../grading.js';

export function renderDiagramStudy(container, app, set) {
  const pins = (set.cards || []).filter((c) => c.hotspot_x != null && c.hotspot_y != null);
  let mode = 'click'; // 'click' (find pin on image) | 'type' (write term for highlighted pin)
  let order = pins.slice().sort(() => Math.random() - 0.5);
  let idx = 0;
  let solvedIds = new Set();
  let feedback = '';

  function draw() {
    if (!pins.length || !set.diagram_image) {
      container.innerHTML = `<div class="card" style="text-align:center; padding:36px"><h3>Este set no tiene pines de diagrama configurados</h3><button class="btn mt-12" id="dgEdit">✏️ Editar Diagrama</button></div>`;
      container.querySelector('#dgEdit').addEventListener('click', () => app.navigate('edit-set', { id: set.id }));
      return;
    }

    if (idx >= order.length) {
      api.recordSession({ set_id: set.id, mode: 'diagram', cards_reviewed: order.length, correct_count: solvedIds.size });
      container.innerHTML = `
        <div class="card" style="max-width:540px; margin:32px auto; text-align:center; padding:34px">
          <div style="font-size:48px">🗺️</div>
          <h1 class="mt-12">¡Diagrama completado!</h1>
          <p class="muted mt-12">Has completado los ${order.length} pines interactivos.</p>
          <div class="row-wrap mt-20" style="justify-content:center">
            <button class="btn btn-primary" id="dgAgain">🔄 Repetir</button>
            <button class="btn" id="dgBack">← Volver al Set</button>
          </div>
        </div>
      `;
      container.querySelector('#dgAgain').addEventListener('click', () => {
        idx = 0;
        solvedIds.clear();
        order = pins.slice().sort(() => Math.random() - 0.5);
        draw();
      });
      container.querySelector('#dgBack').addEventListener('click', () => app.navigate('set', { id: set.id }));
      return;
    }

    const cur = order[idx];

    container.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:14px">
        <div class="row">
          <button class="btn btn-sm" id="dgExit">← Salir</button>
          <h3>🗺️ Diagrama — ${escapeHtml(set.title)}</h3>
        </div>
        <div class="pill-tabs">
          <button class="pill-tab ${mode === 'click' ? 'active' : ''}" data-dm="click">👆 Señalar en imagen</button>
          <button class="pill-tab ${mode === 'type' ? 'active' : ''}" data-dm="type">✍️ Escribir etiqueta</button>
        </div>
      </div>

      <div class="card" style="margin-bottom:14px">
        ${
          mode === 'click'
            ? `<div class="between">
                 <div><span class="small muted">Haz clic en el pin que corresponde a:</span>
                 <div style="font-size:22px; font-weight:800">${escapeHtml(cur.term)} <span class="muted small">(${escapeHtml(cur.definition)})</span></div></div>
                 <button class="icon-btn" id="dgSpeak">🔊</button>
               </div>`
            : `<form id="dgTypeForm">
                 <label class="field-label">Escribe el término en ${langLabel(set.term_lang)} para el pin iluminado (amarillo)</label>
                 <div class="row">
                   <input class="input" id="dgInput" autocomplete="off" autofocus placeholder="Escribe aquí..." />
                   <button class="btn btn-primary" type="submit">Comprobar</button>
                 </div>
                 <div id="dgAcc"></div>
               </form>`
        }
        ${feedback ? `<div class="small mt-12" style="color:var(--warning)">${escapeHtml(feedback)}</div>` : ''}
      </div>

      <div style="text-align:center">
        <div class="diagram-stage">
          <img src="${set.diagram_image}" alt="Diagrama" />
          ${pins
            .map(
              (p, i) => `
            <button type="button" class="diagram-pin ${solvedIds.has(p.id) ? 'solved' : ''} ${mode === 'type' && p.id === cur.id ? 'active' : ''}"
              data-pin-id="${p.id}" style="left:${p.hotspot_x}%; top:${p.hotspot_y}%">${i + 1}</button>`
            )
            .join('')}
        </div>
      </div>
    `;

    container.querySelector('#dgExit').addEventListener('click', () => app.navigate('set', { id: set.id }));
    container.querySelectorAll('[data-dm]').forEach((b) => {
      b.addEventListener('click', () => {
        mode = b.dataset.dm;
        idx = 0;
        solvedIds.clear();
        feedback = '';
        draw();
      });
    });
    container.querySelector('#dgSpeak')?.addEventListener('click', () => speakText(cur.term, set.term_lang, { settings: app.settings }));

    if (mode === 'click') {
      container.querySelectorAll('[data-pin-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = Number(btn.dataset.pinId);
          if (pid === cur.id) {
            solvedIds.add(pid);
            feedback = '';
            speakText(cur.term, set.term_lang, { settings: app.settings });
            idx++;
            draw();
          } else {
            const wrong = pins.find((x) => x.id === pid);
            feedback = `Ese pin es "${wrong?.term}". ¡Intenta de nuevo!`;
            draw();
          }
        });
      });
    } else {
      const inp = container.querySelector('#dgInput');
      container.querySelector('#dgAcc').appendChild(createAccentBar(set.term_lang, inp));
      setTimeout(() => inp.focus(), 10);
      container.querySelector('#dgTypeForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const res = gradeAnswer(inp.value, cur.term, { level: app.settings.default_grading || 'moderate' });
        if (res.correct) {
          solvedIds.add(cur.id);
          feedback = '';
          idx++;
          draw();
        } else {
          feedback = `Incorrecto. Pista: ${cur.definition} (Correcta: ${cur.term})`;
          draw();
        }
      });
    }
  }

  draw();
}
