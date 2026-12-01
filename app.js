const MAX_TONES = 12;
const STORAGE_KEY = 'muestrario-cotton-tones';
const byId = id => document.getElementById(id);
const grid = byId('swatchGrid');
const filters = byId('gamaFilters');
const search = byId('searchInput');
const chips = byId('selectedChips');
const pattern = byId('pattern');
const solidTone = byId('solidTone');
const firstTone = byId('firstTone');
const secondTone = byId('secondTone');
const ratio = byId('ratio');
const selected = new Set();
const cards = new Map();
let colorsByCode;
let family = 'Todos';
let query = '';
let consultText = '';
let toastTimer;

function announce(message) {
  const toast = byId('toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('show');
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3600);
}

function linearChannel(channel) {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function linearRgb(hex) {
  return [1, 3, 5].map(index => linearChannel(parseInt(hex.slice(index, index + 2), 16) / 255));
}

function toOklab(hex) {
  const [r, g, b] = linearRgb(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
  ];
}

function fromOklab([lightness, a, b]) {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  ];
  return '#' + rgb.map(value => {
    const linear = Math.max(0, Math.min(1, value));
    const channel = linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
    return Math.round(255 * channel).toString(16).padStart(2, '0');
  }).join('').toUpperCase();
}

function toneLabel(tone) {
  return `${tone.nombre} (${tone.codigo})`;
}

function restoreSelection() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) {
      saved.filter(code => colorsByCode.get(code)?.disponible).slice(0, MAX_TONES)
        .forEach(code => selected.add(code));
    }
  } catch {
    // The catalog remains usable with blocked storage or invalid saved data.
  }
}

function saveSelection() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...selected]));
  } catch {
    // Keep the selection in memory if storage is unavailable.
  }
}

function createYarnSvg(hex) {
  return `
    <svg viewBox="0 0 120 56" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="6" y="7" width="108" height="42" rx="21" fill="${hex}" stroke="rgba(0,0,0,0.22)" stroke-width="2"/>
      <path d="M24 9C29 21 29 35 24 47M36 7C41 20 41 36 36 49M84 7C79 20 79 36 84 49M96 9C91 21 91 35 96 47" stroke="rgba(0,0,0,0.18)" stroke-width="1.6"/>
      <rect x="43" y="6" width="34" height="44" rx="3" fill="#171614"/>
      <rect x="47" y="24" width="26" height="6" rx="2" fill="#d9b25f"/>
    </svg>
  `;
}

function createCard(tone) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'swatch-card';
  card.disabled = !tone.disponible;
  card.style.setProperty('--tone', tone.hex);
  const mark = document.createElement('span');
  mark.className = 'card-tone';
  mark.setAttribute('aria-hidden', 'true');
  mark.innerHTML = createYarnSvg(tone.hex);
  const info = document.createElement('span');
  info.className = 'card-info';
  const name = document.createElement('strong');
  name.textContent = tone.nombre;
  const detail = document.createElement('span');
  detail.className = 'card-detail';
  detail.textContent = `#${tone.codigo} · ${tone.hex}`;
  const status = document.createElement('span');
  status.className = 'card-status';
  status.textContent = tone.disponible ? tone.etiqueta : 'Agotado';
  status.hidden = !status.textContent;
  const indicator = document.createElement('span');
  indicator.className = 'card-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  info.append(name, detail, status);
  card.append(mark, info, indicator);
  card.addEventListener('click', () => toggleTone(tone));
  cards.set(tone.codigo, { card, indicator });
  grid.append(card);
}

function renderFilters() {
  for (const name of ['Todos', ...new Set([...colorsByCode.values()].map(tone => tone.gama))]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'filter-btn';
    button.textContent = name;
    button.setAttribute('aria-pressed', String(name === family));
    button.addEventListener('click', () => {
      family = name;
      for (const filter of filters.children) {
        filter.setAttribute('aria-pressed', String(filter === button));
      }
      filterCards();
    });
    filters.append(button);
  }
}

function normalize(value) {
  return value.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

function filterCards() {
  let count = 0;
  for (const [code, { card }] of cards) {
    const tone = colorsByCode.get(code);
    const matchesFamily = family === 'Todos' || tone.gama === family;
    const matchesSearch = [tone.nombre, tone.codigo, tone.gama].some(value => normalize(value).includes(query));
    card.hidden = !matchesFamily || !matchesSearch;
    if (!card.hidden) count++;
  }
  byId('resultsCount').textContent = count
    ? `${count} de ${cards.size} tonos`
    : 'No hay coincidencias. Prueba otro nombre, código o familia.';
}

function toggleTone(tone, fromChip = false) {
  const removing = selected.has(tone.codigo);
  if (!removing && selected.size === MAX_TONES) {
    announce('Alcanzaste el máximo de 12 tonos. Quita uno para elegir otro.');
    return;
  }
  const chipIndex = [...selected].indexOf(tone.codigo);
  if (removing) selected.delete(tone.codigo);
  else selected.add(tone.codigo);
  saveSelection();
  renderSelection();
  if (fromChip) {
    const next = chips.children[Math.min(chipIndex, chips.children.length - 1)];
    (next?.firstElementChild ?? byId('simulacion')).focus();
  }
  announce(`${tone.nombre} ${removing ? 'quitado' : 'agregado'}. ${selected.size} de ${MAX_TONES} tonos.`);
}

function populateToneSelect(select, tones, preferred) {
  select.replaceChildren(...tones.map(tone => new Option(toneLabel(tone), tone.codigo)));
  if (tones.some(tone => tone.codigo === preferred)) select.value = preferred;
}

function renderSelection() {
  for (const [code, { card, indicator }] of cards) {
    if (card.disabled) continue;
    card.setAttribute('aria-pressed', String(selected.has(code)));
    indicator.textContent = selected.has(code) ? '✓' : '+';
  }

  const tones = [...selected].map(code => colorsByCode.get(code));
  byId('selectedCount').textContent = `${tones.length} de ${MAX_TONES} tonos seleccionados`;
  byId('selectionBadge').textContent = `${tones.length}/${MAX_TONES}`;
  chips.replaceChildren(...tones.map(tone => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mini-chip';
    button.setAttribute('aria-label', `Quitar ${toneLabel(tone)}, ${tone.hex}`);
    const dot = document.createElement('span');
    dot.className = 'mini-dot';
    dot.style.backgroundColor = tone.hex;
    dot.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = `${toneLabel(tone)} · ${tone.hex}`;
    const remove = document.createElement('span');
    remove.textContent = '×';
    remove.setAttribute('aria-hidden', 'true');
    button.append(dot, text, remove);
    button.addEventListener('click', () => toggleTone(tone, true));
    item.append(button);
    return item;
  }));
  byId('designControls').hidden = tones.length === 0;
  byId('shareControls').hidden = tones.length === 0;
  byId('clearSelectionTop').hidden = tones.length === 0;
  for (const option of pattern.options) option.disabled = option.value !== 'solid' && tones.length < 2;
  if (pattern.selectedOptions[0].disabled) pattern.value = 'solid';
  populateToneSelect(solidTone, tones, solidTone.value);
  populateToneSelect(firstTone, tones, firstTone.value);
  updateSecondTone(tones);
  renderPreview();
}

