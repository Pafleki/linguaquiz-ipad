// Modes 1 & 2: Flashcards (3D flip, Track Progress, Autoplay, Shuffle) + Spaced Repetition (SRS SM-2)

import { api, escapeHtml, langLabel, showToast } from '../api.js';
import { prefetchSpeech, speakText, stopAudio } from '../audio.js';
import { t } from '../i18n.js';
import { renderCardRichText } from '../richtext.js';

export function renderFlashcardsMode(container, app, set, { isSrs = false, dueCards = null } = {}) {
  const startTime = Date.now();
  let allCards = (dueCards || set.cards || []).map((c) => ({ ...c }));
  let onlyStarred = false;
  let answerWith = 'definition'; // 'definition' (show term first) | 'term' (show definition first)
  let trackProgress = true;
  let slowAudio = false;
  let autoplay = false;
  let autoplayTimer = null;

  let deck = [...allCards];
  let idx = 0;
  let flipped = false;
  let knowIds = new Set();
  let learningIds = new Set();
  let reviewedCount = 0;
  let correctCount = 0;

  function cardLangs(c) {
    return {
      termLang: c.term_lang || c.source_term_lang || set.term_lang || 'en-GB',
      defLang: c.def_lang || c.source_def_lang || set.def_lang || 'es-ES',
    };
  }

  function rebuildDeck(shuffle = false) {
    let list = onlyStarred ? allCards.filter((c) => c.starred) : [...allCards];
    if (shuffle) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    deck = list;
    idx = 0;
    flipped = false;
    knowIds.clear();
    learningIds.clear();
  }

  function stopAutoplay() {
    autoplay = false;
    if (autoplayTimer) {
      clearInterval(autoplayTimer);
      autoplayTimer = null;
    }
  }

  function speakCurrentSide() {
    const c = deck[idx];
    if (!c) return;
    const { termLang, defLang } = cardLangs(c);
    const showingTerm = (answerWith === 'definition' && !flipped) || (answerWith === 'term' && flipped);
    const text = showingTerm ? c.term : c.definition;
    const lang = showingTerm ? termLang : defLang;
    const customUrl = showingTerm ? c.term_audio_path : c.def_audio_path;
    const rate = slowAudio ? 0.65 : Number(app.settings.tts_rate || 1.0);
    speakText(text, lang, { rate, customAudioUrl: customUrl, settings: app.settings });
  }

  async function finishSession() {
    stopAutoplay();
    stopAudio();
    const duration = Math.round((Date.now() - startTime) / 1000);
    if (reviewedCount > 0) {
      await api.recordSession({
        set_id: set.id || null,
        mode: isSrs ? 'srs' : 'flashcards',
        cards_reviewed: reviewedCount,
        correct_count: correctCount,
        duration_sec: duration,
      });
      app.refreshSidebar();
    }

    container.innerHTML = `
      <div class="card" style="max-width:640px; margin:32px auto; text-align:center; padding:36px">
        <div style="font-size:48px">🎉</div>
        <h1 class="mt-12">${isSrs ? '¡Repaso SRS completado!' : '¡Ronda de Flashcards completada!'}</h1>
        <p class="muted mt-12">Has revisado <strong>${reviewedCount}</strong> tarjetas en ${duration}s.</p>
        ${
          !isSrs && trackProgress
            ? `<div class="row-wrap mt-12" style="justify-content:center">
                 <span class="badge badge-success">✅ Lo sé: ${knowIds.size}</span>
                 <span class="badge badge-warning">🔁 Todavía aprendiendo: ${learningIds.size}</span>
               </div>`
            : ''
        }
        <div class="row-wrap mt-20" style="justify-content:center">
          ${
            !isSrs && learningIds.size > 0
              ? `<button class="btn btn-primary" id="fcRetryLearning">🔁 Repasar solo las ${learningIds.size} que faltan</button>`
              : ''
          }
          <button class="btn" id="fcRestart">🔄 Empezar de nuevo</button>
          <button class="btn btn-ghost" id="fcBack">← Volver</button>
        </div>
      </div>
    `;

    container.querySelector('#fcRetryLearning')?.addEventListener('click', () => {
      deck = allCards.filter((c) => learningIds.has(c.id));
      idx = 0;
      flipped = false;
      learningIds.clear();
      draw();
    });
    container.querySelector('#fcRestart')?.addEventListener('click', () => {
      rebuildDeck(false);
      draw();
    });
    container.querySelector('#fcBack')?.addEventListener('click', () => {
      if (set.id) app.navigate('set', { id: set.id });
      else app.navigate('dashboard');
    });
  }

  async function rateSrs(rating) {
    stopAudio();
    const c = deck[idx];
    if (!c) return;
    await api.reviewSrs(c.id, rating);
    reviewedCount++;
    if (rating >= 3) correctCount++;
    if (rating === 1) {
      // Re-insert card a few positions later in this session
      deck.splice(Math.min(deck.length, idx + 3), 0, c);
    }
    idx++;
    flipped = false;
    if (idx >= deck.length) return finishSession();
    draw();
  }

  function markFlashcard(known) {
    stopAudio();
    const c = deck[idx];
    if (!c) return;
    reviewedCount++;
    if (known) {
      knowIds.add(c.id);
      learningIds.delete(c.id);
      correctCount++;
    } else {
      learningIds.add(c.id);
      knowIds.delete(c.id);
    }
    idx++;
    flipped = false;
    if (idx >= deck.length) return finishSession();
    draw();
  }

  function draw() {
    if (!deck.length) {
      container.innerHTML = `
        <div class="card" style="max-width:560px; margin:40px auto; text-align:center; padding:36px">
          <div style="font-size:44px">✨</div>
          <h2 class="mt-12">${isSrs ? '¡Estás al día con tu repaso SRS!' : 'No hay tarjetas para mostrar'}</h2>
          <p class="muted mt-12">${onlyStarred ? 'No hay tarjetas marcadas con estrella en este set.' : 'Vuelve más tarde o practica en Learn / Match / Gravity.'}</p>
          <div class="row-wrap mt-20" style="justify-content:center">
            ${onlyStarred ? `<button class="btn btn-primary" id="fcClearStarFilter">Ver todas las tarjetas</button>` : ''}
            <button class="btn" id="fcEmptyBack">← Volver</button>
          </div>
        </div>
      `;
      container.querySelector('#fcClearStarFilter')?.addEventListener('click', () => {
        onlyStarred = false;
        rebuildDeck();
        draw();
      });
      container.querySelector('#fcEmptyBack')?.addEventListener('click', () => {
        if (set.id) app.navigate('set', { id: set.id });
        else app.navigate('dashboard');
      });
      return;
    }

    const c = deck[idx];
    const { termLang, defLang } = cardLangs(c);
    // Pre-warm audio for current and next card
    prefetchSpeech(c.term, termLang, { customAudioUrl: c.term_audio_path, settings: app.settings });
    if (deck[idx + 1]) {
      const nxtLangs = cardLangs(deck[idx + 1]);
      prefetchSpeech(deck[idx + 1].term, nxtLangs.termLang, { customAudioUrl: deck[idx + 1].term_audio_path, settings: app.settings });
    }
    const frontIsTerm = answerWith === 'definition';
    const frontText = frontIsTerm ? renderCardRichText(c.term, c.term_html) : renderCardRichText(c.definition, c.definition_html);
    const backText = frontIsTerm ? renderCardRichText(c.definition, c.definition_html) : renderCardRichText(c.term, c.term_html);
    const frontLang = frontIsTerm ? termLang : defLang;
    const backLang = frontIsTerm ? defLang : termLang;
    const pct = Math.round(((idx + 1) / deck.length) * 100);
    const previews = c.interval_previews || { 1: '10 min', 2: '12 h', 3: '1 día', 4: '4 días' };

    container.innerHTML = `
      <div class="between row-wrap" style="margin-bottom:14px">
        <div class="row">
          <button class="btn btn-sm" id="fcBackTop">${t('exit')}</button>
          <h3>${isSrs ? '🧠 SRS' : '🃏 Flashcards'} — ${escapeHtml(set.title || c.set_title || '')}</h3>
        </div>
        <div class="row-wrap">
          <button class="btn btn-sm ${slowAudio ? 'btn-primary' : ''}" id="fcSlow" title="0.65x">${t('slow')}</button>
          <button class="btn btn-sm" id="fcFlipDir">⇄ ${frontIsTerm ? 'T → D' : 'D → T'}</button>
          ${!isSrs ? `<button class="btn btn-sm" id="fcShuffle">${t('shuffle')}</button>` : ''}
          ${!isSrs ? `<button class="btn btn-sm ${autoplay ? 'btn-primary' : ''}" id="fcAutoplay">${autoplay ? t('pause') : t('autoplay')}</button>` : ''}
          ${!isSrs ? `<button class="btn btn-sm ${onlyStarred ? 'btn-primary' : ''}" id="fcStarOnly">${t('onlyStarred')}</button>` : ''}
        </div>
      </div>

      <div class="progress-bar" style="margin-bottom:18px"><div class="progress-fill" style="width:${pct}%"></div></div>

      <div class="flashcard-stage">
        <div class="flashcard-3d ${flipped ? 'flipped' : ''}" id="fcCard">
          <div class="flashcard-face">
            <div class="between small muted">
              <span>${langLabel(frontLang)} ${c.set_title ? `· ${escapeHtml(c.set_title)}` : ''}</span>
              <div class="row">
                <button class="icon-btn" id="fcSpeakFront" title="Escuchar (R)">🔊</button>
                <button class="icon-btn" id="fcStarBtn" title="Destacar (S)">${c.starred ? '⭐' : '☆'}</button>
              </div>
            </div>
            <div class="flashcard-content">
              ${frontIsTerm && c.image_path ? `<img src="${c.image_path}" class="flashcard-img" />` : ''}
              <div class="flashcard-text">${frontText}</div>
            </div>
            <div class="between small muted">
              <span>${t('pressSpace')}</span>
              <span>${idx + 1} / ${deck.length}</span>
            </div>
          </div>

          <div class="flashcard-face flashcard-back">
            <div class="between small muted">
              <span>${langLabel(backLang)}</span>
              <button class="icon-btn" id="fcSpeakBack" title="🔊 (R)">🔊</button>
            </div>
            <div class="flashcard-content">
              ${!frontIsTerm && c.image_path ? `<img src="${c.image_path}" class="flashcard-img" />` : ''}
              <div class="flashcard-text">${backText}</div>
              ${c.example ? `<div class="flashcard-example">"${escapeHtml(c.example)}"</div>` : ''}
            </div>
            <div class="between small muted">
              <span>${isSrs ? t('ratePrompt') : t('didYouKnow')}</span>
              <span>${idx + 1} / ${deck.length}</span>
            </div>
          </div>
        </div>
      </div>

      ${
        isSrs
          ? flipped
            ? `
          <div class="srs-buttons">
            <button class="srs-btn r1" data-rate="1"><span>${t('srs1')}</span><small>${previews[1]}</small></button>
            <button class="srs-btn r2" data-rate="2"><span>${t('srs2')}</span><small>${previews[2]}</small></button>
            <button class="srs-btn r3" data-rate="3"><span>${t('srs3')}</span><small>${previews[3]}</small></button>
            <button class="srs-btn r4" data-rate="4"><span>${t('srs4')}</span><small>${previews[4]}</small></button>
          </div>`
            : `<div style="text-align:center; margin-top:18px"><button class="btn btn-primary btn-lg" id="fcRevealBtn">${t('reveal')}</button></div>`
          : `
          <div class="between" style="max-width:780px; margin:18px auto 0; flex-wrap:wrap; gap:10px">
            <button class="btn" id="fcPrev" ${idx === 0 ? 'disabled' : ''}>${t('prev')}</button>
            <div class="row">
              <button class="btn btn-danger" id="fcStillLearning">${t('stillLearning')}</button>
              <button class="btn btn-success" id="fcIKnow">${t('iKnow')}</button>
            </div>
            <button class="btn" id="fcNext">${t('next')}</button>
          </div>`
      }
    `;

    container.querySelector('#fcBackTop').addEventListener('click', () => {
      stopAutoplay();
      stopAudio();
      if (set.id) app.navigate('set', { id: set.id });
      else app.navigate('dashboard');
    });
    container.querySelector('#fcSlow').addEventListener('click', () => {
      slowAudio = !slowAudio;
      draw();
    });
    container.querySelector('#fcFlipDir').addEventListener('click', () => {
      answerWith = answerWith === 'definition' ? 'term' : 'definition';
      flipped = false;
      draw();
    });
    container.querySelector('#fcShuffle')?.addEventListener('click', () => {
      rebuildDeck(true);
      showToast('Tarjetas barajadas');
      draw();
    });
    container.querySelector('#fcStarOnly')?.addEventListener('click', () => {
      onlyStarred = !onlyStarred;
      rebuildDeck(false);
      draw();
    });
    container.querySelector('#fcAutoplay')?.addEventListener('click', () => {
      if (autoplay) {
        stopAutoplay();
        draw();
      } else {
        autoplay = true;
        draw();
        speakCurrentSide();
        autoplayTimer = setInterval(() => {
          if (!flipped) {
            flipped = true;
            draw();
            speakCurrentSide();
          } else {
            idx++;
            flipped = false;
            if (idx >= deck.length) {
              finishSession();
              return;
            }
            draw();
            speakCurrentSide();
          }
        }, 2800);
      }
    });

    const toggleFlip = () => {
      flipped = !flipped;
      draw();
      if (app.settings.tts_autoplay) speakCurrentSide();
    };

    const cardEl = container.querySelector('#fcCard');
    cardEl.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      toggleFlip();
    });

    // Touch swipe left (Still learning) / swipe right (I know) on iPad & phones
    let touchStartX = 0;
    let touchStartY = 0;
    cardEl.addEventListener('touchstart', (e) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    cardEl.addEventListener('touchmove', (e) => {
      if (!touchStartX || isSrs) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 24) {
        cardEl.classList.toggle('swipe-right', dx > 0);
        cardEl.classList.toggle('swipe-left', dx < 0);
      }
    }, { passive: true });
    cardEl.addEventListener('touchend', (e) => {
      if (!touchStartX) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      cardEl.classList.remove('swipe-left', 'swipe-right');
      touchStartX = 0;
      if (!isSrs && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        markFlashcard(dx > 0);
      }
    }, { passive: true });
    container.querySelector('#fcRevealBtn')?.addEventListener('click', toggleFlip);
    container.querySelector('#fcSpeakFront')?.addEventListener('click', () => speakCurrentSide());
    container.querySelector('#fcSpeakBack')?.addEventListener('click', () => speakCurrentSide());
    container.querySelector('#fcStarBtn')?.addEventListener('click', async () => {
      const res = await api.toggleStar(c.id);
      c.starred = res.starred;
      const orig = allCards.find((x) => x.id === c.id);
      if (orig) orig.starred = res.starred;
      draw();
    });

    container.querySelectorAll('[data-rate]').forEach((b) => {
      b.addEventListener('click', () => rateSrs(Number(b.dataset.rate)));
    });
    container.querySelector('#fcStillLearning')?.addEventListener('click', () => markFlashcard(false));
    container.querySelector('#fcIKnow')?.addEventListener('click', () => markFlashcard(true));
    container.querySelector('#fcPrev')?.addEventListener('click', () => {
      if (idx > 0) { stopAudio(); idx--; flipped = false; draw(); }
    });
    container.querySelector('#fcNext')?.addEventListener('click', () => {
      stopAudio();
      reviewedCount++;
      idx++;
      flipped = false;
      if (idx >= deck.length) return finishSession();
      draw();
    });
  }

  const onKey = (e) => {
    if (e.target.matches('input, textarea, select')) return;
    if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (!deck.length) return;
      flipped = !flipped;
      draw();
    } else if (e.key.toLowerCase() === 'r') {
      e.preventDefault();
      speakCurrentSide();
    } else if (e.key.toLowerCase() === 's' && deck[idx]) {
      e.preventDefault();
      api.toggleStar(deck[idx].id).then((res) => {
        deck[idx].starred = res.starred;
        draw();
      });
    } else if (isSrs && flipped && ['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      rateSrs(Number(e.key));
    } else if (!isSrs) {
      if (e.key === 'ArrowLeft' && idx > 0) { stopAudio(); idx--; flipped = false; draw(); }
      else if (e.key === 'ArrowRight') {
        stopAudio();
        reviewedCount++;
        idx++;
        flipped = false;
        if (idx >= deck.length) finishSession();
        else draw();
      } else if (e.key === '1') markFlashcard(false);
      else if (e.key === '2') markFlashcard(true);
    }
  };

  window.addEventListener('keydown', onKey);
  app.registerCleanup(() => {
    window.removeEventListener('keydown', onKey);
    stopAutoplay();
    stopAudio();
  });

  draw();
}
