// Complete 100% Client-Side Engine for LinguaQuiz iPadOS Offline PWA
// Mirrors backend/db.py, srs.py, diagnostic.py, listening.py, translator.py, importers.py

import {
  exportAllStores,
  idbDelete,
  idbGet,
  idbGetAll,
  idbGetByIndex,
  idbPut,
  idbPutMany,
  restoreAllStores,
} from './local_db.js';

const DEFAULT_SETTINGS = {
  ui_lang: 'es',
  learning_langs: ['en', 'fr', 'es', 'nl'],
  onboarding_done: false,
  theme: 'dark',
  daily_goal: 20,
  learn_round_size: 7,
  default_grading: 'moderate',
  require_one_answer: true,
  ignore_parentheses: true,
  tts_rate: 1.0,
  tts_autoplay: true,
  voices: {},
};

const UI_TO_TTS = { es: 'es-ES', fr: 'fr-FR', en: 'en-GB', nl: 'nl-NL' };

let bundleCache = null;
let initPromise = null;

function todayLocalStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function utcNowIso() {
  return new Date().toISOString();
}

export async function loadBundle() {
  if (bundleCache) return bundleCache;
  const resp = await fetch('./data/seed_bundle.json');
  if (!resp.ok) throw new Error('No se pudo cargar seed_bundle.json');
  bundleCache = await resp.json();
  return bundleCache;
}

export async function ensureInitialized() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const bundle = await loadBundle();
    const flag = await idbGet('meta', 'seeded_v1');
    if (!flag) {
      await idbPutMany('folders', bundle.folders || []);
      await idbPutMany('study_sets', bundle.study_sets || []);
      await idbPutMany('cards', bundle.cards || []);
      await idbPut('meta', { key: 'settings', value: { ...DEFAULT_SETTINGS } });
      await idbPut('meta', { key: 'seeded_v1', value: true });
    }
    return bundle;
  })();
  return initPromise;
}

async function nextId(storeName) {
  const rows = await idbGetAll(storeName);
  let maxId = 0;
  for (const r of rows) {
    if (Number(r.id) > maxId) maxId = Number(r.id);
  }
  return maxId + 1;
}

// ---------- Offline Translation Helper (uses pre-cached SQLite translations from seed_bundle.json) ----------
function trText(bundle, text, dstLang, srcLang = 'es') {
  if (!text || !dstLang || dstLang === srcLang) return text;
  const map = bundle?.translations?.[`${srcLang}:${dstLang}`];
  return (map && map[text]) || text;
}

function localizeSetOffline(bundle, setObj, uiLang) {
  const dst = (uiLang || 'es').slice(0, 2).toLowerCase();
  if (!setObj || dst === 'es') return setObj;
  const srcDef = (setObj.def_lang || 'es-ES').slice(0, 2).toLowerCase();
  const out = {
    ...setObj,
    description: trText(bundle, setObj.description, dst, 'es'),
    cards: (setObj.cards || []).map((c) => {
      const nc = { ...c };
      if (srcDef === 'es') {
        nc.definition = trText(bundle, c.definition, dst, 'es');
      }
      return nc;
    }),
  };
  if (srcDef === 'es' && UI_TO_TTS[dst]) {
    out.def_lang = UI_TO_TTS[dst];
  }
  return out;
}

function localizeAnyStrings(bundle, obj, dst) {
  if (!obj || dst === 'es') return obj;
  if (typeof obj === 'string') return trText(bundle, obj, dst, 'es');
  if (Array.isArray(obj)) return obj.map((item) => localizeAnyStrings(bundle, item, dst));
  if (typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (['id', 'lang', 'code', 'term_lang', 'def_lang', 'audio_url', 'voice', 'term'].includes(k)) {
        out[k] = v;
      } else {
        out[k] = localizeAnyStrings(bundle, v, dst);
      }
    }
    return out;
  }
  return obj;
}

// ---------- SM-2 & Retention ----------
function formatIntervalLabel(days) {
  if (days < 0.02) return '10 min';
  if (days < 0.9) return `${Math.max(1, Math.round(days * 24))} h`;
  if (days < 30) {
    const d = Math.max(1, Math.round(days));
    return `${d} ${d === 1 ? 'día' : 'días'}`;
  }
  const m = Math.max(1, Math.round(days / 30));
  return `${m} ${m === 1 ? 'mes' : 'meses'}`;
}

function calculateSm2Next(ease, interval, reps, lapses, rating) {
  let ef = Number(ease || 2.5);
  let ivl = Number(interval || 0);
  let rep = Number(reps || 0);
  let lap = Number(lapses || 0);
  const now = new Date();

  let newIvl;
  if (rating === 1) {
    rep = 0;
    lap += 1;
    ef = Math.max(1.3, ef - 0.2);
    newIvl = 10 / 1440;
  } else if (rating === 2) {
    ef = Math.max(1.3, ef - 0.15);
    newIvl = rep === 0 ? 0.5 : Math.max(1.0, ivl * 1.2);
    rep = Math.max(1, rep);
  } else if (rating === 3) {
    if (rep === 0) newIvl = 1.0;
    else if (rep === 1) newIvl = 6.0;
    else newIvl = Math.round(ivl * ef * 10) / 10;
    rep += 1;
  } else {
    ef = Math.min(3.0, ef + 0.15);
    if (rep === 0) newIvl = 4.0;
    else if (rep === 1) newIvl = 10.0;
    else newIvl = Math.round(ivl * ef * 1.3 * 10) / 10;
    rep += 1;
  }

  const nextDt = new Date(now.getTime() + newIvl * 86400 * 1000);
  const mastery = rating === 1 ? 0 : rep >= 2 || newIvl >= 4 ? 2 : 1;
  return {
    ease_factor: Math.round(ef * 1000) / 1000,
    interval_days: Math.round(newIvl * 10000) / 10000,
    repetitions: rep,
    lapses: lap,
    learn_mastery: mastery,
    next_review_at: nextDt.toISOString(),
    last_reviewed_at: now.toISOString(),
    label: formatIntervalLabel(newIvl),
  };
}

