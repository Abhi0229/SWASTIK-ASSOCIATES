/* ============================================================
   properties.js — Shared helpers & listings page controller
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

// Run listings page controller only when on properties.html
if (document.getElementById('propertiesGrid')) {
  let allProperties = [];
  let currentSort = 'newest';
  let freeTextLocality = '';

  const fType = document.getElementById('fType');
  const fCategory = document.getElementById('fCategory');
  const fLocality = document.getElementById('fLocality');
  const fPrice = document.getElementById('fPrice');
  const applyBtn = document.getElementById('applyFiltersBtn');
  const clearBtn = document.getElementById('clearFiltersBtn');
  const sortNewest = document.getElementById('sortNewest');
  const sortPriceAsc = document.getElementById('sortPriceAsc');
  const sortPriceDesc = document.getElementById('sortPriceDesc');

  const readURLParams = () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('category') && fCategory) fCategory.value = params.get('category');
    if (params.get('type') && fType) fType.value = params.get('type');
    const rawLoc = params.get('locality');
    if (rawLoc && fLocality) {
      const normalized = normalizeLocality(rawLoc);
      const hasOption = Array.from(fLocality.options).some(o => o.value === normalized);
      if (hasOption) {
        fLocality.value = normalized;
        freeTextLocality = '';
      } else {
        freeTextLocality = rawLoc.trim().toLowerCase();
      }
    }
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

  const renderGrid = (properties) => {
    const grid = document.getElementById('propertiesGrid');
    if (!grid) return;
    if (!properties.length) {
      const hasAny = allProperties.length > 0;
      grid.innerHTML = hasAny
        ? `<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">🏠</div><h3>No matching properties found</h3><p>Try adjusting your filters to see more listings.</p><button class="btn btn-gold" id="emptyClearBtn" style="margin-top:1rem">Clear Filters</button></div>`
        : `<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">🏠</div><h3>No properties listed yet</h3><p>Check back soon or contact Swastik Associates directly for current availability.</p><a href="contact.html" class="btn btn-gold" style="margin-top:1rem">Contact Us</a></div>`;
      const emptyBtn = document.getElementById('emptyClearBtn');
      if (emptyBtn) emptyBtn.addEventListener('click', clearFilters);
      return;
    }
    grid.innerHTML = properties.map(p => renderPropertyCard(p)).join('');
  };

  const applyFilters = () => {
    const type = fType ? fType.value : '';
    const category = fCategory ? fCategory.value : '';
    const locality = fLocality ? fLocality.value : '';
    const maxPrice = fPrice ? parseInt(fPrice.value, 10) : 50000000;

    let filtered = allProperties.filter(p => {
      if (type && p.type !== type) return false;
      if (category && p.category !== category) return false;
      if (locality) {
        if (p.locality !== locality) return false;
      } else if (freeTextLocality) {
        const hay = `${p.locality || ''} ${p.title || ''}`.toLowerCase();
        if (!hay.includes(freeTextLocality)) return false;
      }
      if (p.price > maxPrice) return false;
      return true;
    });

    if (currentSort === 'price-asc') filtered.sort((a, b) => a.price - b.price);
    if (currentSort === 'price-desc') filtered.sort((a, b) => b.price - a.price);

    renderGrid(filtered);
    const countEl = document.getElementById('resultCount');
    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} propert${filtered.length === 1 ? 'y' : 'ies'}`;
    }
  };

  const clearFilters = () => {
    if (fType) fType.value = '';
    if (fCategory) fCategory.value = '';
    if (fLocality) fLocality.value = '';
    if (fPrice) fPrice.value = 50000000;
    const label = document.getElementById('priceLabel');
    if (label) label.textContent = 'Any Price';
    freeTextLocality = '';
    applyFilters();
  };

  const setSort = (sort) => {
    currentSort = sort;
    if (sortNewest) sortNewest.classList.toggle('active', sort === 'newest');
    if (sortPriceAsc) sortPriceAsc.classList.toggle('active', sort === 'price-asc');
    if (sortPriceDesc) sortPriceDesc.classList.toggle('active', sort === 'price-desc');
    applyFilters();
  };

  document.addEventListener('DOMContentLoaded', async () => {
    readURLParams();

    if (fPrice) fPrice.addEventListener('input', (e) => updatePriceLabel(e.target.value));
    if (applyBtn) applyBtn.addEventListener('click', applyFilters);
    if (clearBtn) clearBtn.addEventListener('click', clearFilters);
    if (sortNewest) sortNewest.addEventListener('click', () => setSort('newest'));
    if (sortPriceAsc) sortPriceAsc.addEventListener('click', () => setSort('price-asc'));
    if (sortPriceDesc) sortPriceDesc.addEventListener('click', () => setSort('price-desc'));

    try {
      const res = await fetch('/api/properties');
      const data = await res.json();
      allProperties = (data.success && Array.isArray(data.data)) ? data.data : [];
    } catch (e) {
      allProperties = [];
    }
    applyFilters();
  });
}
