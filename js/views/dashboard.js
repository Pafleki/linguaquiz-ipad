// Dashboard view (Style 1 + 2): Signature Violet Hero with 7-day SVG bar chart,
// open KPI strip, borderless native lists for Challenges, Language Progress, and Recent Sets.

import { api, escapeHtml, langLabel } from '../api.js';
import { getUiLang, t } from '../i18n.js';
import { icon } from '../icons.js';

const BADGE_SVG = {
  first_steps: 'spark',
  streak_3: 'flame',
  master_25: 'brain',
  centurion: 'trophy',
  speedster: 'zap',
  diagnostic_done: 'flask',
};

const LANG_STYLE = {
  en: { code: 'en-GB', short: 'EN', cls: '' },
  fr: { code: 'fr-FR', short: 'FR', cls: 'warn' },
  es: { code: 'es-ES', short: 'ES', cls: 'hot' },
  nl: { code: 'nl-NL', short: 'NL', cls: 'ok' },
};

function dashCopy() {
  const ui = getUiLang();
  if (ui === 'fr') {
    return {
      level: 'Niveau',
      ranks: ['Apprenti', 'Explorateur', 'Stratège', 'Polyglotte', 'Maître', 'Légende C1'],
      cardsDue: 'cartes à réviser',
      weekActivity: 'Activité des 7 derniers jours',
      weekUnit: 'cartes cette semaine',
      days: ['D', 'L', 'M', 'M', 'J', 'V', 'S'],
      challengesTitle: 'Défis du Jour',
      badgesTitle: 'Trophées',
      challengesToday: 'Défis du jour',
      activeDays: 'jours consécutifs',
      terms: 'termes',
      due: 'dues',
      chLabels: {
        daily_cards: (tgt) => `Réviser ${tgt} cartes aujourd'hui`,
        daily_accuracy: () => 'Atteindre ≥ 80 % de précision (min. 10)',
        daily_variety: () => '1 mini-jeu ou 2 sessions d’étude',
      },
      badgeLabels: {
        first_steps: 'Premiers pas',
        streak_3: 'Série 3 jours',
        master_25: '25 maîtrisées',
        centurion: '100 cartes',
        speedster: 'Match < 30s',
        diagnostic_done: 'Test de niveau',
      },
      done: 'Terminé',
      pathTitle: 'Votre parcours du jour (sans réfléchir)',
      pathStart: (n) => `Lancer l’étape ${n}`,
      pathAllDone: 'Parcours terminé ! Rejouer',
      pathSteps: {
        warmup_srs: { title: 'Échauffement SRS', sub: 'Cartes dues du jour' },
        guided_learn: { title: 'Pratique Learn', sub: 'Session adaptative' },
        audio_spell: { title: 'Dictée Audio', sub: 'Écoute & orthographe' },
        game_match: { title: 'Jeu du jour · Match', sub: 'Vitesse & réflexes' },
        game_blast: { title: 'Jeu du jour · Blast', sub: 'Astéroïdes rapides' },
        game_blocks: { title: 'Jeu du jour · Blocks', sub: 'Puzzle stratégique' },
        game_gravity: { title: 'Jeu du jour · Gravity', sub: 'Tape avant l’impact' },
      },
      weakTitle: 'Vos Points Faibles',
      weakSub: (n) => (n > 0 ? `${n} cartes les plus ratées prêtes à réviser` : 'Aucun point faible détecté pour le moment !'),
      listenRowTitle: 'Listening Examen (2 voix)',
      listenRowSub: 'Dialogues natifs avec questions officielles',
    };
  }
  if (ui === 'en') {
    return {
      level: 'Level',
      ranks: ['Apprentice', 'Explorer', 'Strategist', 'Polyglot', 'Master', 'C1 Legend'],
      cardsDue: 'cards due today',
      weekActivity: 'Last 7 days activity',
      weekUnit: 'cards this week',
      days: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
      challengesTitle: 'Daily Challenges',
      badgesTitle: 'Achievements',
      challengesToday: 'Challenges',
      activeDays: 'active streak',
      terms: 'terms',
      due: 'due',
      chLabels: {
        daily_cards: (tgt) => `Review ${tgt} cards today`,
        daily_accuracy: () => 'Reach ≥ 80% accuracy (min. 10)',
        daily_variety: () => '1 mini-game or 2 study sessions',
      },
      badgeLabels: {
        first_steps: 'First Steps',
        streak_3: '3-Day Streak',
        master_25: '25 Mastered',
        centurion: '100 Cards',
        speedster: 'Match < 30s',
        diagnostic_done: 'Level Test',
      },
      done: 'Done',
      pathTitle: 'Today’s Guided Path (1-click)',
      pathStart: (n) => `Start Step ${n}`,
      pathAllDone: 'Path complete! Practice again',
      pathSteps: {
        warmup_srs: { title: 'SRS Warm-up', sub: 'Due cards today' },
        guided_learn: { title: 'Guided Learn', sub: 'Adaptive practice' },
        audio_spell: { title: 'Audio Dictation', sub: 'Listening & spelling' },
        game_match: { title: 'Daily Game · Match', sub: 'Timed reflex round' },
        game_blast: { title: 'Daily Game · Blast', sub: 'Arcade asteroids' },
        game_blocks: { title: 'Daily Game · Blocks', sub: 'Block puzzle' },
        game_gravity: { title: 'Daily Game · Gravity', sub: 'Beat the falling words' },
      },
      weakTitle: 'Your Weak Spots',
      weakSub: (n) => (n > 0 ? `${n} hardest cards ready for focused review` : 'No weak spots detected yet!'),
      listenRowTitle: 'Exam Listening (2 voices)',
      listenRowSub: 'Native dialogues with official questions',
    };
  }
  if (ui === 'nl') {
    return {
      level: 'Niveau',
      ranks: ['Leerling', 'Ontdekker', 'Strateeg', 'Polyglot', 'Meester', 'C1-Legende'],
      cardsDue: 'kaarten vandaag',
      weekActivity: 'Activiteit laatste 7 dagen',
      weekUnit: 'kaarten deze week',
      days: ['Z', 'M', 'D', 'W', 'D', 'V', 'Z'],
      challengesTitle: 'Dagelijkse Uitdagingen',
      badgesTitle: 'Prestaties',
      challengesToday: 'Uitdagingen',
      activeDays: 'dagen op rij',
      terms: 'termen',
      due: 'te doen',
      chLabels: {
        daily_cards: (tgt) => `Herhaal vandaag ${tgt} kaarten`,
        daily_accuracy: () => 'Haal ≥ 80% nauwkeurigheid (min. 10)',
        daily_variety: () => '1 minigame of 2 studiesessies',
      },
      badgeLabels: {
        first_steps: 'Eerste stappen',
        streak_3: 'Reeks 3 dagen',
        master_25: '25 beheerst',
        centurion: '100 kaarten',
        speedster: 'Match < 30s',
        diagnostic_done: 'Niveautest',
      },
      done: 'Voltooid',
      pathTitle: 'Jouw dagelijkse route (1 klik)',
      pathStart: (n) => `Start stap ${n}`,
      pathAllDone: 'Route voltooid! Opnieuw',
      pathSteps: {
        warmup_srs: { title: 'SRS-opwarming', sub: 'Kaarten van vandaag' },
        guided_learn: { title: 'Begeleid Leren', sub: 'Adaptieve oefening' },
        audio_spell: { title: 'Audio-dictee', sub: 'Luisteren & spellen' },
        game_match: { title: 'Spel van vandaag · Match', sub: 'Tijdsuitdaging' },
        game_blast: { title: 'Spel van vandaag · Blast', sub: 'Arcade asteroïden' },
        game_blocks: { title: 'Spel van vandaag · Blocks', sub: 'Blokkenpuzzel' },
        game_gravity: { title: 'Spel van vandaag · Gravity', sub: 'Typ voor de landing' },
      },
      weakTitle: 'Jouw Zwakke Punten',
      weakSub: (n) => (n > 0 ? `${n} moeilijkste kaarten klaar om te oefenen` : 'Nog geen zwakke punten gevonden!'),
      listenRowTitle: 'Luistertoets Examen (2 stemmen)',
      listenRowSub: 'Realistische dialogen met examenvragen',
    };
  }
  return {
    level: 'Nivel',
    ranks: ['Aprendiz', 'Explorador', 'Estratega', 'Políglota', 'Maestro', 'Leyenda C1'],
    cardsDue: 'tarjetas pendientes',
    weekActivity: 'Actividad de los últimos 7 días',
    weekUnit: 'tarjetas esta semana',
    days: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
    challengesTitle: 'Retos del Día',
    badgesTitle: 'Logros',
    challengesToday: 'Retos hoy',
    activeDays: 'días seguidos',
    terms: 'términos',
    due: 'pendientes',
    chLabels: {
      daily_cards: (tgt) => `Repasa ${tgt} tarjetas hoy`,
      daily_accuracy: () => 'Consigue ≥ 80 % de precisión (mín. 10)',
      daily_variety: () => '1 partida rápida o 2 sesiones de estudio',
    },
    badgeLabels: {
      first_steps: 'Primeros pasos',
      streak_3: 'Racha 3 días',
      master_25: '25 dominadas',
      centurion: '100 tarjetas',
      speedster: 'Match < 30s',
      diagnostic_done: 'Test de nivel',
    },
    done: 'Completado',
    pathTitle: 'Tu Ruta de Hoy (pulsa y empieza)',
    pathStart: (n) => `Empezar actividad ${n}`,
    pathAllDone: '¡Ruta completada! Repetir',
    pathSteps: {
      warmup_srs: { title: 'Calentamiento SRS', sub: 'Repaso inteligente' },
      guided_learn: { title: 'Práctica Learn', sub: 'Ronda adaptativa' },
      audio_spell: { title: 'Dictado Audio', sub: 'Oído y ortografía' },
      game_match: { title: 'Juego de hoy · Match', sub: 'Velocidad y reflejos' },
      game_blast: { title: 'Juego de hoy · Blast', sub: 'Asteroides arcade' },
      game_blocks: { title: 'Juego de hoy · Blocks', sub: 'Puzle de bloques' },
      game_gravity: { title: 'Juego de hoy · Gravity', sub: 'Escribe antes del impacto' },
    },
    weakTitle: 'Tus Puntos Débiles',
    weakSub: (n) => (n > 0 ? `${n} tarjetas que más fallas listas para machacar` : '¡Sin puntos débiles acumulados todavía!'),
    listenRowTitle: 'Listening Tipo Examen (2 voces)',
    listenRowSub: 'Diálogos realistas con preguntas oficiales',
  };
}

