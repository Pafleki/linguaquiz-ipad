// Dynamic Special Character / Accent Bar for French, Spanish, English, etc.

const CHAR_SETS = {
  fr: {
    lower: ['é', 'è', 'ê', 'ë', 'à', 'â', 'ç', 'ù', 'û', 'ü', 'î', 'ï', 'ô', 'œ', 'æ', '«', '»', '’'],
    upper: ['É', 'È', 'Ê', 'Ë', 'À', 'Â', 'Ç', 'Ù', 'Û', 'Ü', 'Î', 'Ï', 'Ô', 'Œ', 'Æ', '«', '»', '’'],
  },
  es: {
    lower: ['á', 'é', 'í', 'ó', 'ú', 'ü', 'ñ', '¿', '¡'],
    upper: ['Á', 'É', 'Í', 'Ó', 'Ú', 'Ü', 'Ñ', '¿', '¡'],
  },
  en: {
    lower: ['’', '-', '—'],
    upper: ['’', '-', '—'],
  },
  nl: {
    lower: ['ë', 'ï', 'é', 'è', 'ó', 'ö', 'ü', 'ê', 'ĳ'],
    upper: ['Ë', 'Ï', 'É', 'È', 'Ó', 'Ö', 'Ü', 'Ê', 'Ĳ'],
  },
  de: {
    lower: ['ä', 'ö', 'ü', 'ß'],
    upper: ['Ä', 'Ö', 'Ü', 'ẞ'],
  },
  it: {
    lower: ['à', 'è', 'é', 'ì', 'ò', 'ù'],
    upper: ['À', 'È', 'É', 'Ì', 'Ò', 'Ù'],
  },
  pt: {
    lower: ['á', 'â', 'ã', 'à', 'ç', 'é', 'ê', 'í', 'ó', 'ô', 'õ', 'ú'],
    upper: ['Á', 'Â', 'Ã', 'À', 'Ç', 'É', 'Ê', 'Í', 'Ó', 'Ô', 'Õ', 'Ú'],
  },
};

export function createAccentBar(langCode, targetInput) {
  const base = (langCode || 'en').slice(0, 2).toLowerCase();
  const set = CHAR_SETS[base] || CHAR_SETS.en;
  let upper = false;

  const bar = document.createElement('div');
  bar.className = 'accent-bar';

  function render() {
    bar.innerHTML = '';
    const chars = upper ? set.upper : set.lower;

    if (set.lower.some((c, i) => c !== set.upper[i])) {
      const shiftBtn = document.createElement('button');
      shiftBtn.type = 'button';
      shiftBtn.className = 'accent-key';
      shiftBtn.textContent = upper ? '⇧ MAY' : '⇧ min';
      shiftBtn.title = 'Cambiar mayúsculas / minúsculas';
      shiftBtn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        upper = !upper;
        render();
      });
      bar.appendChild(shiftBtn);
    }

    for (const ch of chars) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'accent-key';
      btn.textContent = ch;
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault(); // Keep focus inside input
        insertAtCursor(targetInput, ch);
      });
      bar.appendChild(btn);
    }
  }

  render();
  return bar;
}

function insertAtCursor(input, char) {
  if (!input) return;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.value = input.value.slice(0, start) + char + input.value.slice(end);
  const pos = start + char.length;
  input.focus();
  input.setSelectionRange(pos, pos);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
