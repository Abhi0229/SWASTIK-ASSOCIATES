/* ============================================================
   main.js — Global utilities for Swastik Associates
   - Navbar scroll behaviour
   - Hamburger menu toggle
   - Scroll-triggered fade animations
   - Toast notifications
   - Shared renderPropertyCard()
   ============================================================ */

// ── Navbar Scroll Effect ──
const navbar = document.getElementById('navbar');
if (navbar) {
  // Inner pages use scrolled class by default
  window.addEventListener('scroll', () => {
    if (window.scrollY > 60) {
      navbar.classList.add('scrolled');
    } else if (!navbar.classList.contains('scrolled') || navbar.dataset.forceScrolled) {
      navbar.classList.remove('scrolled');
    }
  }, { passive: true });
}

// ── Hamburger Menu ──
const hamburger = document.getElementById('hamburger');
const navLinks  = document.getElementById('navLinks');
if (hamburger && navLinks) {
  hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('open');
    navLinks.classList.toggle('open');
  });
  // Close on link click (mobile)
  navLinks.querySelectorAll('.nav-link, .nav-cta').forEach(link => {
    link.addEventListener('click', () => {
      hamburger.classList.remove('open');
      navLinks.classList.remove('open');
    });
  });
}

// ── Fade-Up Intersection Observer ──
const fadeObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      fadeObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('.fade-up').forEach(el => fadeObserver.observe(el));

// ── Toast Notification ──
function showToast(message, type = 'success', duration = 4500) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : '⚠️';
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-msg">${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(60px)';
    setTimeout(() => toast.remove(), 400);
  }, duration);
}

// ── Shared Property Card Renderer ──
function renderPropertyCard(p) {
  // Only append Unsplash CDN params for Unsplash URLs; local /uploads/ files are served as-is
  const rawImg = (p.images && p.images.length) ? p.images[0] : '';
  const img = rawImg
    ? (rawImg.startsWith('/uploads')
        ? rawImg
        : rawImg + (rawImg.includes('?') ? '&' : '?') + 'auto=format&fit=crop&w=800&q=80')
    : 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&auto=format&fit=crop';


  const statusBadge = {
    Available: '<span class="badge badge-available">Available</span>',
    Sold:      '<span class="badge badge-sold">Sold</span>',
    Rented:    '<span class="badge badge-rented">Rented</span>',
  }[p.status] || '';

  const typeBadge = p.type === 'Commercial'
    ? '<span class="badge badge-commercial">Commercial</span>'
    : '<span class="badge badge-residential">Residential</span>';

  const catBadge = p.category === 'Rent'
    ? '<span class="badge badge-rent">Rent</span>'
    : '<span class="badge badge-buy">Buy</span>';

  return `
    <div class="property-card" onclick="window.location.href='property-detail.html?id=${p._id}'">
      <div class="card-image">
        <img src="${img}" alt="${p.title}" loading="lazy"
          onerror="this.src='https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&auto=format&fit=crop'" />
        <div class="card-badges">
          ${statusBadge}
          ${typeBadge}
          ${catBadge}
        </div>
      </div>
      <div class="card-body">
        <h3 class="card-title">${p.title}</h3>
        <p class="card-locality">📍 ${p.locality}, Mumbai</p>
        <div class="card-price">${p.priceLabel}</div>
        <div class="card-specs">
          <div class="card-spec"><span class="card-spec-icon">🛏</span><span>${p.bhk}</span></div>
          <div class="card-spec"><span class="card-spec-icon">📐</span><span>${p.area} sq.ft</span></div>
          ${p.parking ? '<div class="card-spec"><span class="card-spec-icon">🚗</span><span>Parking</span></div>' : ''}
        </div>
      </div>
      <div class="card-footer">
        <a href="property-detail.html?id=${p._id}" class="btn btn-gold btn-sm btn-full">View Details →</a>
      </div>
    </div>
  `;
}

// ── Re-observe new fade-up elements added dynamically ──
function observeNewFadeElements() {
  document.querySelectorAll('.fade-up:not(.visible)').forEach(el => fadeObserver.observe(el));
}
