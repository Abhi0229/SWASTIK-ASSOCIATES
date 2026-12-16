/* ============================================================
   admin.js — Admin dashboard logic (CSP-safe, Cloudinary direct upload)
   Relies on main.js for showToast(), escapeHtml(), sanitizeImageUrl(),
   getPropertyImageUrl(), FALLBACK_PROPERTY_IMG, DEFAULT_AVATAR_SVG.
   ============================================================ */

(function () {
  const tokenNow = localStorage.getItem('swastik_token') || '';
  if (!tokenNow) {
    window.location.href = 'admin-login.html';
    return;
  }

  const API = '/api/properties';
  const ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  const MAX_PROPERTY_IMAGES = 10;
  const MAX_PROPERTY_FILE_BYTES = 10 * 1024 * 1024;
  const MAX_ABOUT_FILE_BYTES = 5 * 1024 * 1024;

  let allProps = [];
  let editKeptImages = [];
  let editKeptPublicIds = [];

  function getToken() {
    return localStorage.getItem('swastik_token') || '';
  }

  function getAuthHeaders(extra = {}) {
    return { 'Authorization': `Bearer ${getToken()}`, ...extra };
  }

  function isTokenExpired(token) {
    if (!token) return true;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp && (payload.exp * 1000) < Date.now();
    } catch {
      return true;
    }
  }

  function redirectToLogin(msg) {
    localStorage.removeItem('swastik_token');
    if (msg) showToast(msg, 'error');
    setTimeout(() => { window.location.href = 'admin-login.html'; }, msg ? 800 : 0);
  }

  function handleUnauthorized(res) {
    if (res && res.status === 401) {
      redirectToLogin('❌ Session expired. Please sign in again.');
      return true;
    }
    return false;
  }

  // ── Init ──
  document.addEventListener('DOMContentLoaded', () => {
    if (isTokenExpired(getToken())) {
      redirectToLogin();
      return;
    }

    const avatarEl = document.getElementById('aboutPhotoPreview');
    if (avatarEl && !avatarEl.getAttribute('src')) {
      avatarEl.src = DEFAULT_AVATAR_SVG;
    }

    bindStaticListeners();
    loadStats();
    loadPropertiesTable();
    loadPendingBadge();
    loadNewEnquiriesBadge();
    checkReraBanner();
  });

  function bindStaticListeners() {
    document.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('[data-tab]');
      if (tabBtn) showTab(tabBtn.dataset.tab);
    });

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) logoutBtn.addEventListener('click', logout);

    // Add property form & upload zone
    const addForm = document.getElementById('addPropertyForm');
    if (addForm) addForm.addEventListener('submit', submitProperty);

    const pUploadZone = document.getElementById('pUploadZone');
    const pImagesInput = document.getElementById('pImagesInput');
    if (pUploadZone && pImagesInput) {
      pUploadZone.addEventListener('click', () => pImagesInput.click());
      pImagesInput.addEventListener('change', () => {
        filterSelectedImages(pImagesInput, MAX_PROPERTY_IMAGES);
        previewAddImages(pImagesInput);
      });
      setupDragDrop('pUploadZone', 'pImagesInput');
    }

    const pPreviews = document.getElementById('pImagePreviews');
    if (pPreviews) {
      pPreviews.addEventListener('click', (e) => {
        const rm = e.target.closest('[data-remove-add]');
        if (rm) removeAddPreview(Number(rm.dataset.removeAdd));
      });
    }

    // Properties table actions
    const propTbody = document.getElementById('propertiesTableBody');
    if (propTbody) {
      propTbody.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const id = btn.dataset.id;
        const action = btn.dataset.action;
        if (action === 'edit') openEditModal(id);
        if (action === 'star') toggleFeatured(id, btn.dataset.featured === 'true');
        if (action === 'delete') confirmDelete(id);
        if (action === 'go-add') showTab('add');
      });
    }

    // Edit modal
    const modal = document.getElementById('editModal');
    const closeEditBtn = document.getElementById('closeEditModalBtn');
    const cancelEditBtn = document.getElementById('cancelEditModalBtn');
    const editForm = document.getElementById('editPropertyForm');
    if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    if (closeEditBtn) closeEditBtn.addEventListener('click', closeModal);
    if (cancelEditBtn) cancelEditBtn.addEventListener('click', closeModal);
    if (editForm) editForm.addEventListener('submit', updateProperty);

    const eUploadZone = document.getElementById('eUploadZone');
    const eImagesInput = document.getElementById('eImagesInput');
    if (eUploadZone && eImagesInput) {
      eUploadZone.addEventListener('click', () => eImagesInput.click());
      eImagesInput.addEventListener('change', () => {
        const keptCount = editKeptImages.filter(Boolean).length;
        const remaining = Math.max(0, MAX_PROPERTY_IMAGES - keptCount);
        filterSelectedImages(eImagesInput, remaining);
        previewEditNewImages(eImagesInput);
      });
      setupDragDrop('eUploadZone', 'eImagesInput');
    }

    const eCurrent = document.getElementById('eCurrentImages');
    if (eCurrent) {
      eCurrent.addEventListener('click', (e) => {
        const rm = e.target.closest('[data-remove-kept]');
        if (rm) removeEditKeptImage(Number(rm.dataset.removeKept));
      });
    }

    const eNewPrev = document.getElementById('eNewImagePreviews');
    if (eNewPrev) {
      eNewPrev.addEventListener('click', (e) => {
        const rm = e.target.closest('[data-remove-enew]');
        if (rm) removeEditNewPreview(Number(rm.dataset.removeEnew));
      });
    }

    // Reviews moderation
    ['pendingReviewsList', 'approvedReviewsList'].forEach((listId) => {
      const list = document.getElementById(listId);
      if (!list) return;
      list.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-review-action]');
        if (!btn) return;
        const id = btn.dataset.id;
        if (btn.dataset.reviewAction === 'approve') approveReview(id);
        if (btn.dataset.reviewAction === 'delete') deleteReview(id);
      });
    });

    // About Page tab
    const photoWrap = document.getElementById('aboutPhotoTrigger');
    const selectPhotoBtn = document.getElementById('selectPhotoBtn');
    const aboutPhotoInput = document.getElementById('aboutPhotoInput');
    if (photoWrap && aboutPhotoInput) {
      photoWrap.addEventListener('click', () => aboutPhotoInput.click());
      photoWrap.addEventListener('mouseenter', () => {
        const ov = photoWrap.querySelector('.photo-hover-overlay');
        if (ov) ov.style.opacity = '1';
      });
      photoWrap.addEventListener('mouseleave', () => {
        const ov = photoWrap.querySelector('.photo-hover-overlay');
        if (ov) ov.style.opacity = '0';
      });
    }
    if (selectPhotoBtn && aboutPhotoInput) {
      selectPhotoBtn.addEventListener('click', () => aboutPhotoInput.click());
    }
    if (aboutPhotoInput) {
      aboutPhotoInput.addEventListener('change', handleAboutPhotoSelect);
    }

    ['cropZoom', 'cropX', 'cropY'].forEach((sliderId) => {
      const el = document.getElementById(sliderId);
      if (el) el.addEventListener('input', updateCrop);
    });
    const uploadPhotoBtn = document.getElementById('uploadPhotoBtn');
    const cancelCropBtn = document.getElementById('cancelCropBtn');
    if (uploadPhotoBtn) uploadPhotoBtn.addEventListener('click', uploadCroppedPhoto);
    if (cancelCropBtn) cancelCropBtn.addEventListener('click', cancelCrop);

    const aboutForm = document.getElementById('aboutForm');
    const reloadAboutBtn = document.getElementById('reloadAboutBtn');
    if (aboutForm) aboutForm.addEventListener('submit', saveAboutProfile);
    if (reloadAboutBtn) reloadAboutBtn.addEventListener('click', loadAboutProfile);

    // Site Settings tab
    const settingsForm = document.getElementById('settingsForm');
    if (settingsForm) settingsForm.addEventListener('submit', saveSettings);

    // Enquiries tab
    const enqSearch = document.getElementById('enqSearchInput');
    const enqFilter = document.getElementById('enqStatusFilter');
    const exportBtn = document.getElementById('exportEnquiriesBtn');
    const enqTbody = document.getElementById('enquiriesTableBody');
    const enqPag = document.getElementById('enqPagination');
    let enqSearchTimer = null;

    if (enqSearch) {
      enqSearch.addEventListener('input', () => {
        clearTimeout(enqSearchTimer);
        enqSearchTimer = setTimeout(() => loadEnquiries(1), 250);
      });
    }
    if (enqFilter) enqFilter.addEventListener('change', () => loadEnquiries(1));
    if (exportBtn) exportBtn.addEventListener('click', exportEnquiriesCsv);
    if (enqTbody) {
      enqTbody.addEventListener('change', (e) => {
        const sel = e.target.closest('select[data-enq-status]');
        if (sel) updateEnquiryStatus(sel.dataset.enqStatus, sel.value);
      });
      enqTbody.addEventListener('click', (e) => {
        const delBtn = e.target.closest('button[data-enq-delete]');
        if (delBtn) deleteEnquiry(delBtn.dataset.enqDelete);
      });
    }
    if (enqPag) {
      enqPag.addEventListener('click', (e) => {
        const pBtn = e.target.closest('button[data-enq-page]');
        if (pBtn) loadEnquiries(Number(pBtn.dataset.enqPage));
      });
    }
  }

  // ── Cloudinary Upload Pipeline (validate -> resize <= 1920px -> sign -> XHR with progress) ──
  function filterSelectedImages(input, maxAllowed) {
    const dt = new DataTransfer();
    let rejectedMsg = '';
    for (const file of input.files) {
      if (!ALLOWED_MIME.has((file.type || '').toLowerCase())) {
        rejectedMsg = 'Only JPG, PNG, and WebP images are allowed.';
        continue;
      }
      if (file.size > MAX_PROPERTY_FILE_BYTES) {
        rejectedMsg = `Image "${file.name}" exceeds 10 MB limit.`;
        continue;
      }
      if (dt.items.length >= maxAllowed) {
        rejectedMsg = `Maximum ${MAX_PROPERTY_IMAGES} images allowed per property.`;
        continue;
      }
      dt.items.add(file);
    }
    input.files = dt.files;
    if (rejectedMsg) showToast('⚠️ ' + rejectedMsg, 'error');
  }

  function resizeImageForUpload(file, maxWidth = 1920, quality = 0.82) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob((blob) => {
            resolve(blob || file);
          }, 'image/jpeg', quality);
        };
        img.onerror = () => resolve(file);
        img.src = ev.target.result;
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  }

  async function getCloudinarySignature(folder) {
    const res = await fetch('/api/upload/signature', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ folder })
    });
    if (handleUnauthorized(res)) return null;
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Image upload service is not configured.');
    }
    return data;
  }

  function uploadBlobToCloudinary(blob, filename, sig, onProgress) {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('file', blob, filename);
      formData.append('api_key', sig.apiKey);
      formData.append('timestamp', String(sig.timestamp));
      formData.append('signature', sig.signature);
      formData.append('folder', sig.folder);
      formData.append('allowed_formats', sig.allowedFormats);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `https://api.cloudinary.com/v1_1/${encodeURIComponent(sig.cloudName)}/image/upload`);
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable && typeof onProgress === 'function') {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      });
      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300 && parsed.secure_url && parsed.public_id) {
            if (typeof onProgress === 'function') onProgress(100);
            resolve({ url: parsed.secure_url, publicId: parsed.public_id });
          } else {
            reject(new Error(parsed.error?.message || 'Cloudinary upload failed'));
          }
        } catch {
          reject(new Error('Invalid response from Cloudinary'));
        }
      };
      xhr.onerror = () => reject(new Error('Network error during Cloudinary upload'));
      xhr.send(formData);
    });
  }

  async function uploadFilesWithProgress(files, folder, progressContainerId) {
    const container = document.getElementById(progressContainerId);
    if (container) container.innerHTML = '';

    const fileList = Array.from(files || []);
    if (!fileList.length) return [];

    const sig = await getCloudinarySignature(folder);
    if (!sig) return null;

    const results = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const safeName = escapeHtml(file.name || `image-${i + 1}.jpg`);
      let fillEl = null;
      let pctEl = null;

      if (container) {
        const item = document.createElement('div');
        item.className = 'upload-progress-item';
        item.innerHTML = `
          <div class="upload-progress-meta">
            <span>${safeName}</span>
            <span class="pct">0%</span>
          </div>
          <div class="upload-progress-bar"><div class="upload-progress-fill"></div></div>`;
        container.appendChild(item);
        fillEl = item.querySelector('.upload-progress-fill');
        pctEl = item.querySelector('.pct');
      }

      const resizedBlob = await resizeImageForUpload(file, 1920, 0.82);
      const uploaded = await uploadBlobToCloudinary(resizedBlob, `${Date.now()}-${i}.jpg`, sig, (pct) => {
        if (fillEl) fillEl.style.width = `${pct}%`;
        if (pctEl) pctEl.textContent = `${pct}%`;
      });
      results.push(uploaded);
    }
    return results;
  }

  // ── Tab Switching ──
  function showTab(tab) {
    const tabs = {
      dashboard: 'tabDashboard',
      add:       'tabAdd',
      all:       'tabAll',
      enquiries: 'tabEnquiries',
      reviews:   'tabReviews',
      about:     'tabAbout',
      settings:  'tabSettings'
    };
    const navIds = {
      dashboard: 'navDashboard',
      add:       'navAdd',
      all:       'navAll',
      enquiries: 'navEnquiries',
      reviews:   'navReviews',
      about:     'navAbout',
      settings:  'navSettings'
    };

    Object.keys(tabs).forEach(t => {
      const tabEl = document.getElementById(tabs[t]);
      const navEl = document.getElementById(navIds[t]);
      if (tabEl) tabEl.style.display = (t === tab) ? '' : 'none';
      if (navEl) navEl.classList.toggle('active', t === tab);
    });

    if (tab === 'all')       loadPropertiesTable();
    if (tab === 'enquiries') loadEnquiries(1);
    if (tab === 'reviews')   loadReviews();
    if (tab === 'about')     loadAboutProfile();
    if (tab === 'settings')  loadSettings();
  }

  // ── Load Dashboard Stats ──
  async function loadStats() {
    try {
      const res  = await fetch(API);
      const data = await res.json();
      if (data.success) {
        allProps = data.data;
        const el = (id) => document.getElementById(id);
        if (el('statTotal'))     el('statTotal').textContent     = allProps.length;
        if (el('statAvailable')) el('statAvailable').textContent = allProps.filter(p => p.status === 'Available').length;
        if (el('statSold'))      el('statSold').textContent      = allProps.filter(p => p.status === 'Sold').length;
        if (el('statRented'))    el('statRented').textContent    = allProps.filter(p => p.status === 'Rented').length;
      }
    } catch (e) {
      console.warn('Could not load stats:', e.message);
    }
  }

  // ── Load Properties Table ──
  async function loadPropertiesTable() {
    const tbody = document.getElementById('propertiesTableBody');
    if (!tbody) return;

    try {
      const res  = await fetch(API);
      const data = await res.json();
      allProps   = data.success ? data.data : [];
    } catch (e) {
      allProps = [];
    }

    if (!allProps.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align:center;padding:3rem;color:var(--gray)">
            No properties found.
            <button type="button" class="btn btn-gold btn-sm" data-action="go-add" style="margin-left:1rem">Add one now</button>
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = allProps.map(p => {
      const rawSrc = (p.images && p.images.length) ? p.images[0] : '';
      const img = getPropertyImageUrl(rawSrc, 'w=100&h=75&fit=crop&auto=format', false, 'f_auto,q_auto,w_200');
      const id = escapeHtml(p._id);

      const statusColor = {
        Available: 'var(--success)',
        Sold:      'var(--danger)',
        Rented:    'var(--warning)'
      }[p.status] || 'var(--gray)';

      return `
        <tr data-prop-id="${id}">
          <td>
            <img src="${escapeHtml(img)}" alt="${escapeHtml(p.title)}" class="table-img" data-fallback="property" />
          </td>
          <td><strong style="font-size:0.85rem;color:var(--navy)">${escapeHtml(p.title)}</strong></td>
          <td>${escapeHtml(p.locality)}</td>
          <td>${escapeHtml(p.type)}</td>
          <td>${escapeHtml(p.category)}</td>
          <td style="font-weight:600;color:var(--gold-dark)">${escapeHtml(p.priceLabel)}</td>
          <td><span style="color:${statusColor};font-weight:600;font-size:0.82rem">${escapeHtml(p.status)}</span></td>
          <td style="text-align:center">${p.featured ? '⭐' : '—'}</td>
          <td>
            <button type="button" class="action-btn edit"   data-action="edit"   data-id="${id}" title="Edit">✏️</button>
            <button type="button" class="action-btn star"   data-action="star"   data-id="${id}" data-featured="${!!p.featured}" title="Toggle Featured">⭐</button>
            <button type="button" class="action-btn delete" data-action="delete" data-id="${id}" title="Delete">🗑️</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  // ── Image Preview Helpers ──
  function setupDragDrop(zoneId, inputId) {
    const zone = document.getElementById(zoneId);
    if (!zone) return;
    zone.addEventListener('dragover',  (e) => { e.preventDefault(); zone.classList.add('dragover'); });
    zone.addEventListener('dragleave', ()  => zone.classList.remove('dragover'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('dragover');
      const input = document.getElementById(inputId);
      if (input && e.dataTransfer.files.length) {
        const dt = new DataTransfer();
        for (const f of e.dataTransfer.files) dt.items.add(f);
        input.files = dt.files;
        input.dispatchEvent(new Event('change'));
      }
    });
  }

  function buildPreviewItem(src, itemId, dataAttrName, index) {
    const safeSrc = sanitizeImageUrl(src, true) || FALLBACK_PROPERTY_IMG;
    return `
      <div class="img-preview-item" id="${escapeHtml(itemId)}">
        <img src="${escapeHtml(safeSrc)}" alt="" data-fallback="hide-parent" />
        <button type="button" class="img-preview-remove" ${dataAttrName}="${index}" title="Remove">✕</button>
      </div>`;
  }

  function removeFileAtIndex(inputId, index, renderFn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const dt = new DataTransfer();
    for (let i = 0; i < input.files.length; i++) {
      if (i !== index) dt.items.add(input.files[i]);
    }
    input.files = dt.files;
    renderFn(input);
  }

  function previewAddImages(input) {
    const grid = document.getElementById('pImagePreviews');
    if (!grid) return;
    grid.innerHTML = '';
    for (let i = 0; i < input.files.length; i++) {
      const url = URL.createObjectURL(input.files[i]);
      grid.insertAdjacentHTML('beforeend',
        buildPreviewItem(url, 'prev_add_' + i, 'data-remove-add', i));
    }
  }

  function removeAddPreview(index) {
    removeFileAtIndex('pImagesInput', index, previewAddImages);
  }

  function previewEditNewImages(input) {
    const grid = document.getElementById('eNewImagePreviews');
    if (!grid) return;
    grid.innerHTML = '';
    for (let i = 0; i < input.files.length; i++) {
      const url = URL.createObjectURL(input.files[i]);
      grid.insertAdjacentHTML('beforeend',
        buildPreviewItem(url, 'prev_enew_' + i, 'data-remove-enew', i));
    }
  }

  function removeEditNewPreview(index) {
    removeFileAtIndex('eImagesInput', index, previewEditNewImages);
  }

  function removeEditKeptImage(index) {
    editKeptImages[index] = null;
    editKeptPublicIds[index] = null;
    const el = document.getElementById(`eKept_${index}`);
    if (el) el.remove();
  }

  function renderEditCurrentImages(images) {
    const grid = document.getElementById('eCurrentImages');
    if (!grid) return;
    grid.innerHTML = '';
    if (!images || !images.length) {
      grid.innerHTML = '<p style="font-size:0.82rem;color:var(--gray);margin-bottom:0.5rem">No images yet.</p>';
      return;
    }
    images.forEach((src, i) => {
      const displaySrc = getPropertyImageUrl(src, 'w=200&auto=format&fit=crop', false, 'f_auto,q_auto,w_200');
      grid.insertAdjacentHTML('beforeend',
        buildPreviewItem(displaySrc, `eKept_${i}`, 'data-remove-kept', i));
    });
  }

  // ── Add Property ──
  async function submitProperty(e) {
    e.preventDefault();
    const btn = document.getElementById('addSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Uploading images…';

    const fileInput = document.getElementById('pImagesInput');
    if (!fileInput.files.length) {
      showToast('⚠️ Please select at least one image.', 'error');
      btn.disabled = false;
      btn.textContent = 'Add Property';
      return;
    }

    try {
      const uploaded = await uploadFilesWithProgress(fileInput.files, 'swastik/properties', 'pUploadProgress');
      if (!uploaded) return;

      btn.textContent = 'Saving property…';
      const payload = {
        title:       document.getElementById('pTitle').value,
        priceLabel:  document.getElementById('pPriceLabel').value,
        price:       Number(document.getElementById('pPrice').value),
        area:        Number(document.getElementById('pArea').value),
        locality:    document.getElementById('pLocality').value,
        type:        document.getElementById('pType').value,
        category:    document.getElementById('pCategory').value,
        bhk:         document.getElementById('pBhk').value,
        furnishing:  document.getElementById('pFurnishing').value,
        status:      document.getElementById('pStatus').value,
        description: document.getElementById('pDescription').value,
        parking:     document.getElementById('pParking').checked,
        featured:    document.getElementById('pFeatured').checked,
        amenities:   document.getElementById('pAmenities').value,
        reraProjectNumber: document.getElementById('pReraProjectNumber').value.trim(),
        images:      uploaded.map(u => u.url),
        imagePublicIds: uploaded.map(u => u.publicId)
      };

      const res = await fetch(API, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        showToast('✅ Property added successfully!');
        document.getElementById('addPropertyForm').reset();
        document.getElementById('pImagePreviews').innerHTML = '';
        document.getElementById('pUploadProgress').innerHTML = '';
        showTab('all');
        await loadStats();
      } else {
        showToast('❌ ' + (data.message || 'Failed to add property'), 'error');
      }
    } catch (err) {
      showToast('❌ ' + (err.message || 'Upload failed'), 'error');
      console.error(err);
    }

    btn.disabled = false;
    btn.textContent = 'Add Property';
  }

  // ── Open Edit Modal ──
  function openEditModal(id) {
    const p = allProps.find(x => x._id === id);
    if (!p) return;

    document.getElementById('ePropId').value      = p._id;
    document.getElementById('eTitle').value       = p.title;
    document.getElementById('ePriceLabel').value  = p.priceLabel;
    document.getElementById('ePrice').value       = p.price;
    document.getElementById('eArea').value        = p.area;
    document.getElementById('eBhk').value         = p.bhk || '';
    document.getElementById('eDescription').value = p.description || '';
    document.getElementById('eAmenities').value   = (p.amenities || []).join(', ');
    document.getElementById('eReraProjectNumber').value = p.reraProjectNumber || '';
    document.getElementById('eParking').checked   = !!p.parking;
    document.getElementById('eFeatured').checked  = !!p.featured;

    const selectMap = {
      eLocality: p.locality, eType: p.type, eCategory: p.category,
      eStatus: p.status, eFurnishing: p.furnishing
    };
    Object.entries(selectMap).forEach(([elId, val]) => {
      const el = document.getElementById(elId);
      if (el && val) el.value = val;
    });

    editKeptImages = [...(p.images || [])];
    editKeptPublicIds = editKeptImages.map((_, idx) => (p.imagePublicIds && p.imagePublicIds[idx]) || '');
    renderEditCurrentImages(editKeptImages);

    const eImagesInput = document.getElementById('eImagesInput');
    if (eImagesInput) eImagesInput.value = '';
    const eNewPrev = document.getElementById('eNewImagePreviews');
    if (eNewPrev) eNewPrev.innerHTML = '';
    const eProg = document.getElementById('eUploadProgress');
    if (eProg) eProg.innerHTML = '';

    document.getElementById('editModal').classList.add('active');
  }

  function closeModal() {
    const modal = document.getElementById('editModal');
    if (modal) modal.classList.remove('active');
  }

  // ── Update Property ──
  async function updateProperty(e) {
    e.preventDefault();
    const btn = document.getElementById('editSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Saving…';

    const id = document.getElementById('ePropId').value;
    const keptUrls = [];
    const keptPublicIds = [];
    editKeptImages.forEach((url, idx) => {
      if (url) {
        keptUrls.push(url);
        keptPublicIds.push(editKeptPublicIds[idx] || '');
      }
    });

    try {
      const eImagesInput = document.getElementById('eImagesInput');
      let newlyUploaded = [];
      if (eImagesInput && eImagesInput.files.length) {
        btn.textContent = 'Uploading images…';
        newlyUploaded = await uploadFilesWithProgress(eImagesInput.files, 'swastik/properties', 'eUploadProgress');
        if (!newlyUploaded) return;
      }

      btn.textContent = 'Saving changes…';
      const payload = {
        title:       document.getElementById('eTitle').value,
        priceLabel:  document.getElementById('ePriceLabel').value,
        price:       Number(document.getElementById('ePrice').value),
        area:        Number(document.getElementById('eArea').value),
        locality:    document.getElementById('eLocality').value,
        type:        document.getElementById('eType').value,
        category:    document.getElementById('eCategory').value,
        status:      document.getElementById('eStatus').value,
        bhk:         document.getElementById('eBhk').value,
        furnishing:  document.getElementById('eFurnishing').value,
        description: document.getElementById('eDescription').value,
        parking:     document.getElementById('eParking').checked,
        featured:    document.getElementById('eFeatured').checked,
        amenities:   document.getElementById('eAmenities').value,
        reraProjectNumber: document.getElementById('eReraProjectNumber').value.trim(),
        images:      [...keptUrls, ...newlyUploaded.map(u => u.url)],
        imagePublicIds: [...keptPublicIds, ...newlyUploaded.map(u => u.publicId)]
      };

      const res = await fetch(`${API}/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        showToast('✅ Property updated successfully!');
        closeModal();
        await loadPropertiesTable();
        await loadStats();
      } else {
        showToast('❌ ' + (data.message || 'Update failed'), 'error');
      }
    } catch (err) {
      showToast('❌ ' + (err.message || 'Server error.'), 'error');
      console.error(err);
    }

    btn.disabled = false;
    btn.textContent = 'Save Changes';
  }

  // ── Custom Confirm Dialog ──
  function showConfirmDialog(titleText, messageHtml, confirmLabel, onConfirm) {
    const existing = document.getElementById('swastikConfirmDialog');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'swastikConfirmDialog';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px)';

    overlay.innerHTML = `
      <div style="background:white;border-radius:16px;padding:2rem 2.5rem;max-width:420px;width:90%;box-shadow:0 25px 60px rgba(0,0,0,0.25);text-align:center">
        <div style="font-size:2.5rem;margin-bottom:1rem">⚠️</div>
        <h3 style="color:#1B2A4A;font-family:'Playfair Display',serif;margin-bottom:0.75rem;font-size:1.2rem">${escapeHtml(titleText)}</h3>
        <p style="color:#555;font-size:0.9rem;line-height:1.6;margin-bottom:1.75rem">${messageHtml}</p>
        <div style="display:flex;gap:1rem;justify-content:center">
          <button type="button" id="confirmCancelBtn" style="padding:0.65rem 1.5rem;border:2px solid #e5e7eb;border-radius:8px;background:white;color:#555;font-weight:600;cursor:pointer;font-size:0.9rem">Cancel</button>
          <button type="button" id="confirmDeleteBtn" style="padding:0.65rem 1.5rem;border:none;border-radius:8px;background:#EF4444;color:white;font-weight:600;cursor:pointer;font-size:0.9rem">${escapeHtml(confirmLabel)}</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    document.getElementById('confirmDeleteBtn').addEventListener('click', () => { overlay.remove(); onConfirm(); });
    document.getElementById('confirmCancelBtn').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  }

  function confirmDelete(id) {
    const p = allProps.find(x => x._id === id);
    const title = p ? escapeHtml(p.title) : 'this property';
    showConfirmDialog(
      'Delete Property?',
      `You are about to permanently delete:<br/><strong style="color:#1B2A4A">${title}</strong><br/><br/>This action cannot be undone.`,
      'Yes, Delete',
      () => doDelete(id)
    );
  }

  async function doDelete(id) {
    try {
      const res = await fetch(`${API}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        showToast('🗑️ Property deleted successfully!');
        await loadPropertiesTable();
        await loadStats();
      } else {
        showToast('❌ ' + (data.message || 'Delete failed'), 'error');
      }
    } catch (err) {
      showToast('❌ Server error. Is the backend running?', 'error');
      console.error('Delete error:', err);
    }
  }

  async function toggleFeatured(id, currentFeatured) {
    try {
      const res = await fetch(`${API}/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ featured: !currentFeatured })
      });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        showToast(data.data.featured ? '⭐ Marked as Featured!' : 'Removed from Featured.');
        await loadPropertiesTable();
        await loadStats();
      } else {
        showToast('❌ ' + (data.message || 'Could not update.'), 'error');
      }
    } catch (err) {
      showToast('❌ Could not update.', 'error');
    }
  }

  function logout() {
    showConfirmDialog('Logout?', 'Are you sure you want to <strong>logout</strong>?', 'Yes, Logout', () => {
      localStorage.removeItem('swastik_token');
      window.location.href = 'admin-login.html';
    });
  }

  /* ============================================================
     SITE SETTINGS
     ============================================================ */

  function updateReraBanner(reraAgentNumber) {
    const banner = document.getElementById('reraWarningBanner');
    if (!banner) return;
    const hasNum = Boolean(reraAgentNumber && String(reraAgentNumber).trim());
    banner.style.display = hasNum ? 'none' : 'flex';
  }

  async function checkReraBanner() {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      if (data.success && data.data) {
        updateReraBanner(data.data.reraAgentNumber);
      }
    } catch {}
  }

  async function loadSettings() {
    try {
      const res  = await fetch('/api/settings');
      const data = await res.json();
      if (data.success) {
        const s = data.data;
        document.getElementById('sPropertiesListed').value = s.propertiesListed;
        document.getElementById('sYearsExperience').value  = s.yearsExperience;
        document.getElementById('sHappyClients').value     = s.happyClients;
        document.getElementById('sPrimeLocalities').value  = s.primeLocalities;
        document.getElementById('sReraAgentNumber').value  = s.reraAgentNumber || '';
        updateReraBanner(s.reraAgentNumber);
      }
    } catch (err) {
      showToast('❌ Could not load settings.', 'error');
    }
  }

  async function saveSettings(e) {
    e.preventDefault();
    const btn = document.getElementById('saveSettingsBtn');
    btn.disabled = true;
    btn.textContent = 'Saving…';
    try {
      const body = {
        propertiesListed: document.getElementById('sPropertiesListed').value,
        yearsExperience:  document.getElementById('sYearsExperience').value,
        happyClients:     document.getElementById('sHappyClients').value,
        primeLocalities:  document.getElementById('sPrimeLocalities').value,
        reraAgentNumber:  document.getElementById('sReraAgentNumber').value.trim()
      };
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body)
      });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        updateReraBanner(body.reraAgentNumber);
        showToast('✅ Settings saved! Homepage stats and RERA details updated.');
      } else {
        showToast('❌ ' + data.message, 'error');
      }
    } catch (err) {
      showToast('❌ Could not save settings.', 'error');
    }
    btn.disabled = false;
    btn.textContent = '💾 Save Settings';
  }

  /* ============================================================
     REVIEWS (Client Feedback Moderation)
     ============================================================ */

  function renderReviewCard(r, isPending) {
    const safeRating = Math.min(5, Math.max(1, Number(r.rating) || 5));
    const stars = '★'.repeat(safeRating) + '☆'.repeat(5 - safeRating);
    const initials = String(r.clientName || 'C').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const date = new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const id = escapeHtml(r._id);

    return `
      <div style="display:flex;align-items:flex-start;gap:1rem;padding:1.25rem;border:1px solid var(--gray-light);border-radius:var(--radius);margin-bottom:1rem;background:var(--warm-white)">
        <div style="width:44px;height:44px;border-radius:50%;background:var(--navy);color:white;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:0.85rem;flex-shrink:0">${escapeHtml(initials)}</div>
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.2rem">
            <strong style="color:var(--navy)">${escapeHtml(r.clientName)}</strong>
            <span style="font-size:0.76rem;color:var(--gray)">${escapeHtml(r.location)}</span>
            <span style="color:#f59e0b;font-size:0.85rem">${stars}</span>
            <span style="font-size:0.73rem;color:var(--gray);margin-left:auto">${escapeHtml(date)}</span>
          </div>
          <p style="font-size:0.87rem;color:var(--charcoal);margin:0;line-height:1.65">"${escapeHtml(r.message)}"</p>
        </div>
        <div style="display:flex;flex-direction:column;gap:0.5rem;flex-shrink:0">
          ${isPending ? `<button type="button" data-review-action="approve" data-id="${id}" class="btn btn-sm" style="background:#dcfce7;color:#16a34a;border:none;padding:0.3rem 0.65rem;white-space:nowrap">✅ Approve</button>` : ''}
          <button type="button" data-review-action="delete" data-id="${id}" class="btn btn-sm" style="background:#fee2e2;color:#dc2626;border:none;padding:0.3rem 0.65rem">🗑 Delete</button>
        </div>
      </div>`;
  }

  async function loadReviews() {
    const pendingEl   = document.getElementById('pendingReviewsList');
    const approvedEl  = document.getElementById('approvedReviewsList');
    const pendingCnt  = document.getElementById('pendingCount');
    const approvedCnt = document.getElementById('approvedCount');
    if (!pendingEl) return;

    pendingEl.innerHTML  = '<p style="color:var(--gray)">Loading…</p>';
    approvedEl.innerHTML = '<p style="color:var(--gray)">Loading…</p>';

    try {
      const res = await fetch('/api/feedback', { headers: getAuthHeaders() });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      const all  = data.data || [];

      const pending  = all.filter(r => r.status === 'pending');
      const approved = all.filter(r => r.status === 'approved');

      if (pendingCnt)  pendingCnt.textContent  = pending.length;
      if (approvedCnt) approvedCnt.textContent = approved.length;
      updatePendingBadge(pending.length);

      pendingEl.innerHTML = pending.length
        ? pending.map(r => renderReviewCard(r, true)).join('')
        : '<p style="color:var(--gray);font-style:italic">No pending reviews — all caught up! 🎉</p>';

      approvedEl.innerHTML = approved.length
        ? approved.map(r => renderReviewCard(r, false)).join('')
        : '<p style="color:var(--gray);font-style:italic">No approved reviews yet.</p>';
    } catch (err) {
      pendingEl.innerHTML  = '<p style="color:var(--gray)">Failed to load reviews.</p>';
      approvedEl.innerHTML = '';
    }
  }

  function updatePendingBadge(count) {
    const badge = document.getElementById('pendingBadge');
    if (!badge) return;
    if (count > 0) {
      badge.textContent = count;
      badge.style.display = 'inline';
    } else {
      badge.style.display = 'none';
    }
  }

  async function loadPendingBadge() {
    try {
      const res = await fetch('/api/feedback', { headers: getAuthHeaders() });
      if (!res.ok) return;
      const data = await res.json();
      const pendingCount = (data.data || []).filter(r => r.status === 'pending').length;
      updatePendingBadge(pendingCount);
    } catch {}
  }

  async function approveReview(id) {
    try {
      const res = await fetch(`/api/feedback/${encodeURIComponent(id)}/approve`, {
        method: 'PATCH',
        headers: getAuthHeaders()
      });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        showToast('✅ Review approved and published on homepage!');
        await loadReviews();
      } else {
        showToast('❌ ' + data.message, 'error');
      }
    } catch (err) {
      showToast('❌ Could not approve review.', 'error');
    }
  }

  function deleteReview(id) {
    showConfirmDialog('Delete Review?', 'Permanently delete this client review?', 'Yes, Delete', async () => {
      try {
        const res = await fetch(`/api/feedback/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: getAuthHeaders()
        });
        if (handleUnauthorized(res)) return;
        const data = await res.json();
        if (data.success) {
          showToast('🗑️ Review deleted.');
          await loadReviews();
        } else {
          showToast('❌ ' + data.message, 'error');
        }
      } catch {
        showToast('❌ Could not delete.', 'error');
      }
    });
  }

  /* ============================================================
     ABOUT PAGE FUNCTIONS
     ============================================================ */

  async function loadAboutProfile() {
    try {
      const res  = await fetch('/api/about');
      const data = await res.json();
      if (!data.success) return;
      const p = data.data;
      document.getElementById('aName').value = p.name || '';
      document.getElementById('aTag').value  = p.tag  || '';
      document.getElementById('aRole').value = p.role || '';

      if (!p.bio && (p.bio1 || p.bio2 || p.bio3)) {
        document.getElementById('aBio').value = [p.bio1, p.bio2, p.bio3].filter(Boolean).join('\n\n');
      } else {
        document.getElementById('aBio').value = p.bio || '';
      }

      const preview = document.getElementById('aboutPhotoPreview');
      const safePhoto = sanitizeImageUrl(p.photoUrl);
      preview.src = safePhoto || DEFAULT_AVATAR_SVG;
    } catch (e) {
      showToast('❌ Could not load about profile.', 'error');
    }
  }

  async function saveAboutProfile(e) {
    e.preventDefault();
    const btn = document.getElementById('saveAboutBtn');
    btn.disabled = true; btn.textContent = 'Saving…';
    try {
      const body = {
        name: document.getElementById('aName').value.trim(),
        tag:  document.getElementById('aTag').value.trim(),
        role: document.getElementById('aRole').value.trim(),
        bio:  document.getElementById('aBio').value.trim()
      };
      const res = await fetch('/api/about', {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body)
      });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) showToast('✅ About profile saved!', 'success');
      else showToast('❌ ' + data.message, 'error');
    } catch {
      showToast('❌ Save failed.', 'error');
    }
    btn.disabled = false; btn.textContent = '💾 Save Profile';
  }

  let _cropImg  = null;

  function handleAboutPhotoSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!ALLOWED_MIME.has((file.type || '').toLowerCase())) {
      showToast('❌ Only JPG, PNG, and WebP images are allowed.', 'error');
      return;
    }
    if (file.size > MAX_ABOUT_FILE_BYTES) {
      showToast('❌ File must be under 5 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = ev => {
      _cropImg = new Image();
      _cropImg.onload = () => {
        document.getElementById('cropZoom').value = '1';
        document.getElementById('cropX').value    = '0';
        document.getElementById('cropY').value    = '0';
        document.getElementById('cropControls').style.display = 'block';
        document.getElementById('selectPhotoBtn').style.display = 'none';
        updateCrop();
      };
      _cropImg.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function updateCrop() {
    if (!_cropImg) return;
    const canvas = document.getElementById('cropCanvas');
    const SIZE   = 160;
    canvas.width  = SIZE;
    canvas.height = SIZE;
    const ctx     = canvas.getContext('2d');
    const zoom    = parseFloat(document.getElementById('cropZoom').value);
    const offsetX = parseFloat(document.getElementById('cropX').value);
    const offsetY = parseFloat(document.getElementById('cropY').value);

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.save();
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, Math.PI * 2);
    ctx.clip();

    const scale = Math.min(SIZE / _cropImg.width, SIZE / _cropImg.height) * zoom;
    const drawW = _cropImg.width  * scale;
    const drawH = _cropImg.height * scale;
    const x     = (SIZE - drawW) / 2 + offsetX;
    const y     = (SIZE - drawH) / 2 + offsetY;
    ctx.drawImage(_cropImg, x, y, drawW, drawH);
    ctx.restore();

    document.getElementById('aboutPhotoPreview').src = canvas.toDataURL('image/jpeg', 0.92);
  }

  async function uploadCroppedPhoto() {
    const canvas = document.getElementById('cropCanvas');
    const btn    = document.getElementById('uploadPhotoBtn');
    const progContainer = document.getElementById('aUploadProgress');
    btn.disabled = true; btn.textContent = 'Uploading…';

    canvas.toBlob(async blob => {
      if (!blob) {
        showToast('❌ Could not prepare image.', 'error');
        btn.disabled = false; btn.textContent = 'Upload Photo ✓';
        return;
      }
      try {
        const sig = await getCloudinarySignature('swastik/about');
        if (!sig) return;

        if (progContainer) {
          progContainer.innerHTML = `
            <div class="upload-progress-item">
              <div class="upload-progress-meta"><span>profile.jpg</span><span class="pct">0%</span></div>
              <div class="upload-progress-bar"><div class="upload-progress-fill"></div></div>
            </div>`;
        }
        const fillEl = progContainer?.querySelector('.upload-progress-fill');
        const pctEl = progContainer?.querySelector('.pct');

        const uploaded = await uploadBlobToCloudinary(blob, 'profile.jpg', sig, (pct) => {
          if (fillEl) fillEl.style.width = `${pct}%`;
          if (pctEl) pctEl.textContent = `${pct}%`;
        });

        const res = await fetch('/api/about', {
          method: 'PUT',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ photoUrl: uploaded.url, photoPublicId: uploaded.publicId })
        });
        if (handleUnauthorized(res)) return;
        const data = await res.json();
        if (data.success) {
          showToast('✅ Photo uploaded!', 'success');
          document.getElementById('aboutPhotoPreview').src = uploaded.url;
          cancelCrop();
          if (progContainer) progContainer.innerHTML = '';
        } else {
          showToast('❌ ' + data.message, 'error');
        }
      } catch (err) {
        showToast('❌ ' + (err.message || 'Upload failed.'), 'error');
      }
      btn.disabled = false; btn.textContent = 'Upload Photo ✓';
    }, 'image/jpeg', 0.92);
  }

  function cancelCrop() {
    _cropImg = null;
    document.getElementById('cropControls').style.display = 'none';
    document.getElementById('selectPhotoBtn').style.display = '';
  }

  /* ============================================================
     ENQUIRIES TAB
     ============================================================ */
  let currentEnqPage = 1;

  function updateNewEnquiriesBadge(count) {
    const badge = document.getElementById('newEnquiriesBadge');
    if (!badge) return;
    if (count > 0) {
      badge.textContent = count;
      badge.style.display = 'inline';
    } else {
      badge.style.display = 'none';
    }
  }

  async function loadNewEnquiriesBadge() {
    try {
      const res = await fetch('/api/enquiry?limit=1', { headers: getAuthHeaders() });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) updateNewEnquiriesBadge(data.newCount || 0);
    } catch {}
  }

  function formatWaDigits(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    return digits.length === 10 ? `91${digits}` : digits;
  }

  async function loadEnquiries(page = 1) {
    currentEnqPage = page;
    const tbody = document.getElementById('enquiriesTableBody');
    const totalEl = document.getElementById('enqTotalCount');
    const pagEl = document.getElementById('enqPagination');
    if (!tbody) return;

    const search = (document.getElementById('enqSearchInput')?.value || '').trim();
    const status = document.getElementById('enqStatusFilter')?.value || '';

    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (search) params.set('search', search);
    if (status) params.set('status', status);

    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--gray)">Loading enquiries…</td></tr>';

    try {
      const res = await fetch(`/api/enquiry?${params.toString()}`, { headers: getAuthHeaders() });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      if (!data.success) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--danger)">Failed to load enquiries.</td></tr>';
        return;
      }

      updateNewEnquiriesBadge(data.newCount || 0);
      if (totalEl) totalEl.textContent = `${data.total} enquir${data.total === 1 ? 'y' : 'ies'}`;

      const rows = data.data || [];
      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:3rem;color:var(--gray)">No enquiries match your filter.</td></tr>';
      } else {
        tbody.innerHTML = rows.map(enq => {
          const date = new Date(enq.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
          const waNum = formatWaDigits(enq.phone);
          const waText = encodeURIComponent(`Hello ${enq.name || ''}, regarding your enquiry with Swastik Associates`);
          const propHtml = enq.propertyId
            ? `<a href="property-detail.html?id=${encodeURIComponent(enq.propertyId)}" target="_blank" style="color:var(--gold-dark);font-weight:600;text-decoration:underline">${escapeHtml(enq.propertyTitle || 'View Property')}</a>`
            : (enq.propertyTitle ? `<span>${escapeHtml(enq.propertyTitle)}</span>` : '<span style="color:var(--gray)">—</span>');

          return `
            <tr>
              <td style="white-space:nowrap;font-size:0.8rem">${escapeHtml(date)}</td>
              <td><strong>${escapeHtml(enq.name)}</strong></td>
              <td style="font-size:0.82rem">
                <div><a href="tel:${escapeHtml(enq.phone)}" style="color:var(--navy);font-weight:600">📞 ${escapeHtml(enq.phone)}</a></div>
                ${enq.email ? `<div style="color:var(--gray);font-size:0.76rem">${escapeHtml(enq.email)}</div>` : ''}
              </td>
              <td style="font-size:0.82rem">
                <div>${escapeHtml(enq.interestedIn || 'General')}</div>
                <div>${propHtml}</div>
              </td>
              <td style="max-width:240px;font-size:0.82rem;white-space:normal;line-height:1.45">${escapeHtml(enq.message || '—')}</td>
              <td>
                <select data-enq-status="${escapeHtml(enq._id)}" style="padding:0.3rem 0.5rem;border:1px solid var(--gray-light);border-radius:6px;font-size:0.8rem;background:white">
                  <option value="New" ${enq.status === 'New' ? 'selected' : ''}>New</option>
                  <option value="Contacted" ${enq.status === 'Contacted' ? 'selected' : ''}>Contacted</option>
                  <option value="Closed" ${enq.status === 'Closed' ? 'selected' : ''}>Closed</option>
                </select>
              </td>
              <td style="white-space:nowrap">
                <a href="https://wa.me/${escapeHtml(waNum)}?text=${waText}" target="_blank" class="action-btn edit" title="WhatsApp" style="text-decoration:none">💬</a>
                <a href="tel:${escapeHtml(enq.phone)}" class="action-btn star" title="Call" style="text-decoration:none">📞</a>
                <button type="button" class="action-btn delete" data-enq-delete="${escapeHtml(enq._id)}" title="Delete">🗑️</button>
              </td>
            </tr>`;
        }).join('');
      }

      if (pagEl) {
        if (data.totalPages > 1) {
          pagEl.innerHTML = `
            <button type="button" class="btn btn-sm btn-outline" data-enq-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>← Prev</button>
            <span style="font-size:0.85rem;color:var(--gray)">Page ${data.page} of ${data.totalPages}</span>
            <button type="button" class="btn btn-sm btn-outline" data-enq-page="${page + 1}" ${page >= data.totalPages ? 'disabled' : ''}>Next →</button>
          `;
        } else {
          pagEl.innerHTML = '';
        }
      }
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--danger)">Could not load enquiries.</td></tr>';
    }
  }

  async function updateEnquiryStatus(id, status) {
    try {
      const res = await fetch(`/api/enquiry/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status })
      });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        showToast(`✅ Enquiry marked as ${status}.`);
        loadNewEnquiriesBadge();
      } else {
        showToast('❌ ' + (data.message || 'Could not update status'), 'error');
      }
    } catch {
      showToast('❌ Could not update status.', 'error');
    }
  }

  function deleteEnquiry(id) {
    showConfirmDialog('Delete Enquiry?', 'Permanently delete this enquiry record? This cannot be undone.', 'Yes, Delete', async () => {
      try {
        const res = await fetch(`/api/enquiry/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: getAuthHeaders()
        });
        if (handleUnauthorized(res)) return;
        const data = await res.json();
        if (data.success) {
          showToast('🗑️ Enquiry deleted.');
          await loadEnquiries(currentEnqPage);
        } else {
          showToast('❌ ' + (data.message || 'Delete failed'), 'error');
        }
      } catch {
        showToast('❌ Could not delete enquiry.', 'error');
      }
    });
  }

  function csvSafeCell(val) {
    let str = String(val === null || val === undefined ? '' : val);
    if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
    return `"${str.replace(/"/g, '""')}"`;
  }

  async function exportEnquiriesCsv() {
    try {
      const search = (document.getElementById('enqSearchInput')?.value || '').trim();
      const status = document.getElementById('enqStatusFilter')?.value || '';
      const params = new URLSearchParams({ export: 'true' });
      if (search) params.set('search', search);
      if (status) params.set('status', status);

      const res = await fetch(`/api/enquiry?${params.toString()}`, { headers: getAuthHeaders() });
      if (handleUnauthorized(res)) return;
      const data = await res.json();
      if (!data.success) {
        showToast('❌ Could not export enquiries.', 'error');
        return;
      }

      const headers = ['Date', 'Name', 'Phone', 'Email', 'Interested In', 'Property Title', 'Message', 'Status'];
      const lines = [headers.map(csvSafeCell).join(',')];
      (data.data || []).forEach(r => {
        lines.push([
          new Date(r.createdAt).toISOString(),
          r.name,
          r.phone,
          r.email || '',
          r.interestedIn || '',
          r.propertyTitle || '',
          r.message || '',
          r.status || 'New'
        ].map(csvSafeCell).join(','));
      });

      const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `swastik-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('✅ Enquiries exported as CSV.');
    } catch {
      showToast('❌ Export failed.', 'error');
    }
  }
})();
