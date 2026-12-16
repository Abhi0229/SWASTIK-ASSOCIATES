/* ============================================================
   main.js — Global utilities for Swastik Associates
   - HTML escaping & URL sanitization (XSS protection)
   - Navbar scroll behaviour & hamburger menu
   - Scroll-triggered fade animations
   - Delegated image error fallback & card navigation (CSP safe)
   - Toast notifications & shared renderPropertyCard()
   ============================================================ */

const FALLBACK_PROPERTY_IMG = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&auto=format&fit=crop';

const DEFAULT_AVATAR_SVG = "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><rect width='200' height='200' fill='#1B2A4A'/><text x='50%' y='54%' dominant-baseline='middle' text-anchor='middle' fill='#C9A84C' font-family='Georgia,serif' font-size='72' font-weight='bold'>MY</text></svg>`
);

// ── Escape HTML to prevent XSS in text and attributes ──
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ── Allow only safe https:// or relative / image URLs (optionally blob:/data: for local previews) ──
function sanitizeImageUrl(url, allowLocalPreview = false) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed;
  }
  if (allowLocalPreview && (trimmed.startsWith('blob:') || trimmed.startsWith('data:image/'))) {
    return trimmed;
  }
  return '';
}

// ── Shared Image URL Helper (handles Cloudinary transforms, Unsplash, and local paths) ──
function getPropertyImageUrl(rawUrl, params = 'auto=format&fit=crop&w=800&q=80', allowLocalPreview = false, cloudTransform = 'f_auto,q_auto,w_800') {
  const safe = sanitizeImageUrl(rawUrl, allowLocalPreview);
  if (!safe) return FALLBACK_PROPERTY_IMG;
  if (safe.startsWith('/') || safe.startsWith('blob:') || safe.startsWith('data:')) {
    return safe;
  }
  if (safe.includes('res.cloudinary.com') && safe.includes('/upload/')) {
    const [prefix, rest] = safe.split('/upload/');
    if (rest && !rest.startsWith('f_auto')) {
      return `${prefix}/upload/${cloudTransform}/${rest}`;
    }
    return safe;
  }
  if (safe.includes('images.unsplash.com')) {
    return safe + (safe.includes('?') ? '&' : '?') + params;
  }
  return safe;
}

// ── CSP-safe image error fallback handler (capture phase) ──
document.addEventListener('error', (e) => {
  const target = e.target;
  if (!target || target.tagName !== 'IMG') return;
  if (target.dataset.fallbackApplied === '1') return;
  target.dataset.fallbackApplied = '1';

  const mode = target.dataset.fallback;
  if (mode === 'avatar') {
    target.src = DEFAULT_AVATAR_SVG;
  } else if (mode === 'hide-parent') {
    if (target.parentElement) target.parentElement.style.display = 'none';
  } else {
    target.src = FALLBACK_PROPERTY_IMG;
  }
}, true);

// ── CSP-safe delegated click handler for property cards ──
document.addEventListener('click', (e) => {
  const card = e.target.closest('.property-card[data-prop-href]');
  if (card && !e.target.closest('a')) {
    window.location.href = card.dataset.propHref;
  }
});

// ── Navbar Scroll Effect ──
const navbar = document.getElementById('navbar');
if (navbar) {
  const isAlwaysScrolled = navbar.classList.contains('scrolled') || Boolean(navbar.dataset.forceScrolled);
  const updateNavbarScroll = () => {
    if (isAlwaysScrolled || window.scrollY > 60) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  };
  updateNavbarScroll();
  window.addEventListener('scroll', updateNavbarScroll, { passive: true });
}

// ── Hamburger Menu ──
const hamburger = document.getElementById('hamburger');
const navLinks  = document.getElementById('navLinks');
if (hamburger && navLinks) {
  hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('open');
    navLinks.classList.toggle('open');
  });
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

// ── Dynamic Copyright Year & MahaRERA Footer Info ──
let _cachedSiteSettingsPromise = null;
function fetchPublicSiteSettings() {
  if (!_cachedSiteSettingsPromise) {
    _cachedSiteSettingsPromise = fetch('/api/settings')
      .then(r => r.json())
      .then(d => (d && d.success ? d.data : null))
      .catch(() => null);
  }
  return _cachedSiteSettingsPromise;
}

