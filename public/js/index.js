/* ============================================================
   index.js — Homepage scripts (CSP-safe external script)
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  const searchBtn = document.getElementById('heroSearchBtn');
  const locInput = document.getElementById('searchLocality');
  if (searchBtn) searchBtn.addEventListener('click', handleHeroSearch);
  if (locInput) {
    locInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleHeroSearch();
      }
    });
  }

  loadFeaturedProperties();
  loadSiteStats();
  loadTestimonials();
});

function handleHeroSearch() {
  const cat = document.getElementById('searchCategory').value;
  const type = document.getElementById('searchType').value;
  const loc = document.getElementById('searchLocality').value;
  let url = 'properties.html?';
  if (cat) url += `category=${encodeURIComponent(cat)}&`;
  if (type) url += `type=${encodeURIComponent(type)}&`;
  if (loc) url += `locality=${encodeURIComponent(loc)}&`;
  window.location.href = url;
}

async function loadSiteStats() {
  try {
    const res = await fetch('/api/settings');
    const data = await res.json();
    if (data.success && data.data) {
      const s = data.data;
      animateCounter(document.getElementById('statPropertiesListed'), s.propertiesListed);
      animateCounter(document.getElementById('statYearsExperience'), s.yearsExperience);
      animateCounter(document.getElementById('statHappyClients'), s.happyClients);
      animateCounter(document.getElementById('statPrimeLocalities'), s.primeLocalities);
    }
  } catch (e) {
    animateCounter(document.getElementById('statPropertiesListed'), 500);
    animateCounter(document.getElementById('statYearsExperience'), 15);
    animateCounter(document.getElementById('statHappyClients'), 1000);
    animateCounter(document.getElementById('statPrimeLocalities'), 5);
  }
}

function animateCounter(el, target) {
  if (!el || target === undefined || target === null) return;
  const num = Number(target);
  if (!Number.isFinite(num) || num <= 0) {
    el.textContent = '0';
    return;
  }
  const duration = 1800;
  const step = num / (duration / 16);
  let current = 0;
  const timer = setInterval(() => {
    current += step;
    if (current >= num) {
      current = num;
      clearInterval(timer);
    }
    el.textContent = String(Math.floor(current));
  }, 16);
}

async function loadTestimonials() {
  const grid = document.getElementById('testimonialsGrid');
  if (!grid) return;
  try {
    const res = await fetch('/api/feedback?status=approved');
    const data = await res.json();
    if (data.success && Array.isArray(data.data) && data.data.length > 0) {
      grid.innerHTML = data.data.map((t, i) => {
        const safeRating = Math.min(5, Math.max(1, Number(t.rating) || 5));
        const initials = String(t.clientName || 'C').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
        return `
        <div class="testimonial-card fade-up${i > 0 ? ` fade-up-delay-${Math.min(i, 3)}` : ''}">
          <div class="testimonial-stars">${'★'.repeat(safeRating)}${'☆'.repeat(5 - safeRating)}</div>
          <p class="testimonial-text">"${escapeHtml(t.message)}"</p>
          <div class="testimonial-author">
            <div class="testimonial-avatar">${escapeHtml(initials)}</div>
            <div>
              <p class="testimonial-name">${escapeHtml(t.clientName)}</p>
              <p class="testimonial-location">${escapeHtml(t.location)}</p>
            </div>
          </div>
        </div>`;
      }).join('');
    } else {
      grid.innerHTML = renderFallbackTestimonials();
    }
  } catch (e) {
    grid.innerHTML = renderFallbackTestimonials();
  }
  if (typeof observeNewFadeElements === 'function') observeNewFadeElements();
}

function renderFallbackTestimonials() {
  const fallback = [
    { clientName: 'Ramesh Shah', location: 'Andheri West, Mumbai', initials: 'RS', rating: 5, message: 'Mahendra bhai found us a beautiful 3 BHK in Andheri within just two weeks. The entire process was smooth, transparent, and stress-free. Highly recommend Swastik Associates!' },
    { clientName: 'Priya Mehta', location: 'Vile Parle East, Mumbai', initials: 'PM', rating: 5, message: 'We were looking for an office space in Vile Parle for months. Swastik Associates got us the perfect setup in our budget. Mahendra ji personally handled all the paperwork!' },
    { clientName: 'Arjun Kapoor', location: 'Bandra West, Mumbai', initials: 'AK', rating: 5, message: "Sold my flat in Bandra at 8% above asking price thanks to Swastik Associates' market expertise. Zero hidden charges, full transparency. Simply the best!" },
  ];
  return fallback.map((t, i) => `
    <div class="testimonial-card fade-up${i > 0 ? ` fade-up-delay-${i}` : ''}">
      <div class="testimonial-stars">${'★'.repeat(t.rating)}</div>
      <p class="testimonial-text">"${escapeHtml(t.message)}"</p>
      <div class="testimonial-author">
        <div class="testimonial-avatar">${escapeHtml(t.initials)}</div>
        <div><p class="testimonial-name">${escapeHtml(t.clientName)}</p><p class="testimonial-location">${escapeHtml(t.location)}</p></div>
      </div>
    </div>`).join('');
}

async function loadFeaturedProperties() {
  const grid = document.getElementById('featuredGrid');
  if (!grid) return;
  try {
    const res = await fetch('/api/properties?featured=true');
    const data = await res.json();
    if (data.success && Array.isArray(data.data) && data.data.length > 0) {
      grid.innerHTML = data.data.slice(0, 6).map(p => renderPropertyCard(p)).join('');
    } else {
      grid.innerHTML = renderFallbackCards();
    }
  } catch (e) {
    grid.innerHTML = renderFallbackCards();
  }
}

function renderFallbackCards() {
  const fallback = [
    { _id: '1', title: '3 BHK Apartment — Andheri West', priceLabel: '₹95 Lakh', locality: 'Andheri', type: 'Residential', category: 'Buy', bhk: '3 BHK', area: 1250, status: 'Available', images: ['https://images.unsplash.com/photo-1582407947304-fd86f028f716?w=800&auto=format&fit=crop'] },
    { _id: '2', title: 'Premium 2 BHK — Juhu Beach Area', priceLabel: '₹65,000/month', locality: 'Juhu', type: 'Residential', category: 'Rent', bhk: '2 BHK', area: 900, status: 'Available', images: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&auto=format&fit=crop'] },
    { _id: '3', title: 'Prime Office Space — Vile Parle', priceLabel: '₹45,000/month', locality: 'Vile Parle', type: 'Commercial', category: 'Rent', bhk: 'Office Space', area: 800, status: 'Available', images: ['https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&auto=format&fit=crop'] },
  ];
  return fallback.map(p => renderPropertyCard(p)).join('');
}