function previewIntervals(sr) {
  const out = {};
  for (const r of [1, 2, 3, 4]) {
    out[r] = calculateSm2Next(sr?.ease_factor, sr?.interval_days, sr?.repetitions, sr?.lapses, r).label;
  }
  return out;
}

function computeMemoryScore(cards) {
  if (!cards.length) return 0;
  const now = Date.now();
  let total = 0;
  for (const c of cards) {
    const mastery = Number(c.learn_mastery || 0);
    if (!c.last_reviewed_at) {
      total += mastery >= 2 ? 0.65 : mastery === 1 ? 0.35 : 0;
      continue;
    }
    const elapsedDays = Math.max(0, (now - new Date(c.last_reviewed_at).getTime()) / 86400000);
    const stability = Math.max(0.5, Number(c.interval_days || 0) * 1.45);
    total += Math.min(1, Math.max(0, Math.exp(-elapsedDays / stability)));
  }
  return Math.round((total / cards.length) * 100);
}

// ---------- Settings ----------
export async function getSettings() {
  await ensureInitialized();
  const row = await idbGet('meta', 'settings');
  return { ...DEFAULT_SETTINGS, ...(row?.value || {}) };
}

export async function updateSettings(patch) {
  const cur = await getSettings();
  const next = { ...cur, ...(patch || {}) };
  await idbPut('meta', { key: 'settings', value: next });
  return next;
}

// ---------- Folders ----------
export async function listFolders() {
  await ensureInitialized();
  const [folders, sets] = await Promise.all([idbGetAll('folders'), idbGetAll('study_sets')]);
  const counts = {};
  for (const s of sets) {
    if (s.folder_id) counts[s.folder_id] = (counts[s.folder_id] || 0) + 1;
  }
  return {
    folders: folders
      .map((f) => ({ ...f, set_count: counts[f.id] || 0 }))
      .sort((a, b) => a.id - b.id),
  };
}

export async function createFolder(data) {
  await ensureInitialized();
  const id = await nextId('folders');
  const folder = {
    id,
    name: (data.name || 'Carpeta').trim(),
    description: data.description || '',
    color: data.color || '#585bf0',
  };
  await idbPut('folders', folder);
  return folder;
}

export async function updateFolder(id, data) {
  const existing = await idbGet('folders', Number(id));
  if (!existing) return null;
  const updated = { ...existing, ...data, id: Number(id) };
  await idbPut('folders', updated);
  return updated;
}

export async function deleteFolder(id) {
  const numId = Number(id);
  const sets = await idbGetAll('study_sets');
  for (const s of sets) {
    if (s.folder_id === numId) {
      await idbPut('study_sets', { ...s, folder_id: null });
    }
  }
  await idbDelete('folders', numId);
  return { deleted: true };
}

// ---------- Sets & Cards ----------
async function enrichSetList(sets, allCards, srsMap, folderMap) {
  const nowIso = utcNowIso();
  const bySet = {};
  for (const c of allCards) {
    const sr = srsMap[c.id] || {};
    (bySet[c.set_id] ||= []).push({ ...c, ...sr });
  }
  return sets.map((s) => {
    const list = bySet[s.id] || [];
    const dueCount = list.filter((c) => !c.next_review_at || c.next_review_at <= nowIso).length;
    const starredCount = list.filter((c) => c.starred).length;
    return {
      ...s,
      folder_name: s.folder_id && folderMap[s.folder_id] ? folderMap[s.folder_id].name : '',
      card_count: list.length,
      due_count: dueCount,
      starred_count: starredCount,
      memory_score: computeMemoryScore(list),
    };
  });
}

export async function listSets(params = {}) {
  await ensureInitialized();
  const [sets, cards, srsList, folders] = await Promise.all([
    idbGetAll('study_sets'),
    idbGetAll('cards'),
    idbGetAll('srs_state'),
    idbGetAll('folders'),
  ]);
  const srsMap = Object.fromEntries(srsList.map((r) => [r.card_id, r]));
  const folderMap = Object.fromEntries(folders.map((f) => [f.id, f]));
  let enriched = await enrichSetList(sets, cards, srsMap, folderMap);

  if (params.folder_id) {
    enriched = enriched.filter((s) => String(s.folder_id) === String(params.folder_id));
  }
  if (params.lang) {
    if (params.lang === 'diagram') {
      enriched = enriched.filter((s) => s.set_type === 'diagram');
    } else {
      const lp = params.lang.slice(0, 2).toLowerCase();
      enriched = enriched.filter((s) => (s.term_lang || '').toLowerCase().startsWith(lp));
    }
  }
  if (params.q) {
    const q = params.q.trim().toLowerCase();
    const matchSetIds = new Set();
    for (const c of cards) {
      if ((c.term || '').toLowerCase().includes(q) || (c.definition || '').toLowerCase().includes(q)) {
        matchSetIds.add(c.set_id);
      }
    }
    enriched = enriched.filter(
      (s) =>
        (s.title || '').toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q) ||
        matchSetIds.has(s.id)
    );
  }
  enriched.sort((a, b) => b.id - a.id);
  return { sets: enriched };
}