function buildWeeklyBarSvg(heatmap, dayLetters) {
  const last7 = (heatmap || []).slice(-7);
  const maxVal = Math.max(10, ...last7.map((d) => Number(d.count || 0)));
  const totalWeek = last7.reduce((acc, d) => acc + Number(d.count || 0), 0);

  const bars = last7
    .map((d, i) => {
      const count = Number(d.count || 0);
      const isToday = i === last7.length - 1;
      const h = count > 0 ? Math.max(10, Math.round((count / maxVal) * 68)) : 6;
      const y = 78 - h;
      const x = 14 + i * 38;
      const dt = new Date(`${d.date}T12:00:00`);
      const letter = dayLetters[dt.getDay()] || '·';
      const fill = isToday ? '#ffffff' : count > 0 ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.18)';
      return `
        <g>
          <title>${d.date}: ${count} tarjetas</title>
          <rect x="${x}" y="${y}" width="18" height="${h}" rx="6" fill="${fill}" />
          <text x="${x + 9}" y="94" text-anchor="middle" font-size="10.5" font-weight="${isToday ? '800' : '600'}" fill="${isToday ? '#ffffff' : 'rgba(255,255,255,0.72)'}">${letter}</text>
        </g>`;
    })
    .join('');

  return {
    totalWeek,
    svg: `
      <svg width="100%" height="100" viewBox="0 0 280 100" role="img" aria-label="Actividad últimos 7 días">
        <line x1="6" y1="22" x2="274" y2="22" stroke="rgba(255,255,255,0.14)" stroke-dasharray="3 3" />
        <line x1="6" y1="50" x2="274" y2="50" stroke="rgba(255,255,255,0.14)" stroke-dasharray="3 3" />
        ${bars}
      </svg>`,
  };
}

