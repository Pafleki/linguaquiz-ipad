// Settings, TTS Voice Picker, Windows Offline Voice Guide, Backup & Restore

import { api, escapeHtml, showToast } from '../api.js';
import { getAvailableVoices, getNeuralCatalog, hasVoiceForLang, speakText } from '../audio.js';

export async function renderSettings(container, app) {
  const [settings, neural] = await Promise.all([api.getSettings(), getNeuralCatalog()]);
  const voices = getAvailableVoices();
  const hasFr = neural.available || hasVoiceForLang('fr');

  function voiceOptions(langCode, selectedName) {
    const neuralList = (neural.voices && neural.voices[langCode]) || [];
    const prefix = langCode.slice(0, 2).toLowerCase();
    const browserMatching = voices.filter((v) => (v.lang || '').toLowerCase().startsWith(prefix));
    return (
      `<option value="">✨ Automática (${neural.available ? 'Voz Neuronal Natural' : 'mejor voz local'})</option>` +
      (neural.available && neuralList.length
        ? `<optgroup label="🎙️ Voces Neuronales Naturales (Recomendadas)">` +
          neuralList
            .map(
              (v) =>
                `<option value="${escapeHtml(v.id)}" ${v.id === selectedName ? 'selected' : ''}>${escapeHtml(v.label)}</option>`
            )
            .join('') +
          `</optgroup>`
        : '') +
      (browserMatching.length
        ? `<optgroup label="💻 Voces locales del sistema (fallback offline)">` +
          browserMatching
            .map(
              (v) =>
                `<option value="${escapeHtml(v.name)}" ${v.name === selectedName ? 'selected' : ''}>${escapeHtml(v.name)} (${v.lang})</option>`
            )
            .join('') +
          `</optgroup>`
        : '')
    );
  }

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">⚙️ Ajustes, Voces TTS y Copias de Seguridad</h1>
        <p class="page-subtitle">Personaliza la pronunciación de Inglés/Francés, reglas de corrección y respaldos locales.</p>
      </div>
      <button class="btn btn-primary" id="setSaveBtn">💾 Guardar Ajustes</button>
    </div>

    <div class="grid-2">
      <div class="card stack">
        <h3>🔊 Pronunciación y Voces (TTS)</h3>
        <div class="feedback-banner ok small">
          <strong>Voces Nativas de iPadOS (100 % Offline):</strong> En tu iPad puedes descargar gratis voces de calidad estudio (<em>Mejoradas / Premium</em>) en:<br/>
          <strong>Ajustes → Accesibilidad → Contenido leído → Voces</strong> (recomendadas: <em>Daniel / Serena</em> en inglés, <em>Thomas / Audrey</em> en francés, <em>Mónica / Jorge</em> en español y <em>Xander / Ellen</em> en neerlandés).
        </div>

        <div>
          <label class="field-label">🇬🇧 Voz Inglés (UK)</label>
          <div class="row">
            <select class="select" id="vEnGb">${voiceOptions('en-GB', settings.voices?.['en-GB'])}</select>
            <button class="btn btn-sm" id="testEnGb">🔊 Probar</button>
          </div>
        </div>
        <div>
          <label class="field-label">🇺🇸 Voz Inglés (US)</label>
          <div class="row">
            <select class="select" id="vEnUs">${voiceOptions('en-US', settings.voices?.['en-US'])}</select>
            <button class="btn btn-sm" id="testEnUs">🔊 Probar</button>
          </div>
        </div>
        <div>
          <label class="field-label">🇫🇷 Voz Francés</label>
          <div class="row">
            <select class="select" id="vFr">${voiceOptions('fr-FR', settings.voices?.['fr-FR'])}</select>
            <button class="btn btn-sm" id="testFr">🔊 Probar</button>
          </div>
        </div>
        <div>
          <label class="field-label">🇪🇸 Voz Español</label>
          <div class="row">
            <select class="select" id="vEs">${voiceOptions('es-ES', settings.voices?.['es-ES'])}</select>
            <button class="btn btn-sm" id="testEs">🔊 Probar</button>
          </div>
        </div>
        <div>
          <label class="field-label">🇳🇱 Voz Neerlandés (NL)</label>
          <div class="row">
            <select class="select" id="vNl">${voiceOptions('nl-NL', settings.voices?.['nl-NL'])}</select>
            <button class="btn btn-sm" id="testNl">🔊 Probar</button>
          </div>
        </div>
        <div>
          <label class="field-label">🇧🇪 Voz Neerlandés (Vlaams / BE)</label>
          <div class="row">
            <select class="select" id="vNlBe">${voiceOptions('nl-BE', settings.voices?.['nl-BE'])}</select>
            <button class="btn btn-sm" id="testNlBe">🔊 Probar</button>
          </div>
        </div>
        <div>
          <label class="field-label">Velocidad por defecto (${settings.tts_rate || 1.0}x)</label>
          <select class="select" id="setRate">
            <option value="0.65" ${Number(settings.tts_rate) === 0.65 ? 'selected' : ''}>🐢 Lenta (0.65x — ideal principiantes)</option>
            <option value="0.85" ${Number(settings.tts_rate) === 0.85 ? 'selected' : ''}>Pausada (0.85x)</option>
            <option value="1" ${Number(settings.tts_rate) === 1 ? 'selected' : ''}>Normal (1.0x)</option>
            <option value="1.15" ${Number(settings.tts_rate) === 1.15 ? 'selected' : ''}>Rápida (1.15x)</option>
          </select>
        </div>
      </div>

      <div class="card stack">
        <h3>🎯 Estudio y Corrección (Smart Grading)</h3>
        <div>
          <label class="field-label">Nivel de corrección por defecto</label>
          <select class="select" id="setGrading">
            <option value="strict" ${settings.default_grading === 'strict' ? 'selected' : ''}>Estricto (exige ortografía y tildes exactas)</option>
            <option value="moderate" ${settings.default_grading === 'moderate' ? 'selected' : ''}>Moderado (tolera tildes omitidas y 1 fallo tipográfico)</option>
            <option value="relaxed" ${settings.default_grading === 'relaxed' ? 'selected' : ''}>Relajado / Smart (ignora artículos y pequeños errores)</option>
          </select>
        </div>
        <div>
          <label class="field-label">Meta diaria de tarjetas</label>
          <input type="number" min="5" max="500" class="input" id="setDailyGoal" value="${settings.daily_goal || 20}" />
        </div>
        <div>
          <label class="field-label">Tamaño de ronda en Learn</label>
          <input type="number" min="3" max="20" class="input" id="setRoundSize" value="${settings.learn_round_size || 7}" />
        </div>
        <label class="row small">
          <input type="checkbox" id="setReqOne" ${settings.require_one_answer !== false ? 'checked' : ''} />
          <span>Aceptar cualquiera de los sinónimos separados por <code>/</code>, <code>,</code> o <code>;</code></span>
        </label>
        <label class="row small">
          <input type="checkbox" id="setIgnParen" ${settings.ignore_parentheses !== false ? 'checked' : ''} />
          <span>Ignorar aclaraciones opcionales entre paréntesis <code>(...)</code></span>
        </label>
      </div>
    </div>

    <div class="card mt-20">
      <h3>Copia de Seguridad Offline (.json)</h3>
      <p class="small muted mt-12">Todos tus sets, tarjetas, XP y progreso SRS se guardan localmente en la memoria de tu iPad (IndexedDB). Descarga una copia de seguridad en 1 toque o restáurala cuando quieras.</p>
      <div class="row-wrap mt-12">
        <button class="btn btn-primary" id="setExportBackup">⬇️ Descargar Backup (.json)</button>
        <label class="btn">
          ⬆️ Restaurar Backup (.json)
          <input type="file" accept=".json" id="setRestoreFile" hidden />
        </label>
      </div>
    </div>
  `;

  const collectVoices = () => ({
    'en-GB': container.querySelector('#vEnGb').value,
    'en-US': container.querySelector('#vEnUs').value,
    'fr-FR': container.querySelector('#vFr').value,
    'es-ES': container.querySelector('#vEs').value,
    'nl-NL': container.querySelector('#vNl').value,
    'nl-BE': container.querySelector('#vNlBe').value,
  });

  container.querySelector('#testEnGb').addEventListener('click', () =>
    speakText("I'm looking forward to learning English every day.", 'en-GB', {
      rate: Number(container.querySelector('#setRate').value),
      settings: { voices: collectVoices() },
    })
  );
  container.querySelector('#testEnUs').addEventListener('click', () =>
    speakText('Spaced repetition makes vocabulary stick effortlessly.', 'en-US', {
      rate: Number(container.querySelector('#setRate').value),
      settings: { voices: collectVoices() },
    })
  );
  container.querySelector('#testFr').addEventListener('click', () =>
    speakText("Bonjour ! J'ai hâte d'apprendre le français aujourd'hui.", 'fr-FR', {
      rate: Number(container.querySelector('#setRate').value),
      settings: { voices: collectVoices() },
    })
  );
  container.querySelector('#testEs').addEventListener('click', () =>
    speakText('¡Hola! Bienvenido a LinguaQuiz.', 'es-ES', {
      rate: Number(container.querySelector('#setRate').value),
      settings: { voices: collectVoices() },
    })
  );
  container.querySelector('#testNl').addEventListener('click', () =>
    speakText('Goedendag! Welkom bij LinguaQuiz voor het CNaVT C1 examen.', 'nl-NL', {
      rate: Number(container.querySelector('#setRate').value),
      settings: { voices: collectVoices() },
    })
  );
  container.querySelector('#testNlBe').addEventListener('click', () =>
    speakText('Goedendag! Veel succes met uw voorbereiding op het examen Nederlands.', 'nl-BE', {
      rate: Number(container.querySelector('#setRate').value),
      settings: { voices: collectVoices() },
    })
  );

  container.querySelector('#setSaveBtn').addEventListener('click', async () => {
    const updated = await api.updateSettings({
      voices: collectVoices(),
      tts_rate: Number(container.querySelector('#setRate').value),
      default_grading: container.querySelector('#setGrading').value,
      daily_goal: Number(container.querySelector('#setDailyGoal').value) || 20,
      learn_round_size: Number(container.querySelector('#setRoundSize').value) || 7,
      require_one_answer: container.querySelector('#setReqOne').checked,
      ignore_parentheses: container.querySelector('#setIgnParen').checked,
    });
    app.settings = updated;
    showToast('Ajustes guardados', 'ok');
  });

  container.querySelector('#setExportBackup')?.addEventListener('click', async () => {
    await api.downloadBackup();
    showToast('Backup descargado (.json)', 'ok');
  });

  container.querySelector('#setRestoreFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm('¿Restaurar esta copia de seguridad? Reemplazará los datos actuales.')) return;
    try {
      await api.restoreBackup(file);
      showToast('Backup restaurado correctamente', 'ok');
      await app.refreshSidebar();
      app.navigate('dashboard');
    } catch (err) {
      showToast(err.message || 'Error al restaurar', 'err');
    }
  });
}