export async function getSet(id, raw = false) {
  const bundle = await ensureInitialized();
  const numId = Number(id);
  const s = await idbGet('study_sets', numId);
  if (!s) throw new Error('Set no encontrado');
  const [cards, srsList, folder] = await Promise.all([
    idbGetByIndex('cards', 'set_id', numId),
    idbGetAll('srs_state'),
    s.folder_id ? idbGet('folders', s.folder_id) : Promise.resolve(null),
  ]);
  const srsMap = Object.fromEntries(srsList.map((r) => [r.card_id, r]));
  const merged = cards
    .sort((a, b) => (a.position || 0) - (b.position || 0))
    .map((c) => {
      const sr = srsMap[c.id] || {};
      return {
        ...c,
        ease_factor: sr.ease_factor ?? 2.5,
        interval_days: sr.interval_days ?? 0,
        repetitions: sr.repetitions ?? 0,
        lapses: sr.lapses ?? 0,
        learn_mastery: sr.learn_mastery ?? 0,
        next_review_at: sr.next_review_at ?? null,
        last_reviewed_at: sr.last_reviewed_at ?? null,
        interval_previews: previewIntervals(sr),
      };
    });
  const full = {
    ...s,
    folder_name: folder ? folder.name : '',
    cards: merged,
    card_count: merged.length,
    memory_score: computeMemoryScore(merged),
  };
  if (raw) return full;
  const settings = await getSettings();
  return localizeSetOffline(bundle, full, settings.ui_lang);
}

export async function createSet(data) {
  await ensureInitialized();
  const setId = await nextId('study_sets');
  const setObj = {
    id: setId,
    folder_id: data.folder_id ? Number(data.folder_id) : null,
    title: (data.title || 'Nuevo Set').trim(),
    description: data.description || '',
    term_lang: data.term_lang || 'en-GB',
    def_lang: data.def_lang || 'es-ES',
    set_type: data.set_type || 'standard',
    diagram_image: data.diagram_image || '',
  };
  await idbPut('study_sets', setObj);

  let cardId = await nextId('cards');
  const cardItems = (data.cards || []).map((c, idx) => ({
    id: cardId++,
    set_id: setId,
    term: c.term || '',
    definition: c.definition || '',
    example: c.example || '',
    term_html: c.term_html || '',
    definition_html: c.definition_html || '',
    image_path: c.image_path || '',
    term_audio_path: c.term_audio_path || '',
    def_audio_path: c.def_audio_path || '',
    starred: c.starred ? 1 : 0,
    pos_x: c.pos_x ?? null,
    pos_y: c.pos_y ?? null,
    position: idx,
  }));
  if (cardItems.length) await idbPutMany('cards', cardItems);
  return getSet(setId, true);
}

export async function updateSet(id, data) {
  await ensureInitialized();
  const numId = Number(id);
  const existing = await idbGet('study_sets', numId);
  if (!existing) throw new Error('Set no encontrado');
  const updated = {
    ...existing,
    folder_id: data.folder_id !== undefined ? (data.folder_id ? Number(data.folder_id) : null) : existing.folder_id,
    title: data.title !== undefined ? data.title : existing.title,
    description: data.description !== undefined ? data.description : existing.description,
    term_lang: data.term_lang || existing.term_lang,
    def_lang: data.def_lang || existing.def_lang,
    set_type: data.set_type || existing.set_type,
    diagram_image: data.diagram_image !== undefined ? data.diagram_image : existing.diagram_image,
  };
  await idbPut('study_sets', updated);

  if (Array.isArray(data.cards)) {
    const oldCards = await idbGetByIndex('cards', 'set_id', numId);
    for (const oc of oldCards) await idbDelete('cards', oc.id);
    let cardId = await nextId('cards');
    const newCards = data.cards.map((c, idx) => ({
      id: c.id || cardId++,
      set_id: numId,
      term: c.term || '',
      definition: c.definition || '',
      example: c.example || '',
      term_html: c.term_html || '',
      definition_html: c.definition_html || '',
      image_path: c.image_path || '',
      term_audio_path: c.term_audio_path || '',
      def_audio_path: c.def_audio_path || '',
      starred: c.starred ? 1 : 0,
      pos_x: c.pos_x ?? null,
      pos_y: c.pos_y ?? null,
      position: idx,
    }));
    if (newCards.length) await idbPutMany('cards', newCards);
  }
  return getSet(numId, true);
}

export async function deleteSet(id) {
  const numId = Number(id);
  const oldCards = await idbGetByIndex('cards', 'set_id', numId);
  for (const c of oldCards) {
    await idbDelete('cards', c.id);
    await idbDelete('srs_state', c.id);
  }
  await idbDelete('study_sets', numId);
  return { deleted: true };
}