document.addEventListener('DOMContentLoaded', async () => {
  const yr = String(new Date().getFullYear());
  document.querySelectorAll('.js-year').forEach(el => { el.textContent = yr; });

  const canonicalEl = document.querySelector('link[rel="canonical"]');
  if (canonicalEl && !canonicalEl.getAttribute('href')) {
    canonicalEl.setAttribute('href', window.location.origin + window.location.pathname);
  }

  const footerReraEls = document.querySelectorAll('.js-rera-footer');
  const aboutReraEl = document.getElementById('aboutReraBadge');
  if (footerReraEls.length || aboutReraEl) {
    const settings = await fetchPublicSiteSettings();
    const reraNum = settings && settings.reraAgentNumber ? String(settings.reraAgentNumber).trim() : '';
    if (reraNum) {
      const reraHtml = `MahaRERA Agent Reg. No.: <strong>${escapeHtml(reraNum)}</strong> · <a href="https://maharera.mahaonline.gov.in" target="_blank" rel="noopener noreferrer">maharera.mahaonline.gov.in</a>`;
      footerReraEls.forEach(el => {
        el.innerHTML = reraHtml;
        el.style.display = 'block';
      });
      if (aboutReraEl) {
        aboutReraEl.innerHTML = `🏛️ ${reraHtml}`;
        aboutReraEl.style.display = 'inline-flex';
      }
    }
  }
});

function observeNewFadeElements() {
  document.querySelectorAll('.fade-up:not(.visible)').forEach(el => fadeObserver.observe(el));
}

// ── Toast Notification ──
function showToast(message, type = 'success', duration = 4500) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const text = String(message || '');
  const startsWithStatusEmoji = /^(✅|❌|⚠️|🗑️|⭐|📩|🎉)/.test(text.trim());
  const defaultIcon = type === 'success' ? '✅' : type === 'error' ? '❌' : '⚠️';

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = startsWithStatusEmoji
    ? `<span class="toast-msg">${escapeHtml(text)}</span>`
    : `<span class="toast-icon">${defaultIcon}</span><span class="toast-msg">${escapeHtml(text)}</span>`;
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
  const rawImg = (p.images && p.images.length) ? p.images[0] : '';
  const img = getPropertyImageUrl(rawImg, 'auto=format&fit=crop&w=800&q=80');
  const id = encodeURIComponent(p._id || '');
  const detailHref = `property-detail.html?id=${id}`;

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
    <div class="property-card" data-prop-href="${escapeHtml(detailHref)}">
      <div class="card-image">
        <img src="${escapeHtml(img)}" alt="${escapeHtml(p.title)}" width="800" height="520" loading="lazy" data-fallback="property" />
        <div class="card-badges">
          ${statusBadge}
          ${typeBadge}
          ${catBadge}
        </div>
      </div>
      <div class="card-body">
        <h3 class="card-title">${escapeHtml(p.title)}</h3>
        <p class="card-locality">📍 ${escapeHtml(p.locality)}, Mumbai</p>
        <div class="card-price">${escapeHtml(p.priceLabel)}</div>
        <div class="card-specs">
          <div class="card-spec"><span class="card-spec-icon">🛏</span><span>${escapeHtml(p.bhk)}</span></div>
          <div class="card-spec"><span class="card-spec-icon">📐</span><span>${escapeHtml(p.area)} sq.ft</span></div>
          ${p.parking ? '<div class="card-spec"><span class="card-spec-icon">🚗</span><span>Parking</span></div>' : ''}
        </div>
        ${p.reraProjectNumber ? `<div class="card-rera">MahaRERA Project: ${escapeHtml(p.reraProjectNumber)}</div>` : ''}
      </div>
      <div class="card-footer">
        <a href="${escapeHtml(detailHref)}" class="btn btn-gold btn-sm btn-full">View Details →</a>
      </div>
    </div>
  `;
}