export async function renderDashboard(container, app) {
  const data = await api.dashboard();
  const c = dashCopy();

  const dueCount = data.due_today || 0;
  const dailyGoal = data.daily_goal || 20;
  const goalPct = Math.min(100, Math.round(((data.reviewed_today || 0) / dailyGoal) * 100));

  const g = data.gamification || { xp: 0, level: 1, xp_in_level: 0, xp_next: 250, daily_challenges: [], badges: [] };
  const rank = c.ranks[Math.min(c.ranks.length - 1, Math.floor((g.level - 1) / 2))];
  const xpPct = Math.min(100, Math.round((g.xp_in_level / Math.max(1, g.xp_next)) * 100));
  const challengesDone = (g.daily_challenges || []).filter((x) => x.done).length;
  const challengesTotal = (g.daily_challenges || []).length;

  const { totalWeek, svg: weeklySvg } = buildWeeklyBarSvg(data.heatmap, c.days);

  const learningLangs = (data.learning_langs || app.settings.learning_langs || ['en', 'fr', 'es', 'nl']).map((x) =>
    x.slice(0, 2).toLowerCase()
  );

  const langRowsHtml = learningLangs
    .map((code) => {
      const info = data.languages?.[code] || { total: 0, mastered: 0 };
      const pct = info.total ? Math.round((info.mastered / info.total) * 100) : 0;
      const meta = LANG_STYLE[code] || { code, short: code.toUpperCase(), cls: '' };
      return `
        <div class="clean-row">
          <div class="lang-pill-circle ${meta.cls}">${meta.short}</div>
          <div style="flex:1; min-width:0">
            <div style="font-weight:700; font-size:13.5px">${langLabel(meta.code)}</div>
            <div class="small muted">${info.mastered} / ${info.total} ${t('mastered').toLowerCase()}</div>
          </div>
          <div class="mini-bar"><i class="${pct >= 70 ? 'ok' : ''}" style="width:${pct}%"></i></div>
          <span style="font-size:12.5px; font-weight:700; min-width:36px; text-align:right; font-variant-numeric:tabular-nums">${pct}%</span>
        </div>`;
    })
    .join('');

  const challengesHtml = (g.daily_challenges || [])
    .map((ch) => {
      const labelFn = c.chLabels[ch.id];
      const label = labelFn ? labelFn(ch.target) : ch.id;
      const cpct = Math.min(100, Math.round((ch.current / Math.max(1, ch.target)) * 100));
      return `
        <div class="clean-row">
          <div class="lang-pill-circle ${ch.done ? 'ok' : ''}">${ch.done ? icon('check', 15) : icon('target', 15)}</div>
          <div style="flex:1; min-width:0">
            <div style="font-weight:600; font-size:13.5px">${escapeHtml(label)}</div>
            <div class="mini-bar" style="width:140px; margin-top:6px"><i class="${ch.done ? 'ok' : ''}" style="width:${cpct}%"></i></div>
          </div>
          <span class="badge ${ch.done ? 'badge-success' : 'badge-warning'}">${ch.done ? c.done : `+${ch.xp} XP`}</span>
        </div>`;
    })
    .join('');

  const badgesHtml = (g.badges || [])
    .map(
      (b) => `
      <span class="badge-chip ${b.unlocked ? 'unlocked' : ''}" title="${escapeHtml(c.badgeLabels[b.id] || b.id)}">
        ${icon(BADGE_SVG[b.id] || 'award', 13)}
        <span>${escapeHtml(c.badgeLabels[b.id] || b.id)}</span>
      </span>`
    )
    .join('');

  const dp = data.daily_path || { steps: [], next_index: 0, completed: 0, total: 4, all_done: false };
  const pathIcons = {
    warmup_srs: 'brain',
    guided_learn: 'zap',
    audio_spell: 'headphones',
    game_match: 'timer',
    game_blast: 'rocket',
    game_blocks: 'grid',
    game_gravity: 'orbit',
  };
  const weakCount = Number(data.weak_count || 0);
  const nextStep = dp.steps[dp.next_index] || dp.steps[0] || null;
  const pathStepsHtml = (dp.steps || [])
    .map((st, idx) => {
      const stateCls = st.done ? 'done' : idx === dp.next_index ? 'current' : '';
      const txt = c.pathSteps[st.id] || { title: st.mode, sub: '' };
      const subLine = st.set_title ? st.set_title : txt.sub;
      return `
        <button type="button" class="path-step ${stateCls}" data-path-idx="${idx}" title="${escapeHtml(subLine)}">
          <div class="path-node">${st.done ? icon('check', 19) : icon(pathIcons[st.id] || 'spark', 19)}</div>
          <span class="path-step-title">${escapeHtml(txt.title)}</span>
          <span class="path-step-meta">${escapeHtml(subLine)}</span>
          <span class="small muted" style="font-size:11px; font-variant-numeric:tabular-nums">${st.est_min} min · +${st.xp} XP</span>
        </button>`;
    })
    .join('');

  const recentRowsHtml = (data.recent_sets || []).length
    ? data.recent_sets
        .map((s) => {
          const code = (s.term_lang || 'en').slice(0, 2).toLowerCase();
          const meta = LANG_STYLE[code] || { short: code.toUpperCase(), cls: '' };
          return `
            <div class="clean-row clickable" role="button" tabindex="0" data-open-set="${s.id}">
              <div class="lang-pill-circle ${meta.cls}">${s.set_type === 'diagram' ? icon('map', 15) : meta.short}</div>
              <div style="flex:1; min-width:0">
                <div style="font-weight:700; font-size:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">${escapeHtml(s.title)}</div>
                <div class="small muted">${s.card_count} ${c.terms} · ${s.due_count} ${c.due}</div>
              </div>
              <div class="mini-bar"><i class="${s.memory_score >= 70 ? 'ok' : ''}" style="width:${s.memory_score}%"></i></div>
              <span style="font-size:12.5px; font-weight:700; min-width:36px; text-align:right; font-variant-numeric:tabular-nums">${s.memory_score}%</span>
              <span style="color:var(--text-dim)">${icon('arrowRight', 15)}</span>
            </div>`;
        })
        .join('')
    : `<div class="muted small" style="padding:18px 4px">Aún no tienes sets. Crea uno nuevo o importa tus apuntes de Quizlet.</div>`;

  container.innerHTML = `
    <div class="between row-wrap" style="margin-bottom:18px">
      <div>
        <h1 class="page-title">${t('dashWelcome')}</h1>
        <p class="page-subtitle">${t('dashSubtitle')}</p>
      </div>
      <div class="row-wrap">
        <button class="btn btn-sm" id="dashImportBtn">${icon('import', 14)} ${t('dashImport')}</button>
        <button class="btn btn-sm" id="dashNewSetBtn">${icon('plus', 14)} ${t('dashNewSet')}</button>
      </div>
    </div>

    <!-- Signature Hero (Style 1 + 2): Action & Level on left, 7-day SVG Bar Chart on right -->
    <section class="hero-banner">
      <div>
        <span class="hero-eyebrow">${icon('award', 13)} ${c.level} ${g.level} · ${escapeHtml(rank)} · ${g.xp} XP</span>
        <div class="hero-big-num">${dueCount} ${c.cardsDue}</div>
        <div class="hero-sub">${g.xp_in_level} / ${g.xp_next} XP → ${c.level} ${g.level + 1}</div>
        <div class="hero-xp-bar"><div style="width:${xpPct}%"></div></div>
        <div class="hero-actions">
          <button class="btn-hero-white" id="dashStartSrs">${icon('brain', 16)} ${t('dashReviewDue')}</button>
          <button class="btn-hero-glass" id="dashDiagnosticBtn">${icon('flask', 15)} ${t('btnDiagnostic')}</button>
        </div>
      </div>

      <div class="hero-chart-panel">
        <div class="between" style="margin-bottom:6px">
          <span style="font-size:12px; font-weight:600; color:rgba(255,255,255,0.82)">${c.weekActivity}</span>
          <span style="font-size:12px; font-weight:700; color:#ffffff; font-variant-numeric:tabular-nums">${totalWeek} ${c.weekUnit}</span>
        </div>
        ${weeklySvg}
      </div>
    </section>

    <!-- Open KPI Strip (no boxes) -->
    <section class="kpi-strip">
      <div class="kpi-cell">
        <span class="kpi-cell-val">${data.reviewed_today} / ${dailyGoal}</span>
        <span class="kpi-cell-lbl">${t('statGoal')}</span>
        <div class="mini-bar" style="width:100%; max-width:130px; margin-top:4px"><i class="${goalPct >= 100 ? 'ok' : ''}" style="width:${goalPct}%"></i></div>
      </div>
      <div class="kpi-cell">
        <span class="kpi-cell-val">${data.streak}</span>
        <span class="kpi-cell-lbl">${t('statStreak')} · ${c.activeDays}</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-cell-val">${data.mastered_cards} / ${data.total_cards}</span>
        <span class="kpi-cell-lbl">${t('statMastered')} · ${data.total_sets} sets</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-cell-val">${challengesDone} / ${challengesTotal}</span>
        <span class="kpi-cell-lbl">${c.challengesToday}</span>
      </div>
    </section>

    <!-- Duolingo-style Guided Daily Path (1 click, zero friction) -->
    <section class="daily-path-wrap">
      <div class="between row-wrap">
        <div class="row" style="gap:10px">
          <span class="section-title">${c.pathTitle}</span>
          <span class="badge ${dp.all_done ? 'badge-success' : 'badge-accent'}">${dp.completed} / ${dp.total}</span>
        </div>
        ${
          nextStep
            ? `<button class="btn btn-primary btn-sm" id="dashStartDailyStep">
                 ${icon('zap', 14)} ${dp.all_done ? c.pathAllDone : c.pathStart(nextStep.step)} →
               </button>`
            : ''
        }
      </div>
      <div class="daily-path-grid">${pathStepsHtml}</div>
    </section>

    <!-- Open 2-column sections (no boxes) -->
    <div class="grid-2 open-section">
      <div>
        <div class="section-hd">
          <span class="section-title">${c.challengesTitle}</span>
          <span class="small muted" style="font-variant-numeric:tabular-nums">${challengesDone}/${challengesTotal}</span>
        </div>
        <div class="clean-list">${challengesHtml}</div>

        <div class="section-hd" style="margin-top:20px">
          <span class="section-title">${c.badgesTitle}</span>
        </div>
        <div class="row-wrap" style="gap:7px">${badgesHtml}</div>
      </div>

      <div>
        <div class="section-hd">
          <span class="section-title">${t('langProgress')}</span>
          <span class="small muted">${learningLangs.map((l) => l.toUpperCase()).join(' · ')}</span>
        </div>
        <div class="clean-list">${langRowsHtml}</div>

        <div class="section-hd" style="margin-top:20px">
          <span class="section-title">Entrenamiento Especial</span>
        </div>
        <div class="clean-list">
          <div class="clean-row">
            <div class="lang-pill-circle hot">${icon('flame', 15)}</div>
            <div style="flex:1; min-width:0">
              <div style="font-weight:700; font-size:13.5px">${c.weakTitle}</div>
              <div class="small muted">${c.weakSub(weakCount)}</div>
            </div>
            ${
              weakCount > 0
                ? `<div class="row" style="gap:6px">
                     <button class="btn btn-primary btn-sm" id="dashWeakLearn">Learn</button>
                     <button class="btn btn-sm" id="dashWeakMatch">Match</button>
                   </div>`
                : `<span class="badge badge-success">0</span>`
            }
          </div>
          <div class="clean-row clickable" role="button" tabindex="0" id="dashGoListening">
            <div class="lang-pill-circle">${icon('headphones', 15)}</div>
            <div style="flex:1; min-width:0">
              <div style="font-weight:700; font-size:13.5px">${c.listenRowTitle}</div>
              <div class="small muted">${c.listenRowSub}</div>
            </div>
            <span style="color:var(--text-dim)">${icon('arrowRight', 15)}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Recent Sets as clean native list -->
    <section class="open-section" style="margin-top:8px">
      <div class="section-hd">
        <span class="section-title">${t('recentSets')}</span>
        <button class="btn btn-ghost btn-sm" id="dashViewAll">${t('viewAllLib')}</button>
      </div>
      <div class="clean-list" id="dashRecentGrid">${recentRowsHtml}</div>
    </section>
  `;

  function launchPathStep(st) {
    if (!st) return app.navigate('srs');
    if (st.mode === 'srs' || !st.set_id) {
      return app.navigate('srs');
    }
    return app.navigate('study', { setId: st.set_id, mode: st.mode });
  }

  container.querySelector('#dashStartDailyStep')?.addEventListener('click', () => launchPathStep(nextStep));
  container.querySelectorAll('[data-path-idx]').forEach((btn) => {
    btn.addEventListener('click', () => launchPathStep(dp.steps[Number(btn.dataset.pathIdx)]));
  });

  async function launchWeakSpots(mode) {
    const ws = await api.getWeakSpots(20);
    if (!ws.cards || !ws.cards.length) return;
    app.navigate('study', { mode, combinedSet: ws });
  }
  container.querySelector('#dashWeakLearn')?.addEventListener('click', () => launchWeakSpots('learn'));
  container.querySelector('#dashWeakMatch')?.addEventListener('click', () => launchWeakSpots('match'));
  const listenRow = container.querySelector('#dashGoListening');
  listenRow?.addEventListener('click', () => app.navigate('listening'));
  listenRow?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); app.navigate('listening'); }
  });

  container.querySelector('#dashStartSrs')?.addEventListener('click', () => app.navigate('srs'));
  container.querySelector('#dashDiagnosticBtn')?.addEventListener('click', () => app.navigate('diagnostic'));
  container.querySelector('#dashImportBtn')?.addEventListener('click', () => app.navigate('importer'));
  container.querySelector('#dashNewSetBtn')?.addEventListener('click', () => app.navigate('create-set'));
  container.querySelector('#dashViewAll')?.addEventListener('click', () => app.navigate('library'));
  container.querySelectorAll('[data-open-set]').forEach((el) => {
    const open = () => app.navigate('set', { id: Number(el.dataset.openSet) });
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
  });
}