export async function duplicateSet(id) {
  const orig = await getSet(id, true);
  return createSet({
    ...orig,
    title: `${orig.title} (Copia)`,
    cards: orig.cards.map(({ id: _cid, ...rest }) => rest),
  });
}

export async function combineSets(setIds) {
  const sets = await Promise.all(setIds.map((id) => getSet(id)));
  const cards = sets.flatMap((s) =>
    (s.cards || []).map((c) => ({ ...c, source_term_lang: s.term_lang, source_def_lang: s.def_lang }))
  );
  return {
    id: 0,
    title: `Combinado (${sets.length} sets)`,
    term_lang: sets[0]?.term_lang || 'en-GB',
    def_lang: sets[0]?.def_lang || 'es-ES',
    set_type: 'standard',
    cards,
  };
}

export async function toggleStar(cardId, starred = null) {
  const c = await idbGet('cards', Number(cardId));
  if (!c) throw new Error('Tarjeta no encontrada');
  const next = starred === null ? (c.starred ? 0 : 1) : starred ? 1 : 0;
  await idbPut('cards', { ...c, starred: next });
  return { id: c.id, starred: next };
}

export async function updateCard(cardId, data) {
  const c = await idbGet('cards', Number(cardId));
  if (!c) throw new Error('Tarjeta no encontrada');
  const next = { ...c, ...data, id: c.id };
  await idbPut('cards', next);
  return next;
}

// ---------- SRS & Sessions ----------
export async function getDueCards(params = {}) {
  const bundle = await ensureInitialized();
  const settings = await getSettings();
  const nowIso = utcNowIso();
  const [sets, cards, srsList] = await Promise.all([
    idbGetAll('study_sets'),
    idbGetAll('cards'),
    idbGetAll('srs_state'),
  ]);
  const setMap = Object.fromEntries(sets.map((s) => [s.id, s]));
  const srsMap = Object.fromEntries(srsList.map((r) => [r.card_id, r]));
  const allowed = new Set((settings.learning_langs || ['en', 'fr', 'es', 'nl']).map((x) => x.slice(0, 2).toLowerCase()));
  const uiLang = (settings.ui_lang || 'es').slice(0, 2).toLowerCase();

  let list = [];
  for (const c of cards) {
    const s = setMap[c.set_id];
    if (!s) continue;
    if (params.set_id && Number(params.set_id) !== s.id) continue;
    if (params.folder_id && Number(params.folder_id) !== s.folder_id) continue;
    if (!params.set_id && !params.folder_id) {
      const code = (s.term_lang || 'en').slice(0, 2).toLowerCase();
      if (['en', 'fr', 'es', 'nl'].includes(code) && !allowed.has(code)) continue;
    }
    const sr = srsMap[c.id] || {};
    if (!sr.next_review_at || sr.next_review_at <= nowIso) {
      const srcDef = (s.def_lang || 'es-ES').slice(0, 2).toLowerCase();
      list.push({
        ...c,
        definition: srcDef === 'es' && uiLang !== 'es' ? trText(bundle, c.definition, uiLang, 'es') : c.definition,
        set_title: s.title,
        term_lang: s.term_lang,
        def_lang: srcDef === 'es' && UI_TO_TTS[uiLang] ? UI_TO_TTS[uiLang] : s.def_lang,
        ease_factor: sr.ease_factor ?? 2.5,
        interval_days: sr.interval_days ?? 0,
        repetitions: sr.repetitions ?? 0,
        lapses: sr.lapses ?? 0,
        learn_mastery: sr.learn_mastery ?? 0,
        next_review_at: sr.next_review_at ?? null,
        last_reviewed_at: sr.last_reviewed_at ?? null,
        interval_previews: previewIntervals(sr),
      });
    }
  }
  list.sort((a, b) => {
    const aHas = a.next_review_at ? 0 : 1;
    const bHas = b.next_review_at ? 0 : 1;
    if (aHas !== bHas) return aHas - bHas;
    return (a.next_review_at || '').localeCompare(b.next_review_at || '');
  });
  const sliced = list.slice(0, 100);
  return { cards: sliced, count: sliced.length };
}

export async function reviewSrs(cardId, rating) {
  const cid = Number(cardId);
  const cur = (await idbGet('srs_state', cid)) || {};
  const nxt = calculateSm2Next(cur.ease_factor, cur.interval_days, cur.repetitions, cur.lapses, Number(rating));
  await idbPut('srs_state', { card_id: cid, ...nxt });
  return { card_id: cid, ...nxt };
}

export async function updateLearnProgress(cardId, mastery) {
  const cid = Number(cardId);
  const cur = (await idbGet('srs_state', cid)) || { card_id: cid, ease_factor: 2.5, interval_days: 0, repetitions: 0, lapses: 0 };
  const next = { ...cur, card_id: cid, learn_mastery: Math.max(0, Math.min(2, Number(mastery))), last_reviewed_at: utcNowIso() };
  await idbPut('srs_state', next);
  return next;
}

export async function recordSession(data) {
  await ensureInitialized();
  const entry = {
    set_id: data.set_id || null,
    mode: data.mode || 'learn',
    cards_reviewed: Number(data.cards_reviewed || 0),
    correct_count: Number(data.correct_count || 0),
    score: data.score ?? null,
    duration_sec: Number(data.duration_sec || 0),
    studied_date: todayLocalStr(),
    created_at: utcNowIso(),
  };
  await idbPut('study_logs', entry);
  if (data.set_id && data.score !== undefined && data.score !== null && ['match', 'blast', 'blocks', 'gravity', 'test'].includes(data.mode)) {
    await idbPut('high_scores', { set_id: Number(data.set_id), mode: data.mode, score: Number(data.score), created_at: utcNowIso() });
  }
  return entry;
}

