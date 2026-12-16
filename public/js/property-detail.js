/* ============================================================
   property-detail.js — Property Detail Page Controller (SEO + Maps + Share + Similar)
   ============================================================ */

(function () {
  let property = null;
  let currentImageIndex = 0;
  const formLoadedAt = Date.now();

  document.addEventListener('DOMContentLoaded', async () => {
    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) {
      window.location.href = 'properties.html';
      return;
    }
    await loadProperty(id);
  });

  function setMetaTag(selector, attr, value) {
    const el = document.querySelector(selector);
    if (el && value) el.setAttribute(attr, value);
  }

  function injectListingJsonLd(p, firstImageUrl) {
    const existing = document.getElementById('listingJsonLd');
    if (existing) existing.remove();

    const ld = {
      '@context': 'https://schema.org',
      '@type': 'RealEstateListing',
      name: p.title,
      description: p.description || `${p.title} in ${p.locality}, Mumbai`,
      url: window.location.href,
      image: firstImageUrl,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: Number(p.price) || 0,
        availability: p.status === 'Available' ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
      },
      address: {
        '@type': 'PostalAddress',
        addressLocality: `${p.locality}, Mumbai`,
        addressRegion: 'MH',
        addressCountry: 'IN'
      }
    };

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'listingJsonLd';
    script.textContent = JSON.stringify(ld);
    document.head.appendChild(script);
  }

  async function loadProperty(id) {
    try {
      const [propRes, settings] = await Promise.all([
        fetch(`/api/properties/${encodeURIComponent(id)}`),
        fetchPublicSiteSettings()
      ]);
      const data = await propRes.json();
      if (!propRes.ok || !data.success || !data.data) {
        renderNotFound();
        return;
      }
      property = data.data;
      renderDetail(settings);
      loadSimilarProperties(property);
    } catch (e) {
      renderNotFound();
    }
  }

  function renderNotFound() {
    document.getElementById('pageTitle').textContent = 'Property Not Found — Swastik Associates';
    document.getElementById('headerTitle').textContent = 'Property Unavailable';
    document.getElementById('breadcrumbTitle').textContent = 'Not Found';
    document.getElementById('detailGrid').innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-state-icon">🏠</div>
        <h3>Property not found</h3>
        <p>This listing may have been removed or is currently unavailable.</p>
        <a href="properties.html" class="btn btn-gold" style="margin-top:1rem">Browse All Properties</a>
      </div>`;
  }

  function renderDetail(siteSettings) {
    const p = property;
    const reraAgent = siteSettings && siteSettings.reraAgentNumber ? String(siteSettings.reraAgentNumber).trim() : '';
    const refId = String(p._id || '').slice(-8).toUpperCase();
    const images = (p.images && p.images.length) ? p.images : [FALLBACK_PROPERTY_IMG];
    const mainImgUrl = getPropertyImageUrl(images[0], 'auto=format&fit=crop&w=1200&q=85', false, 'f_auto,q_auto,w_1200');
    const summaryDesc = `${p.bhk} ${p.type} property for ${p.category} in ${p.locality}, Mumbai — ${p.priceLabel}.`;

    // Update page SEO, OG, Twitter, Canonical & JSON-LD
    document.getElementById('pageTitle').textContent = `${p.title} — Swastik Associates`;
    document.getElementById('headerTitle').textContent = p.title;
    document.getElementById('breadcrumbTitle').textContent = p.title.length > 40 ? p.title.substring(0, 40) + '…' : p.title;

    setMetaTag('meta[name="description"]', 'content', summaryDesc);
    setMetaTag('meta[property="og:title"]', 'content', `${p.title} — Swastik Associates`);
    setMetaTag('meta[property="og:description"]', 'content', summaryDesc);
    setMetaTag('meta[property="og:image"]', 'content', mainImgUrl);
    setMetaTag('meta[property="og:url"]', 'content', window.location.href);
    setMetaTag('meta[name="twitter:title"]', 'content', `${p.title} — Swastik Associates`);
    setMetaTag('meta[name="twitter:description"]', 'content', summaryDesc);
    setMetaTag('meta[name="twitter:image"]', 'content', mainImgUrl);
    setMetaTag('link[rel="canonical"]', 'href', window.location.href);
    injectListingJsonLd(p, mainImgUrl);

    const statusColors = { Available: 'badge-available', Sold: 'badge-sold', Rented: 'badge-rented' };
    const whatsappHref = `https://wa.me/917977629263?text=${encodeURIComponent(`Hi Mahendra ji, I'm interested in ${p.title} (Ref: ${refId})`)}`;
    const shareWaHref = `https://wa.me/?text=${encodeURIComponent(`${p.title} (${p.priceLabel}) — ${window.location.href}`)}`;
    const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(`${p.locality}, Mumbai`)}&output=embed`;

    document.getElementById('detailGrid').innerHTML = `
      <div>
        <div class="gallery-main" id="galleryMain">
          <img id="mainImg" src="${escapeHtml(mainImgUrl)}" alt="${escapeHtml(p.title)}" width="1200" height="750" data-fallback="property" />
          ${images.length > 1 ? `
          <button type="button" class="gallery-nav prev" id="galleryPrevBtn" aria-label="Previous image">&#8592;</button>
          <button type="button" class="gallery-nav next" id="galleryNextBtn" aria-label="Next image">&#8594;</button>` : ''}
        </div>
        ${images.length > 1 ? `
        <div class="gallery-thumbs" id="galleryThumbs">
          ${images.map((img, i) => `
            <div class="gallery-thumb ${i === 0 ? 'active' : ''}" data-thumb-index="${i}" id="thumb-${i}">
              <img src="${escapeHtml(getPropertyImageUrl(img, 'auto=format&fit=crop&w=200&h=150', false, 'f_auto,q_auto,w_200'))}" alt="${escapeHtml(p.title)} view ${i + 1}" width="200" height="150" loading="lazy" data-fallback="property" />
            </div>`).join('')}
        </div>` : ''}

        <div style="margin-top:2rem">
          <div style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;margin-bottom:0.75rem">
            <span class="badge ${statusColors[p.status] || 'badge-available'}">${escapeHtml(p.status)}</span>
            <span class="badge badge-${escapeHtml((p.type || '').toLowerCase())}">${escapeHtml(p.type)}</span>
            <span class="badge badge-${escapeHtml((p.category || '').toLowerCase())}">${escapeHtml(p.category)}</span>
            <span class="ref-id-pill" title="${escapeHtml(p._id)}">Ref ID: ${escapeHtml(refId)}</span>
          </div>
          <h2 style="font-size:1.5rem;color:var(--navy);margin-bottom:0.5rem">${escapeHtml(p.title)}</h2>
          <span class="detail-locality">📍 ${escapeHtml(p.locality)}, Mumbai</span>
          <div class="detail-price">${escapeHtml(p.priceLabel)}</div>

          <div class="share-actions">
            <button type="button" class="btn btn-outline btn-sm" id="sharePropertyBtn">🔗 Share Property</button>
            <button type="button" class="btn btn-outline btn-sm" id="copyLinkBtn">📋 Copy Link</button>
            <a href="${escapeHtml(shareWaHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="background:#25D366;color:white">💬 Share on WhatsApp</a>
          </div>

          ${(p.reraProjectNumber || reraAgent) ? `
          <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:0.85rem">
            ${p.reraProjectNumber ? `<span class="rera-badge">🏢 MahaRERA Project Reg. No.: <strong>${escapeHtml(p.reraProjectNumber)}</strong></span>` : ''}
            ${reraAgent ? `<span class="rera-badge">🏛️ MahaRERA Agent Reg. No.: <strong>${escapeHtml(reraAgent)}</strong> · <a href="https://maharera.mahaonline.gov.in" target="_blank" rel="noopener noreferrer">maharera.mahaonline.gov.in</a></span>` : ''}
          </div>` : ''}

          <div class="specs-grid" style="margin-top:1.5rem">
            <div class="spec-item"><span class="spec-label">Area</span><span class="spec-value">${escapeHtml(p.area)} sq.ft</span></div>
            <div class="spec-item"><span class="spec-label">Type</span><span class="spec-value">${escapeHtml(p.bhk)}</span></div>
            <div class="spec-item"><span class="spec-label">Furnishing</span><span class="spec-value">${escapeHtml(p.furnishing || 'N/A')}</span></div>
            <div class="spec-item"><span class="spec-label">Parking</span><span class="spec-value">${p.parking ? '✅ Yes' : '❌ No'}</span></div>
            <div class="spec-item"><span class="spec-label">Category</span><span class="spec-value">${escapeHtml(p.category)}</span></div>
            <div class="spec-item"><span class="spec-label">Status</span><span class="spec-value">${escapeHtml(p.status)}</span></div>
          </div>

          <div class="detail-section" style="margin-top:2rem">
            <h3>Description</h3>
            <p style="font-size:0.95rem;color:var(--charcoal);line-height:1.8">${escapeHtml(p.description || 'No description available.')}</p>
          </div>

          ${p.amenities && p.amenities.length ? `
          <div class="detail-section">
            <h3>Amenities</h3>
            <div class="amenities-list">
              ${p.amenities.map(a => `<span class="amenity-pill">✓ ${escapeHtml(a)}</span>`).join('')}
            </div>
          </div>` : ''}

          <div class="detail-section">
            <h3>Locality Map — ${escapeHtml(p.locality)}, Mumbai</h3>
            <div class="map-embed-wrap">
              <iframe title="Map of ${escapeHtml(p.locality)}, Mumbai" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="${escapeHtml(mapSrc)}"></iframe>
            </div>
          </div>
        </div>
      </div>

      <div class="detail-sidebar">
        <div class="enquiry-card">
          <h3>📩 Send Enquiry</h3>
          <p style="font-size:0.83rem;color:var(--gray);margin-bottom:1.25rem">Mahendra Yadav will contact you within a few hours.</p>
          <form id="enquiryForm">
            <input type="text" id="enqWebsite" name="website" class="hp-field" tabindex="-1" autocomplete="off" aria-hidden="true" />
            <div class="form-group">
              <label for="enqName">Your Name *</label>
              <input type="text" id="enqName" placeholder="Your full name" maxlength="100" required />
            </div>
            <div class="form-group">
              <label for="enqPhone">Phone Number *</label>
              <input type="tel" id="enqPhone" placeholder="9876543210" maxlength="20" required />
            </div>
            <div class="form-group">
              <label for="enqEmail">Email Address</label>
              <input type="email" id="enqEmail" placeholder="you@example.com" maxlength="150" />
            </div>
            <div class="form-group">
              <label for="enqInterest">I'm Interested In</label>
              <select id="enqInterest">
                <option value="Buying">Buying</option>
                <option value="Renting">Renting</option>
                <option value="General Inquiry">General Inquiry</option>
              </select>
            </div>
            <div class="form-group">
              <label for="enqMessage">Message</label>
              <textarea id="enqMessage" rows="3" maxlength="2000" placeholder="I'm interested in this property…"></textarea>
            </div>
            <div class="consent-box">
              <label class="consent-label" for="enqConsent">
                <input type="checkbox" id="enqConsent" required />
                <span>I agree to the <a href="privacy.html" target="_blank">Privacy Policy</a> and consent to Swastik Associates contacting me about my enquiry.</span>
              </label>
              <p class="consent-notice">We collect your name, phone, optional email, and message solely to respond to your property enquiry.</p>
            </div>
            <button type="submit" class="btn btn-gold btn-full">Send Enquiry 🚀</button>
          </form>
        </div>

        <div style="margin-top:1.25rem;background:white;border-radius:var(--radius-lg);padding:1.5rem;box-shadow:var(--shadow-sm);text-align:center;border:1px solid rgba(27,42,74,0.07)">
          <p style="font-size:0.85rem;color:var(--gray);margin-bottom:0.75rem">Or reach us directly</p>
          <a href="${escapeHtml(whatsappHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-full" style="background:#25D366;color:white;margin-bottom:0.75rem">
            💬 Chat on WhatsApp
          </a>
          <a href="tel:9892972476" class="btn btn-outline btn-full btn-sm">📞 Call 9892972476</a>
        </div>
      </div>
    `;

    const prevBtn = document.getElementById('galleryPrevBtn');
    const nextBtn = document.getElementById('galleryNextBtn');
    const thumbs = document.getElementById('galleryThumbs');
    const form = document.getElementById('enquiryForm');
    const shareBtn = document.getElementById('sharePropertyBtn');
    const copyBtn = document.getElementById('copyLinkBtn');

    if (prevBtn) prevBtn.addEventListener('click', () => changeImage(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => changeImage(1));
    if (thumbs) {
      thumbs.addEventListener('click', (e) => {
        const thumb = e.target.closest('[data-thumb-index]');
        if (thumb) goToImage(Number(thumb.dataset.thumbIndex));
      });
    }
    if (form) form.addEventListener('submit', submitEnquiry);
    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        if (navigator.share) {
          try {
            await navigator.share({ title: p.title, text: summaryDesc, url: window.location.href });
            return;
          } catch (_) {}
        }
        await copyShareLink();
      });
    }
    if (copyBtn) copyBtn.addEventListener('click', copyShareLink);
  }

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('✅ Property link copied to clipboard!');
    } catch {
      showToast('⚠️ Copy this link from the address bar.', 'warning');
    }
  }

  async function loadSimilarProperties(p) {
    const section = document.getElementById('similarPropertiesSection');
    const grid = document.getElementById('similarPropertiesGrid');
    if (!section || !grid) return;

    try {
      let res = await fetch(`/api/properties?locality=${encodeURIComponent(p.locality)}&excludeId=${encodeURIComponent(p._id)}&limit=3`);
      let data = await res.json();
      let items = (data.success && Array.isArray(data.data)) ? data.data : [];

      if (items.length === 0) {
        res = await fetch(`/api/properties?category=${encodeURIComponent(p.category)}&excludeId=${encodeURIComponent(p._id)}&limit=3`);
        data = await res.json();
        items = (data.success && Array.isArray(data.data)) ? data.data : [];
      }

      if (items.length > 0) {
        grid.innerHTML = items.slice(0, 3).map(item => renderPropertyCard(item)).join('');
        section.style.display = 'block';
      }
    } catch {
      /* keep hidden if unavailable */
    }
  }

  function changeImage(dir) {
    const images = property.images;
    if (!images || !images.length) return;
    currentImageIndex = (currentImageIndex + dir + images.length) % images.length;
    goToImage(currentImageIndex);
  }

  function goToImage(index) {
    currentImageIndex = index;
    const images = property.images;
    const src = getPropertyImageUrl(images[index], 'auto=format&fit=crop&w=1200&q=85', false, 'f_auto,q_auto,w_1200');
    const mainImg = document.getElementById('mainImg');
    if (mainImg) {
      mainImg.style.opacity = '0';
      setTimeout(() => {
        mainImg.dataset.fallbackApplied = '0';
        mainImg.src = src;
        mainImg.style.opacity = '1';
      }, 200);
    }
    document.querySelectorAll('.gallery-thumb').forEach((el, i) => {
      el.classList.toggle('active', i === index);
    });
  }

  async function submitEnquiry(e) {
    e.preventDefault();
    const consentEl = document.getElementById('enqConsent');
    if (consentEl && !consentEl.checked) {
      showToast('⚠️ Please agree to the Privacy Policy before submitting.', 'error');
      return;
    }

    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true;
    btn.textContent = 'Sending…';

    const propertyId = property && /^[a-f0-9]{24}$/i.test(String(property._id || '')) ? property._id : '';
    const propertyTitle = property ? property.title : 'a property';

    const body = {
      name: document.getElementById('enqName').value,
      phone: document.getElementById('enqPhone').value,
      email: document.getElementById('enqEmail').value,
      interestedIn: document.getElementById('enqInterest').value,
      message: document.getElementById('enqMessage').value,
      propertyTitle,
      consent: { given: true, noticeVersion: 'v1' },
      website: document.getElementById('enqWebsite').value,
      _formLoadedAt: formLoadedAt
    };
    if (propertyId) body.propertyId = propertyId;

    try {
      const res = await fetch('/api/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('✅ Enquiry sent! Mahendra will contact you soon.', 'success');
        e.target.reset();
      } else {
        showToast('❌ ' + (data.message || 'Could not submit enquiry.'), 'error');
      }
    } catch (err) {
      const msg = `Hello Mahendra ji! I am interested in: ${propertyTitle}.\nName: ${body.name}\nPhone: ${body.phone}\nMessage: ${body.message}`;
      window.open(`https://wa.me/917977629263?text=${encodeURIComponent(msg)}`, '_blank');
      showToast('✅ Enquiry opened in WhatsApp!', 'success');
    }

    btn.disabled = false;
    btn.textContent = 'Send Enquiry 🚀';
  }
})();
