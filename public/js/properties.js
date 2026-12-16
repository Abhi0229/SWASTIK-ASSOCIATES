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
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">🏠</div><h3>No properties found</h3><p>Try adjusting your filters to see more listings.</p><button class="btn btn-gold" id="emptyClearBtn" style="margin-top:1rem">Clear Filters</button></div>`;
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

  const getFallbackData = () => [
    { _id: '1', title: '3 BHK Apartment, Andheri West', priceLabel: '₹95 Lakh', price: 9500000, locality: 'Andheri', type: 'Residential', category: 'Buy', bhk: '3 BHK', area: 1250, status: 'Available', images: ['https://images.unsplash.com/photo-1582407947304-fd86f028f716?w=800&auto=format&fit=crop'], featured: true },
    { _id: '2', title: 'Premium 2 BHK, Juhu Beach', priceLabel: '₹65,000/month', price: 65000, locality: 'Juhu', type: 'Residential', category: 'Rent', bhk: '2 BHK', area: 900, status: 'Available', images: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&auto=format&fit=crop'], featured: true },
    { _id: '3', title: 'Office Space, Vile Parle East', priceLabel: '₹45,000/month', price: 45000, locality: 'Vile Parle', type: 'Commercial', category: 'Rent', bhk: 'Office Space', area: 800, status: 'Available', images: ['https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&auto=format&fit=crop'], featured: true },
    { _id: '4', title: '1 BHK, Santacruz West', priceLabel: '₹28,000/month', price: 28000, locality: 'Santacruz', type: 'Residential', category: 'Rent', bhk: '1 BHK', area: 550, status: 'Available', images: ['https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&auto=format&fit=crop'], featured: false },
    { _id: '5', title: '4 BHK Penthouse, Bandra West', priceLabel: '₹4.5 Crore', price: 45000000, locality: 'Bandra', type: 'Residential', category: 'Buy', bhk: '4 BHK', area: 2800, status: 'Available', images: ['https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&auto=format&fit=crop'], featured: true },
    { _id: '6', title: 'Commercial Showroom, Andheri Link Road', priceLabel: '₹1.8 Crore', price: 18000000, locality: 'Andheri', type: 'Commercial', category: 'Buy', bhk: 'Showroom', area: 1100, status: 'Available', images: ['https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=800&auto=format&fit=crop'], featured: true },
  ];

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
      allProperties = data.success ? data.data : getFallbackData();
    } catch (e) {
      allProperties = getFallbackData();
    }
    applyFilters();
  });
}