export async function getHighScores(setId) {
  const all = await idbGetAll('high_scores');
  const filtered = all.filter((h) => h.set_id === Number(setId));
  const best = {};
  for (const h of filtered) {
    if (h.mode === 'match') {
      if (best.match === undefined || h.score < best.match) best.match = h.score;
    } else if (best[h.mode] === undefined || h.score > best[h.mode]) {
      best[h.mode] = h.score;
    }
  }
  return { scores: best };
}

// ---------- Weak Spots ----------
export async function getWeakSpots(limit = 20) {
  const bundle = await ensureInitialized();
  const settings = await getSettings();
  const [sets, cards, srsList] = await Promise.all([
    idbGetAll('study_sets'),
    idbGetAll('cards'),
    idbGetAll('srs_state'),
  ]);
  const setMap = Object.fromEntries(sets.map((s) => [s.id, s]));
  const srsMap = Object.fromEntries(srsList.map((r) => [r.card_id, r]));
  const allowed = new Set((settings.learning_langs || ['en', 'fr', 'es', 'nl']).map((x) => x.slice(0, 2).toLowerCase()));
  const uiLang = (settings.ui_lang || 'es').slice(0, 2).toLowerCase();

  const weak = [];
  for (const c of cards) {
    const s = setMap[c.set_id];
    const sr = srsMap[c.id];
    if (!s || !sr) continue;
    const code = (s.term_lang || 'en').slice(0, 2).toLowerCase();
    if (['en', 'fr', 'es', 'nl'].includes(code) && !allowed.has(code)) continue;
    if ((sr.lapses || 0) >= 1 || (sr.ease_factor ?? 2.5) < 2.35 || ((sr.learn_mastery || 0) === 0 && sr.last_reviewed_at)) {
      const srcDef = (s.def_lang || 'es-ES').slice(0, 2).toLowerCase();
      weak.push({
        ...c,
        ...sr,
        definition: srcDef === 'es' && uiLang !== 'es' ? trText(bundle, c.definition, uiLang, 'es') : c.definition,
        term_lang: s.term_lang,
        def_lang: srcDef === 'es' && UI_TO_TTS[uiLang] ? UI_TO_TTS[uiLang] : s.def_lang,
        set_title: s.title,
      });
    }
  }
  weak.sort((a, b) => (b.lapses || 0) - (a.lapses || 0) || (a.ease_factor || 2.5) - (b.ease_factor || 2.5));
  const sliced = weak.slice(0, limit);
  return {
    id: 0,
    title: 'Puntos Débiles (Repaso Intensivo)',
    description: 'Las tarjetas que más veces has fallado o marcado como difíciles.',
    term_lang: sliced[0]?.term_lang || 'en-GB',
    def_lang: sliced[0]?.def_lang || 'es-ES',
    set_type: 'standard',
    cards: sliced,
    count: sliced.length,
  };
}

