/* ============================================================
   properties.js — Shared helpers & server-paginated listings controller
   ============================================================ */

const SWASTIK_LOCALITIES = ['Andheri', 'Juhu', 'Vile Parle', 'Santacruz', 'Bandra'];

function normalizeLocality(input) {
  if (!input) return '';
  const cleaned = String(input).trim().toLowerCase();
  if (!cleaned) return '';
  const match = SWASTIK_LOCALITIES.find(loc => {
    const lower = loc.toLowerCase();
    return cleaned === lower || cleaned.includes(lower) || lower.includes(cleaned);
  });
  return match || input.trim();
}

function formatPrice(price) {
  if (!price) return 'Price on Request';
  if (price >= 10000000) return '₹' + (price / 10000000).toFixed(2) + ' Cr';
  if (price >= 100000)   return '₹' + (price / 100000).toFixed(0) + ' Lakh';
  return '₹' + Number(price).toLocaleString('en-IN') + '/mo';
}

if (document.getElementById('propertiesGrid')) {
  let currentSort = 'newest';
  let currentPage = 1;
  let searchTimer = null;

  const fSearch = document.getElementById('fSearch');
  const fType = document.getElementById('fType');
  const fCategory = document.getElementById('fCategory');
  const fLocality = document.getElementById('fLocality');
  const fPrice = document.getElementById('fPrice');
  const applyBtn = document.getElementById('applyFiltersBtn');
  const clearBtn = document.getElementById('clearFiltersBtn');
  const sortNewest = document.getElementById('sortNewest');
  const sortPriceAsc = document.getElementById('sortPriceAsc');
  const sortPriceDesc = document.getElementById('sortPriceDesc');
  const paginationEl = document.getElementById('propertiesPagination');

  const readURLParams = () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('category') && fCategory) fCategory.value = params.get('category');
    if (params.get('type') && fType) fType.value = params.get('type');
    if (params.get('search') && fSearch) fSearch.value = params.get('search');

    const rawLoc = params.get('locality');
    if (rawLoc && fLocality) {
      const normalized = normalizeLocality(rawLoc);
      const hasOption = Array.from(fLocality.options).some(o => o.value === normalized);
      if (hasOption) {
        fLocality.value = normalized;
      } else if (fSearch && !fSearch.value) {
        fSearch.value = rawLoc.trim();
      }
    }

    const p = parseInt(params.get('page'), 10);
    if (Number.isFinite(p) && p > 0) currentPage = p;
  };

  const updatePriceLabel = (value) => {
    const label = document.getElementById('priceLabel');
    if (!label) return;
    const v = parseInt(value, 10);
    if (v >= 50000000) { label.textContent = 'Any Price'; return; }
    if (v >= 10000000) label.textContent = '₹' + (v / 10000000).toFixed(1) + ' Cr';
    else if (v >= 100000) label.textContent = '₹' + (v / 100000).toFixed(0) + ' Lakh';
    else label.textContent = '₹' + v.toLocaleString('en-IN');
  };

  const renderGrid = (properties, hasActiveFilters) => {
    const grid = document.getElementById('propertiesGrid');
    if (!grid) return;
    if (!properties.length) {
      grid.innerHTML = hasActiveFilters
        ? `<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">🏠</div><h3>No matching properties found</h3><p>Try adjusting your search or filters to see more listings.</p><button type="button" class="btn btn-gold" id="emptyClearBtn" style="margin-top:1rem">Clear Filters</button></div>`
        : `<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">🏠</div><h3>No properties listed yet</h3><p>Check back soon or contact Swastik Associates directly for current availability.</p><a href="contact.html" class="btn btn-gold" style="margin-top:1rem">Contact Us</a></div>`;
      const emptyBtn = document.getElementById('emptyClearBtn');
      if (emptyBtn) emptyBtn.addEventListener('click', clearFilters);
      return;
    }
    grid.innerHTML = properties.map(p => renderPropertyCard(p)).join('');
  };

  const renderPagination = (page, totalPages) => {
    if (!paginationEl) return;
    if (totalPages <= 1) {
      paginationEl.innerHTML = '';
      return;
    }
    paginationEl.innerHTML = `
      <button type="button" class="btn btn-sm btn-outline" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>← Prev</button>
      <span style="font-size:0.88rem;color:var(--gray);font-weight:600">Page ${page} of ${totalPages}</span>
      <button type="button" class="btn btn-sm btn-outline" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Next →</button>
    `;
  };

  const fetchAndRender = async (page = 1) => {
    currentPage = page;
    const search = fSearch ? fSearch.value.trim() : '';
    const type = fType ? fType.value : '';
    const category = fCategory ? fCategory.value : '';
    const locality = fLocality ? fLocality.value : '';
    const maxPrice = fPrice ? parseInt(fPrice.value, 10) : 50000000;

    const params = new URLSearchParams({
      page: String(page),
      limit: '12',
      sort: currentSort
    });
    if (search) params.set('search', search);
    if (type) params.set('type', type);
    if (category) params.set('category', category);
    if (locality) params.set('locality', locality);
    if (maxPrice < 50000000) params.set('maxPrice', String(maxPrice));

    const countEl = document.getElementById('resultCount');
    if (countEl) countEl.textContent = 'Loading properties…';

    try {
      const res = await fetch(`/api/properties?${params.toString()}`);
      const data = await res.json();
      const items = (data.success && Array.isArray(data.data)) ? data.data : [];
      const total = Number(data.total ?? items.length);
      const totalPages = Number(data.totalPages || 1);
      const hasActiveFilters = Boolean(search || type || category || locality || maxPrice < 50000000);

      renderGrid(items, hasActiveFilters);
      renderPagination(data.page || page, totalPages);

      if (countEl) {
        countEl.textContent = `Showing ${items.length} of ${total} propert${total === 1 ? 'y' : 'ies'}`;
      }
    } catch (e) {
      renderGrid([], false);
      renderPagination(1, 1);
      if (countEl) countEl.textContent = 'Unable to load properties';
    }
  };

  const clearFilters = () => {
    if (fSearch) fSearch.value = '';
    if (fType) fType.value = '';
    if (fCategory) fCategory.value = '';
    if (fLocality) fLocality.value = '';
    if (fPrice) fPrice.value = 50000000;
    const label = document.getElementById('priceLabel');
    if (label) label.textContent = 'Any Price';
    fetchAndRender(1);
  };

  const setSort = (sort) => {
    currentSort = sort;
    if (sortNewest) sortNewest.classList.toggle('active', sort === 'newest');
    if (sortPriceAsc) sortPriceAsc.classList.toggle('active', sort === 'price-asc');
    if (sortPriceDesc) sortPriceDesc.classList.toggle('active', sort === 'price-desc');
    fetchAndRender(1);
  };

  document.addEventListener('DOMContentLoaded', () => {
    readURLParams();

    if (fSearch) {
      fSearch.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => fetchAndRender(1), 300);
      });
    }
    if (fPrice) fPrice.addEventListener('input', (e) => updatePriceLabel(e.target.value));
    if (applyBtn) applyBtn.addEventListener('click', () => fetchAndRender(1));
    if (clearBtn) clearBtn.addEventListener('click', clearFilters);
    if (sortNewest) sortNewest.addEventListener('click', () => setSort('newest'));
    if (sortPriceAsc) sortPriceAsc.addEventListener('click', () => setSort('price-asc'));
    if (sortPriceDesc) sortPriceDesc.addEventListener('click', () => setSort('price-desc'));
    if (paginationEl) {
      paginationEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-page]');
        if (btn && !btn.disabled) {
          fetchAndRender(Number(btn.dataset.page));
          window.scrollTo({ top: 220, behavior: 'smooth' });
        }
      });
    }

    fetchAndRender(currentPage);
  });
}
