// Offline-First API Adapter for LinguaQuiz iPadOS PWA (100% IndexedDB, zero server needed)

import * as engine from './local_engine.js';

export function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 3000);
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export const api = {
  dashboard: () => engine.getDashboardStats(),
  getSettings: () => engine.getSettings(),
  updateSettings: (data) => engine.updateSettings(data),

  listFolders: () => engine.listFolders(),
  createFolder: (data) => engine.createFolder(data),
  updateFolder: (id, data) => engine.updateFolder(id, data),
  deleteFolder: (id) => engine.deleteFolder(id),

  listSets: (params = {}) => engine.listSets(params),
  getSet: (id) => engine.getSet(id, false),
  getSetRaw: (id) => engine.getSet(id, true),
  createSet: (data) => engine.createSet(data),
  updateSet: (id, data) => engine.updateSet(id, data),
  deleteSet: (id) => engine.deleteSet(id),
  duplicateSet: (id) => engine.duplicateSet(id),
  combineSets: (setIds) => engine.combineSets(setIds),

  toggleStar: (cardId, starred = null) => engine.toggleStar(cardId, starred),
  updateCard: (cardId, data) => engine.updateCard(cardId, data),

  getDueCards: (params = {}) => engine.getDueCards(params),
  reviewSrs: (card_id, rating) => engine.reviewSrs(card_id, rating),
  updateLearnProgress: (card_id, mastery) => engine.updateLearnProgress(card_id, mastery),
  recordSession: (data) => engine.recordSession(data),
  getHighScores: (setId) => engine.getHighScores(setId),

  importPreviewJson: async (payload) => {
    if (payload.url) {
      const resp = await fetch(payload.url);
      if (!resp.ok) throw new Error('No se pudo descargar la URL pública');
      return engine.parseDelimitedClient(await resp.text(), payload.term_sep, payload.card_sep);
    }
    return engine.parseDelimitedClient(payload.text || '', payload.term_sep, payload.card_sep);
  },
  importPreviewFile: (file, termSep = 'auto', cardSep = 'auto') => engine.importPreviewFileClient(file, termSep, cardSep),
  importCommit: (data) => engine.createSet(data),

  uploadMediaFile: async (file) => ({ url: await fileToDataUrl(file) }),
  uploadMediaDataUrl: async (_filename, data_url) => ({ url: data_url }),

  downloadBackup: () => engine.downloadBackupJson(),
  restoreBackup: (file) => engine.restoreBackupJson(file),
  exportSet: (setId, fmt) => engine.exportSetDownload(setId, fmt),
  shutdown: async () => ({ status: 'offline-pwa' }),

  getDiagnostic: (lang) => engine.getDiagnostic(lang),
  submitDiagnostic: (data) => engine.submitDiagnostic(data),
  getWeakSpots: (limit = 20) => engine.getWeakSpots(limit),
  getListening: (lang = '') => engine.getListening(lang),

  b2Hub: () => engine.getHub('b2'),
  b2InstallPack: async () => ({ installed: true }),
  b2SaveDraft: (data) => engine.saveDraft({ ...data, exam: 'b2' }),
  b2DeleteDraft: (id) => engine.deleteDraft(id),

  delfHub: () => engine.getHub('delf'),
  delfInstallPack: async () => ({ installed: true }),

  deleHub: () => engine.getHub('dele'),
  deleInstallPack: async () => ({ installed: true }),

  cnavtHub: () => engine.getHub('cnavt'),
  cnavtInstallPack: async () => ({ installed: true }),
};

export const LANG_OPTIONS = [
  { code: 'en-GB', label: '🇬🇧 Inglés (UK)', short: 'EN-UK' },
  { code: 'en-US', label: '🇺🇸 Inglés (US)', short: 'EN-US' },
  { code: 'fr-FR', label: '🇫🇷 Francés', short: 'FR' },
  { code: 'es-ES', label: '🇪🇸 Español', short: 'ES' },
  { code: 'nl-NL', label: '🇳🇱 Neerlandés (NL)', short: 'NL' },
  { code: 'nl-BE', label: '🇧🇪 Neerlandés (Vlaams)', short: 'NL-BE' },
  { code: 'de-DE', label: '🇩🇪 Alemán', short: 'DE' },
  { code: 'it-IT', label: '🇮🇹 Italiano', short: 'IT' },
  { code: 'pt-PT', label: '🇵🇹 Portugués', short: 'PT' },
];

const LANG_NAMES_I18N = {
  es: { 'en-GB': '🇬🇧 Inglés (UK)', 'en-US': '🇺🇸 Inglés (US)', 'fr-FR': '🇫🇷 Francés', 'es-ES': '🇪🇸 Español', 'nl-NL': '🇳🇱 Neerlandés (NL)', 'nl-BE': '🇧🇪 Neerlandés (Vlaams)', 'de-DE': '🇩🇪 Alemán', 'it-IT': '🇮🇹 Italiano', 'pt-PT': '🇵🇹 Portugués' },
  fr: { 'en-GB': '🇬🇧 Anglais (UK)', 'en-US': '🇺🇸 Anglais (US)', 'fr-FR': '🇫🇷 Français', 'es-ES': '🇪🇸 Espagnol', 'nl-NL': '🇳🇱 Néerlandais (NL)', 'nl-BE': '🇧🇪 Néerlandais (BE)', 'de-DE': '🇩🇪 Allemand', 'it-IT': '🇮🇹 Italien', 'pt-PT': '🇵🇹 Portugais' },
  en: { 'en-GB': '🇬🇧 English (UK)', 'en-US': '🇺🇸 English (US)', 'fr-FR': '🇫🇷 French', 'es-ES': '🇪🇸 Spanish', 'nl-NL': '🇳🇱 Dutch (NL)', 'nl-BE': '🇧🇪 Dutch (BE)', 'de-DE': '🇩🇪 German', 'it-IT': '🇮🇹 Italian', 'pt-PT': '🇵🇹 Portuguese' },
  nl: { 'en-GB': '🇬🇧 Engels (UK)', 'en-US': '🇺🇸 Engels (US)', 'fr-FR': '🇫🇷 Frans', 'es-ES': '🇪🇸 Spaans', 'nl-NL': '🇳🇱 Nederlands (NL)', 'nl-BE': '🇧🇪 Nederlands (Vlaams)', 'de-DE': '🇩🇪 Duits', 'it-IT': '🇮🇹 Italiaans', 'pt-PT': '🇵🇹 Portugees' },
};

export function langLabel(code) {
  const ui = document.documentElement.lang || 'es';
  const map = LANG_NAMES_I18N[ui] || LANG_NAMES_I18N.es;
  if (map[code]) return map[code];
  const found = LANG_OPTIONS.find((l) => l.code === code);
  return found ? found.label : code;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