// ---------- Dashboard (KPIs, 7-day chart, Gamification, Rotating Daily Path, Weak Spots) ----------
export async function getDashboardStats() {
  await ensureInitialized();
  const [settings, sets, cards, srsList, logs, scores, folders] = await Promise.all([
    getSettings(),
    idbGetAll('study_sets'),
    idbGetAll('cards'),
    idbGetAll('srs_state'),
    idbGetAll('study_logs'),
    idbGetAll('high_scores'),
    idbGetAll('folders'),
  ]);

  const learningLangs = (settings.learning_langs || ['en', 'fr', 'es', 'nl']).map((x) => x.slice(0, 2).toLowerCase());
  const allowed = new Set(learningLangs);
  const srsMap = Object.fromEntries(srsList.map((r) => [r.card_id, r]));
  const folderMap = Object.fromEntries(folders.map((f) => [f.id, f]));
  const nowIso = utcNowIso();
  const todayStr = todayLocalStr();

  const allEnriched = await enrichSetList(sets, cards, srsMap, folderMap);
  const visibleSets = allEnriched.filter((s) => {
    const code = (s.term_lang || 'en').slice(0, 2).toLowerCase();
    return !['en', 'fr', 'es', 'nl'].includes(code) || allowed.has(code);
  });
  const visibleSetIds = new Set(visibleSets.map((s) => s.id));

  const languages = {
    en: { total: 0, mastered: 0 },
    fr: { total: 0, mastered: 0 },
    es: { total: 0, mastered: 0 },
    nl: { total: 0, mastered: 0 },
    other: { total: 0, mastered: 0 },
  };
  const setById = Object.fromEntries(sets.map((s) => [s.id, s]));

  let totalCards = 0;
  let masteredCards = 0;
  let dueToday = 0;

  for (const c of cards) {
    const s = setById[c.set_id];
    if (!s) continue;
    const sr = srsMap[c.id] || {};
    const code = (s.term_lang || 'other').slice(0, 2).toLowerCase();
    const grp = languages[code] ? code : 'other';
    languages[grp].total += 1;
    if ((sr.learn_mastery || 0) >= 2) languages[grp].mastered += 1;

    if (visibleSetIds.has(s.id)) {
      totalCards += 1;
      if ((sr.learn_mastery || 0) >= 2) masteredCards += 1;
      if (!sr.next_review_at || sr.next_review_at <= nowIso) dueToday += 1;
    }
  }

  // Logs & heatmap (90 days)
  const byDate = {};
  let totalRevAll = 0;
  let totalCorAll = 0;
  let todayRev = 0;
  let todayCor = 0;
  let todaySessions = 0;
  let todayGames = 0;
  let diagRuns = 0;
  const doneModesToday = new Set();

  for (const l of logs) {
    const rev = Number(l.cards_reviewed || 0);
    const cor = Number(l.correct_count || 0);
    totalRevAll += rev;
    totalCorAll += cor;
    if (l.mode === 'diagnostic') diagRuns += 1;
    byDate[l.studied_date] = (byDate[l.studied_date] || 0) + rev;
    if (l.studied_date === todayStr) {
      todayRev += rev;
      todayCor += cor;
      todaySessions += 1;
      doneModesToday.add(l.mode);
      if (['match', 'blast', 'blocks', 'gravity'].includes(l.mode)) todayGames += 1;
    }
  }

  const today = new Date();
  const heatmap = [];
  for (let i = 89; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const ds = todayLocalStr(d);
    heatmap.push({ date: ds, count: byDate[ds] || 0 });
  }

  // Streak
  let streak = 0;
  let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!byDate[todayLocalStr(cursor)]) {
    cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  }
  while (byDate[todayLocalStr(cursor)] > 0) {
    streak += 1;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }

  // Gamification
  const dailyGoal = Number(settings.daily_goal || 20);
  const todayAcc = todayRev > 0 ? Math.round((todayCor / todayRev) * 100) : 0;
  const matchScores = scores.filter((h) => h.mode === 'match' && h.score > 0).map((h) => h.score);
  const bestMatch = matchScores.length ? Math.min(...matchScores) : null;

  const xp = totalRevAll * 10 + totalCorAll * 5 + masteredCards * 25 + streak * 50 + diagRuns * 120;
  const level = 1 + Math.floor(xp / 250);

  const dailyChallenges = [
    { id: 'daily_cards', current: Math.min(todayRev, dailyGoal), target: dailyGoal, done: todayRev >= dailyGoal, xp: 100 },
    { id: 'daily_accuracy', current: todayRev >= 10 ? todayAcc : 0, target: 80, done: todayRev >= 10 && todayAcc >= 80, xp: 120 },
    { id: 'daily_variety', current: Math.min(todayGames > 0 ? 2 : todaySessions, 2), target: 2, done: todayGames >= 1 || todaySessions >= 2, xp: 150 },
  ];

  const badges = [
    { id: 'first_steps', icon: '🌱', unlocked: totalRevAll >= 10 },
    { id: 'streak_3', icon: '🔥', unlocked: streak >= 3 },
    { id: 'master_25', icon: '🧠', unlocked: masteredCards >= 25 },
    { id: 'centurion', icon: '🏆', unlocked: totalRevAll >= 100 },
    { id: 'speedster', icon: '⚡', unlocked: bestMatch !== null && bestMatch <= 30 },
    { id: 'diagnostic_done', icon: '🧪', unlocked: diagRuns >= 1 },
  ];

  // Daily Path (Duolingo-style with daily rotating arcade game)
  const candidates = [...visibleSets]
    .filter((s) => s.card_count >= 4)
    .sort((a, b) => {
      const ar = (a.title || '').toLowerCase().includes('refuerzo') ? 0 : 1;
      const br = (b.title || '').toLowerCase().includes('refuerzo') ? 0 : 1;
      if (ar !== br) return ar - br;
      return a.memory_score - b.memory_score;
    });
  const pick = (i) => (candidates.length ? candidates[i % candidates.length] : null);
  const sLearn = pick(0);
  const sSpell = pick(1) || sLearn;
  const sGame = pick(2) || sLearn;

  const dayOfYear = Math.floor((today - new Date(today.getFullYear(), 0, 0)) / 86400000);
  const gameRotation = ['match', 'blast', 'blocks', 'gravity'];
  const todayGame = gameRotation[dayOfYear % gameRotation.length];

  const pathSteps = [
    { step: 1, id: 'warmup_srs', mode: 'srs', set_id: null, set_title: null, xp: 50, est_min: 3, done: doneModesToday.has('srs') || doneModesToday.has('flashcards') },
    { step: 2, id: 'guided_learn', mode: 'learn', set_id: sLearn?.id || null, set_title: sLearn?.title || null, xp: 75, est_min: 5, done: doneModesToday.has('learn') },
    { step: 3, id: 'audio_spell', mode: 'spell', set_id: sSpell?.id || null, set_title: sSpell?.title || null, xp: 75, est_min: 4, done: doneModesToday.has('spell') || doneModesToday.has('write') },
    { step: 4, id: `game_${todayGame}`, mode: todayGame, set_id: sGame?.id || null, set_title: sGame?.title || null, xp: 100, est_min: 2, done: todayGames >= 1 },
  ];
  const nextIndex = Math.max(0, pathSteps.findIndex((st) => !st.done));
  const pathCompleted = pathSteps.filter((st) => st.done).length;

  const weakInfo = await getWeakSpots(25);

  return {
    total_sets: visibleSets.length,
    total_cards: totalCards,
    mastered_cards: masteredCards,
    due_today: dueToday,
    reviewed_today: todayRev,
    daily_goal: dailyGoal,
    streak,
    languages,
    learning_langs: learningLangs,
    gamification: {
      xp,
      level,
      xp_in_level: xp % 250,
      xp_next: 250,
      daily_challenges: dailyChallenges,
      badges,
    },
    daily_path: {
      steps: pathSteps,
      next_index: pathCompleted === pathSteps.length ? 0 : nextIndex,
      completed: pathCompleted,
      total: pathSteps.length,
      all_done: pathCompleted === pathSteps.length,
    },
    weak_count: weakInfo.count,
    heatmap,
    recent_sets: visibleSets.slice(0, 6),
  };
}