function updateSecondTone(tones = [...selected].map(code => colorsByCode.get(code))) {
  populateToneSelect(secondTone, tones.filter(tone => tone.codigo !== firstTone.value), secondTone.value);
}

function stripeGradient(tones, narrow) {
  const width = 100 / tones.length / (narrow ? Math.max(2, Math.ceil(18 / tones.length)) : 1);
  const stops = tones.map((tone, index) => `${tone.hex} ${width * index}% ${width * (index + 1)}%`);
  return `${narrow ? 'repeating-linear-gradient' : 'linear-gradient'}(90deg, ${stops.join(', ')})`;
}

function renderPreview() {
  const shade = byId('lampShade');
  const description = byId('previewDescription');
  byId('solidControls').hidden = pattern.value !== 'solid';
  byId('mixControls').hidden = pattern.value !== 'mix';
  if (!selected.size) {
    shade.style.removeProperty('--shade');
    description.textContent = 'Selecciona un tono para ver la lámpara.';
    return;
  }

  const tones = [...selected].map(code => colorsByCode.get(code));
  const patternName = pattern.selectedOptions[0].textContent;
  let appearance;
  let detail;
  if (pattern.value === 'solid') {
    const tone = colorsByCode.get(solidTone.value);
    appearance = tone.hex;
    detail = toneLabel(tone);
  } else if (pattern.value === 'mix') {
    const first = colorsByCode.get(firstTone.value);
    const second = colorsByCode.get(secondTone.value);
    const percent = Number(ratio.value);
    const remaining = 100 - percent;
    const firstLab = toOklab(first.hex);
    const secondLab = toOklab(second.hex);
    appearance = fromOklab(firstLab.map((value, i) => (value * percent + secondLab[i] * remaining) / 100));
    byId('ratioOutput').value = `${percent} % / ${remaining} %`;
    ratio.setAttribute('aria-valuetext', `${percent} % ${first.nombre}, ${remaining} % ${second.nombre}`);
    detail = `${toneLabel(first)} ${percent} % + ${toneLabel(second)} ${remaining} % · ${appearance}`;
  } else {
    appearance = stripeGradient(tones, pattern.value === 'narrow');
    detail = tones.map(toneLabel).join(' · ');
  }
  shade.style.setProperty('--shade', appearance);
  description.textContent = `${patternName} · ${detail}`;
  const list = tones.map(tone => `• ${tone.linea} ${toneLabel(tone)} · ${tone.hex}`).join('\n');
  consultText = `Hola, quisiera consultar por estos tonos del muestrario de F de Francisca:\n\n${list}\n\nPatrón: ${description.textContent}`;
  byId('whatsappBtn').href = `https://wa.me/?text=${encodeURIComponent(consultText)}`;
  byId('emailBtn').href = `mailto:?subject=${encodeURIComponent('Consulta sobre tonos Cotton')}&body=${encodeURIComponent(consultText)}`;
}

search.addEventListener('input', () => {
  query = normalize(search.value);
  filterCards();
});
pattern.addEventListener('change', renderPreview);
solidTone.addEventListener('change', renderPreview);
firstTone.addEventListener('change', () => {
  updateSecondTone();
  renderPreview();
});
secondTone.addEventListener('change', renderPreview);
ratio.addEventListener('input', renderPreview);

byId('clearSelectionTop').addEventListener('click', () => {
  selected.clear();
  saveSelection();
  renderSelection();
  search.focus();
  announce('Selección limpia. 0 de 12 tonos.');
});

byId('copyListBtn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(consultText);
    announce('Lista de colores copiada al portapapeles.');
  } catch {
    announce('No se pudo copiar la lista. Puedes abrir la consulta por correo o WhatsApp.');
  }
});

async function init() {
  try {
    const response = await fetch('colores.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    colorsByCode = new Map(data.colores.map(tone => [tone.codigo, tone]));
    byId('footerNote').textContent = data.nota_pie;
    restoreSelection();
    renderFilters();
    data.colores.forEach(createCard);
    filterCards();
    renderSelection();
  } catch (error) {
    byId('resultsCount').textContent = 'Error al cargar el catálogo de colores.';
    console.error(error);
  }
}

init();
