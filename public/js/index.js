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
    const s = await fetchPublicSiteSettings();
    if (!s) return;
    animateCounter(document.getElementById('statPropertiesListed'), s.propertiesListed);
    animateCounter(document.getElementById('statYearsExperience'), s.yearsExperience);
    animateCounter(document.getElementById('statHappyClients'), s.happyClients);
    animateCounter(document.getElementById('statPrimeLocalities'), s.primeLocalities);
  } catch (e) {
    /* keep 0 if settings unavailable */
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
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;padding:2.5rem 1.5rem">
          <div class="empty-state-icon">💬</div>
          <h3>No client reviews published yet</h3>
          <p>Be the first to share your experience with Swastik Associates.</p>
          <a href="feedback.html" class="btn btn-gold btn-sm" style="margin-top:1rem">Leave a Review</a>
        </div>`;
    }
  } catch (e) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1;padding:2.5rem 1.5rem">
        <div class="empty-state-icon">💬</div>
        <h3>Reviews temporarily unavailable</h3>
        <p>Please check back shortly or share your feedback.</p>
      </div>`;
  }
  if (typeof observeNewFadeElements === 'function') observeNewFadeElements();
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
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;padding:3rem 1.5rem">
          <div class="empty-state-icon">🏠</div>
          <h3>No properties listed yet</h3>
          <p>New residential and commercial listings are added regularly. Reach out directly for current availability.</p>
          <a href="contact.html" class="btn btn-gold btn-sm" style="margin-top:1rem">Contact Us</a>
        </div>`;
    }
  } catch (e) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1;padding:3rem 1.5rem">
        <div class="empty-state-icon">🏠</div>
        <h3>No properties listed yet</h3>
        <p>Unable to load listings right now. Please try again shortly.</p>
      </div>`;
  }
}