// ---------- Diagnostic ----------
export async function getDiagnostic(lang) {
  const bundle = await ensureInitialized();
  const settings = await getSettings();
  const code = (lang || 'en').slice(0, 2).toLowerCase();
  const base = bundle.diagnostics[code] || bundle.diagnostics.en;
  const ui = (settings.ui_lang || 'es').slice(0, 2).toLowerCase();
  return {
    ...base,
    set_title: trText(bundle, base.set_title, ui, 'es'),
    set_desc: trText(bundle, base.set_desc, ui, 'es'),
    questions: base.questions.map((q) => ({
      ...q,
      explanation: trText(bundle, q.explanation, ui, 'es'),
    })),
  };
}

export async function submitDiagnostic({ lang, missed_ids = [], correct_count = 0, total_count = 10 }) {
  const bundle = await ensureInitialized();
  const code = (lang || 'en').slice(0, 2).toLowerCase();
  const base = bundle.diagnostics[code] || bundle.diagnostics.en;
  const scorePct = Math.round((correct_count / Math.max(1, total_count)) * 100);

  await recordSession({
    set_id: null,
    mode: 'diagnostic',
    cards_reviewed: Math.max(1, total_count),
    correct_count,
    score: scorePct,
    duration_sec: 60,
  });

  const missedSet = new Set(missed_ids);
  const missedQs = base.questions.filter((q) => missedSet.has(q.id));
  if (!missedQs.length) {
    return { lang: code, added_count: 0, total_missed: 0, set_id: null, set_title: null, score: scorePct };
  }

  const { folders } = await listFolders();
  const folder = folders.find((f) => (f.name || '').toLowerCase().includes(base.folder_match.toLowerCase()));
  const { sets } = await listSets();
  const existing = sets.find((s) => s.title === base.set_title);

  let targetSet;
  let addedCount = 0;
  if (existing) {
    const full = await getSet(existing.id, true);
    const terms = new Set(full.cards.map((c) => c.term.trim().toLowerCase()));
    const cardsPayload = [...full.cards];
    for (const q of missedQs) {
      if (!terms.has(q.card.term.trim().toLowerCase())) {
        cardsPayload.push({ term: q.card.term, definition: q.card.definition, example: q.card.example || '', starred: 1 });
        terms.add(q.card.term.trim().toLowerCase());
        addedCount += 1;
      }
    }
    targetSet = await updateSet(existing.id, { cards: cardsPayload });
  } else {
    const cardsPayload = missedQs.map((q) => ({ term: q.card.term, definition: q.card.definition, example: q.card.example || '', starred: 1 }));
    addedCount = cardsPayload.length;
    targetSet = await createSet({
      title: base.set_title,
      description: base.set_desc,
      term_lang: base.term_lang,
      def_lang: 'es-ES',
      folder_id: folder?.id || null,
      cards: cardsPayload,
    });
  }

  const nowIso = utcNowIso();
  for (const c of targetSet.cards || []) {
    await idbPut('srs_state', {
      card_id: c.id,
      ease_factor: 2.5,
      interval_days: 0,
      repetitions: 0,
      lapses: 1,
      learn_mastery: 0,
      next_review_at: nowIso,
      last_reviewed_at: nowIso,
    });
  }

  return {
    lang: code,
    added_count: addedCount,
    total_missed: missedQs.length,
    set_id: targetSet.id,
    set_title: base.set_title,
    score: scorePct,
  };
}

// ---------- Listening ----------
export async function getListening(lang = '') {
  const bundle = await ensureInitialized();
  const code = (lang || '').slice(0, 2).toLowerCase();
  const list = (bundle.listening || []).filter((e) => !code || e.lang === code);
  return { exercises: list };
}

// ---------- Official Exam Hubs (B2, DELF, DELE, CNaVT) ----------
export async function getHub(kind) {
  const bundle = await ensureInitialized();
  const settings = await getSettings();
  const ui = (settings.ui_lang || 'es').slice(0, 2).toLowerCase();
  const hub = bundle.hubs[kind];
  if (!hub) throw new Error('Hub no encontrado');

  const { sets } = await listSets({ folder_id: hub.folder_id });
  const drafts = (await idbGetAll('writing_drafts')).filter((d) => (d.exam || 'b2') === kind);

  const payload = {
    ...localizeAnyStrings(bundle, hub, ui),
    installed: sets.length > 0,
    sets,
    drafts,
  };
  return payload;
}

