const MAX_TONES = 12;
const STORAGE_KEY = 'muestrario-cotton-tones';
const byId = id => document.getElementById(id);
const grid = byId('swatchGrid');
const filters = byId('gamaFilters');
const search = byId('searchInput');
const chips = byId('selectedChips');
const studio = byId('lampStudio');
const dialog = byId('previewDialog');
const previewButton = document.querySelector('.preview-button');
const mobilePreview = matchMedia('(max-width: 740px)');
const toast = byId('toast');
const selected = new Set();
const cards = new Map();
let colorsByCode;
let family = 'Todos';
let query = '';
let selectionText = '';
let toastTimer;

function announce(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('show');
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3600);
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
  byId('shareControls').hidden = tones.length === 0;
  if (!tones.length) byId('orderDetails').open = false;
  byId('clearSelectionTop').hidden = tones.length === 0;
  renderPreview(tones);
}

function renderPreview(tones) {
  const shade = byId('lampShade');
  const description = byId('previewDescription');
  if (!tones.length) {
    shade.style.removeProperty('--shade');
    description.textContent = 'Selecciona un tono para ver la lámpara.';
    return;
  }

  const patternName = 'Franjas verticales';
  const detail = tones.map(toneLabel).join(' · ');
  const stops = tones.map((tone, index) => {
    const start = index * 100 / tones.length;
    const end = (index + 1) * 100 / tones.length;
    return `${tone.hex} ${start}% ${end}%`;
  });
  const appearance = tones.length === 1 ? tones[0].hex
    : `linear-gradient(to right, ${stops.join(', ')})`;
  shade.style.setProperty('--shade', appearance);
  description.textContent = `${patternName} · ${detail}`;
  const list = tones.map(tone => `• ${tone.linea} ${toneLabel(tone)} · ${tone.hex}`).join('\n');
  selectionText = `${list}\n\nPatrón: ${description.textContent}`;
}

search.addEventListener('input', () => {
  query = normalize(search.value);
  filterCards();
});
previewButton.addEventListener('click', () => {
  dialog.append(studio, toast);
  dialog.showModal();
  dialog.scrollTop = 0;
});

dialog.addEventListener('close', () => {
  document.querySelector('.workspace-layout').append(studio);
  dialog.after(toast);
  const focusTarget = mobilePreview.matches ? previewButton : byId('simulacion');
  focusTarget.focus({ preventScroll: true });
});

mobilePreview.addEventListener('change', () => {
  if (dialog.open && !mobilePreview.matches) dialog.close();
});

byId('clearSelectionTop').addEventListener('click', () => {
  selected.clear();
  saveSelection();
  renderSelection();
  search.focus();
  announce('Selección limpia. 0 de 12 tonos.');
});

const orderForm = byId('orderForm');
const orderStatus = byId('orderStatus');

orderForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = event.submitter;
  if (!selected.size || submit.disabled) return;
  const order = {
    name: byId('orderName').value.trim(),
    email: byId('orderEmail').value.trim(),
    phone: `+569${byId('orderPhone').value}`,
    codes: [...selected]
  };

  submit.disabled = true;
  orderStatus.textContent = 'Enviando pedido…';
  try {
    const response = await fetch('/api/pedidos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order)
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      orderStatus.textContent = result.error ?? 'No pudimos confirmar el envío. Intenta nuevamente.';
      return;
    }
    orderForm.reset();
    orderStatus.textContent = 'Pedido enviado. Te contactaremos con los datos que ingresaste.';
  } catch {
    orderStatus.textContent = 'No pudimos confirmar el envío. Revisa tu conexión e intenta nuevamente.';
  } finally {
    submit.disabled = false;
  }
});

byId('copyListBtn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(selectionText);
    announce('Lista de colores copiada al portapapeles.');
  } catch {
    announce('No se pudo copiar la lista. Puedes enviar el pedido desde el formulario.');
  }
});

async function init() {
  try {
    const response = await fetch('colores.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    colorsByCode = new Map(data.colores.map(tone => [tone.codigo, tone]));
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
