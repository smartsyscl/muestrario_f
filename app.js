const state = {
  data: null,
  selectedGama: 'Todos',
  searchQuery: '',
  selectedCodes: new Set()
};

const swatchGrid = document.getElementById('swatchGrid');
const gamaFilters = document.getElementById('gamaFilters');
const searchInput = document.getElementById('searchInput');
const resultsCount = document.getElementById('resultsCount');
const footerNote = document.getElementById('footerNote');
const selectionBar = document.getElementById('selectionBar');
const selectedCount = document.getElementById('selectedCount');
const selectedChips = document.getElementById('selectedChips');
const copyListBtn = document.getElementById('copyListBtn');
const whatsappBtn = document.getElementById('whatsappBtn');
const clearSelectionTop = document.getElementById('clearSelectionTop');
const toast = document.getElementById('toast');

function getContrastTextColor(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.56 ? '#171513' : '#FFFFFF';
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2400);
}

function renderFilters() {
  const gamas = ['Todos', ...new Set(state.data.colores.map(c => c.gama))];
  gamaFilters.innerHTML = '';

  gamas.forEach(gama => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filter-btn ${state.selectedGama === gama ? 'active' : ''}`;
    btn.textContent = gama;
    btn.addEventListener('click', () => {
      state.selectedGama = gama;
      renderFilters();
      renderCards();
    });
    gamaFilters.appendChild(btn);
  });
}

function getFilteredColors() {
  const q = state.searchQuery.trim().toLowerCase();
  return state.data.colores.filter(item => {
    const matchesGama = state.selectedGama === 'Todos' || item.gama === state.selectedGama;
    const matchesQuery =
      !q ||
      item.nombre.toLowerCase().includes(q) ||
      item.codigo.toLowerCase().includes(q) ||
      item.gama.toLowerCase().includes(q);
    return matchesGama && matchesQuery;
  });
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

function renderCards() {
  const filtered = getFilteredColors();
  resultsCount.textContent = `Mostrando ${filtered.length} de ${state.data.colores.length} tonos disponibles`;
  swatchGrid.innerHTML = '';

  filtered.forEach(item => {
    const textColor = getContrastTextColor(item.hex);
    const isSelected = state.selectedCodes.has(item.codigo);

    const card = document.createElement('article');
    card.className = `swatch-card ${isSelected ? 'selected' : ''} ${!item.disponible ? 'unavailable' : ''}`;
    card.style.backgroundColor = item.hex;
    card.style.color = textColor;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-pressed', String(isSelected));

    const badgeExtra = !item.disponible
      ? '<span class="status-badge">AGOTADO</span>'
      : item.etiqueta
      ? `<span class="status-badge">${item.etiqueta}</span>`
      : '';

    card.innerHTML = `
      <div>
        <div class="card-top">
          <div class="card-title-group">
            <span class="linea-label">${item.linea}</span>
            <h2 class="color-name">${item.nombre}</h2>
          </div>
          <span class="check-circle" title="Seleccionar color">
            ${isSelected ? '✓' : '+'}
          </span>
        </div>
        <div class="card-middle">
          <span class="tono-real-badge">TONO REAL</span>
          ${badgeExtra}
        </div>
      </div>

      <div class="card-bottom">
        <span class="code-chip">#${item.codigo} · ${item.hex}</span>
        <div class="yarn-illustration">
          ${createYarnSvg(item.hex)}
          <span class="yarn-caption">Ovillo ilustrativo</span>
        </div>
      </div>
    `;

    const toggleSelect = () => {
      if (state.selectedCodes.has(item.codigo)) {
        state.selectedCodes.delete(item.codigo);
      } else {
        state.selectedCodes.add(item.codigo);
      }
      renderCards();
      updateSelectionBar();
    };

    card.addEventListener('click', toggleSelect);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleSelect();
      }
    });

    swatchGrid.appendChild(card);
  });
}

function updateSelectionBar() {
  const selectedItems = state.data.colores.filter(c => state.selectedCodes.has(c.codigo));
  const count = selectedItems.length;

  if (count === 0) {
    selectionBar.classList.add('hidden');
    clearSelectionTop.classList.add('hidden');
    return;
  }

  selectionBar.classList.remove('hidden');
  clearSelectionTop.classList.remove('hidden');
  selectedCount.textContent = `${count} ${count === 1 ? 'color seleccionado' : 'colores seleccionados'}`;

  selectedChips.innerHTML = selectedItems
    .map(
      item => `
      <span class="mini-chip">
        <span class="mini-dot" style="background:${item.hex}"></span>
        ${item.nombre} (${item.codigo})
      </span>
    `
    )
    .join('');

  const listText = selectedItems.map(i => `• ${i.linea} ${i.nombre} (${i.codigo})`).join('\n');
  const message = `Hola F de Francisca! Me interesan estos colores del muestrario:\n\n${listText}`;
  const phone = state.data.whatsapp || '56900000000';
  whatsappBtn.href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

copyListBtn.addEventListener('click', async () => {
  const selectedItems = state.data.colores.filter(c => state.selectedCodes.has(c.codigo));
  const listText = selectedItems.map(i => `• ${i.linea} ${i.nombre} (${i.codigo})`).join('\n');
  const text = `Elegí estos Colores:\n\n${listText}`;
  try {
    await navigator.clipboard.writeText(text);
    showToast('Lista de colores copiada al portapapeles');
  } catch {
    showToast('No se pudo copiar automáticamente');
  }
});

clearSelectionTop.addEventListener('click', () => {
  state.selectedCodes.clear();
  renderCards();
  updateSelectionBar();
});

searchInput.addEventListener('input', e => {
  state.searchQuery = e.target.value;
  renderCards();
});

async function init() {
  try {
    const res = await fetch('colores.json');
    state.data = await res.json();
    footerNote.textContent = state.data.nota_pie;
    renderFilters();
    renderCards();
  } catch (err) {
    resultsCount.textContent = 'Error al cargar el catálogo de colores.';
    console.error(err);
  }
}

init();