export async function saveDraft(data) {
  await ensureInitialized();
  const id = data.id ? Number(data.id) : await nextId('writing_drafts');
  const draft = {
    id,
    exam: data.exam || 'b2',
    task_type: data.task_type || 'essay',
    title: data.title || 'Borrador',
    content: data.content || '',
    word_count: Number(data.word_count || 0),
    updated_at: utcNowIso(),
  };
  await idbPut('writing_drafts', draft);
  return draft;
}

export async function deleteDraft(id) {
  await idbDelete('writing_drafts', Number(id));
  return { deleted: true };
}

// ---------- Client-side Notes / Quizlet Importer ----------
export function parseDelimitedClient(text, termSep = 'auto', cardSep = 'auto') {
  const raw = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!raw) return { cards: [], detected_format: 'empty', warnings: ['Texto vacío'] };

  // JSON array or LinguaQuiz export
  if (raw.startsWith('{') || raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      const arr = Array.isArray(parsed) ? parsed : parsed.cards || [];
      const cards = arr.filter((c) => c.term && c.definition).map((c) => ({ term: c.term, definition: c.definition, example: c.example || '' }));
      if (cards.length) return { cards, detected_format: 'json', summary: [`${cards.length} tarjetas importadas desde JSON`] };
    } catch (_) {}
  }

  // HTML page saved from Quizlet or web tables
  if (/<(table|tr|div|html)/i.test(raw)) {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    const cards = [];
    doc.querySelectorAll('table tr').forEach((tr) => {
      const cells = [...tr.querySelectorAll('td,th')].map((el) => el.textContent.trim()).filter(Boolean);
      if (cells.length >= 2 && !/^t[eé]rmino|term$/i.test(cells[0])) {
        cards.push({ term: cells[0], definition: cells[1], example: cells[2] || '' });
      }
    });
    if (cards.length) return { cards, detected_format: 'html-table', summary: [`${cards.length} tarjetas extraídas de HTML`] };
  }

  const lines = cardSep === 'blankline'
    ? raw.split(/\n\s*\n/)
    : cardSep === ';'
    ? raw.split(';')
    : raw.split('\n');

  const seps = termSep === 'auto'
    ? ['\t', ' — ', ' – ', ' - ', ' : ', ' = ', ' | ', ';', ',']
    : [termSep === 'tab' ? '\t' : termSep];

  const cards = [];
  for (const line of lines) {
    const clean = line.trim().replace(/^\|/, '').replace(/\|$/, '').trim();
    if (!clean || /^[-|: ]+$/.test(clean)) continue;
    let matched = false;
    for (const sep of seps) {
      const idx = clean.indexOf(sep);
      if (idx > 0) {
        const term = clean.slice(0, idx).trim();
        const def = clean.slice(idx + sep.length).trim();
        if (term && def) {
          cards.push({ term, definition: def, example: '' });
          matched = true;
          break;
        }
      }
    }
    if (!matched && clean.includes('\n')) {
      const parts = clean.split('\n').map((x) => x.trim()).filter(Boolean);
      if (parts.length >= 2) cards.push({ term: parts[0], definition: parts.slice(1).join(' — '), example: '' });
    }
  }
  return {
    cards,
    detected_format: 'text-delimited',
    summary: cards.length ? [`${cards.length} tarjetas listas para importar offline`] : [],
    warnings: cards.length ? [] : ['No se detectaron pares término/definición. Prueba a separar con tabulación, guión ( - ) o dos puntos ( : ).'],
  };
}

export async function importPreviewFileClient(file, termSep = 'auto', cardSep = 'auto') {
  const name = (file?.name || '').toLowerCase();
  if (/\.(pdf|docx|xlsx|pptx|apkg)$/.test(name)) {
    return {
      cards: [],
      detected_format: name.split('.').pop(),
      warnings: [
        'En el modo 100 % offline del iPad, los archivos .pdf/.docx/.xlsx/.apkg se importan copiando el texto y pegándolo en la pestaña "Pegar texto", o importándolos en el portátil y pasando el Backup.',
      ],
    };
  }
  const text = await file.text();
  return parseDelimitedClient(text, termSep, cardSep);
}

// ---------- Backup Export / Restore ----------
export async function downloadBackupJson() {
  const data = await exportAllStores();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `linguaquiz_ipad_backup_${todayLocalStr()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function restoreBackupJson(file) {
  const text = await file.text();
  const obj = JSON.parse(text);
  await restoreAllStores(obj);
  return { status: 'restored' };
}

export async function exportSetDownload(setId, fmt = 'tsv') {
  const s = await getSet(setId, true);
  const slug = (s.title || 'set').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
  let content = '';
  let mime = 'text/plain;charset=utf-8';
  let ext = 'tsv';
  if (fmt === 'json') {
    content = JSON.stringify(s, null, 2);
    mime = 'application/json;charset=utf-8';
    ext = 'json';
  } else if (fmt === 'csv') {
    const esc = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
    content = 'term,definition,example\n' + s.cards.map((c) => `${esc(c.term)},${esc(c.definition)},${esc(c.example)}`).join('\n');
    mime = 'text/csv;charset=utf-8';
    ext = 'csv';
  } else {
    content = s.cards.map((c) => `${c.term}\t${c.definition}`).join('\n');
    mime = 'text/tab-separated-values;charset=utf-8';
    ext = 'tsv';
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
