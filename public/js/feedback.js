/* ============================================================
   feedback.js — Client Reviews Page controller (CSP-safe)
   ============================================================ */

(function () {
  const formLoadedAt = Date.now();

  document.addEventListener('DOMContentLoaded', () => {
    loadApprovedReviews();
    const form = document.getElementById('reviewForm');
    const resetBtn = document.getElementById('resetReviewBtn');
    if (form) form.addEventListener('submit', submitReview);
    if (resetBtn) resetBtn.addEventListener('click', resetReviewForm);
  });

  async function loadApprovedReviews() {
    const list  = document.getElementById('reviewsList');
    const badge = document.getElementById('reviewCountBadge');
    if (!list || !badge) return;

    try {
      const res  = await fetch('/api/feedback?status=approved');
      const data = await res.json();
      const reviews = data.data || [];

      badge.textContent = `${reviews.length} review${reviews.length !== 1 ? 's' : ''}`;

      if (reviews.length === 0) {
        list.innerHTML = `
          <div class="reviews-empty">
            <div style="font-size:2.5rem;margin-bottom:0.75rem">💬</div>
            <p>No reviews yet — be the first to share your experience!</p>
          </div>`;
        return;
      }

      list.innerHTML = reviews.map(r => {
        const initials = String(r.clientName || 'C').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
        const safeRating = Math.min(5, Math.max(1, Number(r.rating) || 5));
        const stars    = '★'.repeat(safeRating) + '☆'.repeat(5 - safeRating);
        const date     = new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
        return `
          <div class="review-item fade-up">
            <div class="review-item-header">
              <div class="review-avatar">${escapeHtml(initials)}</div>
              <div class="review-meta">
                <div class="review-name">${escapeHtml(r.clientName)}</div>
                <div class="review-loc">📍 ${escapeHtml(r.location)}</div>
                <div class="review-stars">${stars}</div>
              </div>
              <div class="review-date">${escapeHtml(date)}</div>
            </div>
            <div class="review-text">${escapeHtml(r.message)}</div>
          </div>`;
      }).join('');
      if (typeof observeNewFadeElements === 'function') observeNewFadeElements();
    } catch (err) {
      badge.textContent = '—';
      list.innerHTML = `<div class="reviews-empty"><p>Could not load reviews. Please try refreshing.</p></div>`;
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    const btn = document.getElementById('reviewSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Submitting…';

    const ratingEl = document.querySelector('input[name="rating"]:checked');
    if (!ratingEl) {
      showToast('⭐ Please select a star rating!', 'warning');
      btn.disabled = false;
      btn.textContent = 'Submit My Review ⭐';
      return;
    }

    const consentEl = document.getElementById('rConsent');
    if (consentEl && !consentEl.checked) {
      showToast('⚠️ Please agree to the Privacy Policy before submitting.', 'error');
      btn.disabled = false;
      btn.textContent = 'Submit My Review ⭐';
      return;
    }

    const body = {
      clientName: document.getElementById('rName').value.trim(),
      location:   document.getElementById('rLocation').value.trim(),
      message:    document.getElementById('rMessage').value.trim(),
      rating:     Number(ratingEl.value),
      consent:    { given: true, noticeVersion: 'v1' },
      website:    document.getElementById('rWebsite').value,
      _formLoadedAt: formLoadedAt
    };

    try {
      const res  = await fetch('/api/feedback', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        document.getElementById('reviewForm').style.display    = 'none';
        document.getElementById('reviewSuccess').style.display = 'block';
      } else {
        showToast('❌ ' + (data.message || 'Could not submit review.'), 'error');
      }
    } catch {
      showToast('❌ Could not submit. Please try again.', 'error');
    }
    btn.disabled = false;
    btn.textContent = 'Submit My Review ⭐';
  }

  function resetReviewForm() {
    document.getElementById('reviewForm').reset();
    document.getElementById('reviewForm').style.display    = '';
    document.getElementById('reviewSuccess').style.display = 'none';
  }
})();
