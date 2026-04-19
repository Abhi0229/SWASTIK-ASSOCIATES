/* ============================================================
   admin.js — Admin dashboard logic
   All onclick-called functions are on window so inline HTML
   onclick attributes can always find them.
   ============================================================ */

const API   = '/api/properties';
const token = localStorage.getItem('swastik_token');
// NOTE: No default Content-Type header — we use FormData (multipart) for
// property requests, which requires the browser to set it automatically.
const authBearer = { 'Authorization': `Bearer ${token}` };

let allProps      = [];
let editKeptImages = []; // images to keep during edit (existing ones not removed)

// ── Init ──
document.addEventListener('DOMContentLoaded', () => {
  loadStats();
  loadPropertiesTable();
  loadPendingBadge(); // show red badge if there are pending reviews

  const modal = document.getElementById('editModal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) window.closeModal();
    });
  }

  // Drag-and-drop on Add form upload zone
  setupDragDrop('pUploadZone', 'pImagesInput', 'pImagePreviews');
});


// ── Tab Switching (global) ──
window.showTab = function(tab) {
  const tabs   = {
    dashboard: 'tabDashboard',
    add:       'tabAdd',
    all:       'tabAll',
    reviews:   'tabReviews',
    about:     'tabAbout',
    settings:  'tabSettings'
  };
  const navIds = {
    dashboard: 'navDashboard',
    add:       'navAdd',
    all:       'navAll',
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

  if (tab === 'all')      loadPropertiesTable();
  if (tab === 'reviews')  loadReviews();
  if (tab === 'about')    loadAboutProfile();
  if (tab === 'settings') loadSettings();
};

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
          <button class="btn btn-gold btn-sm" onclick="showTab('add')" style="margin-left:1rem">Add one now</button>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = allProps.map(p => {
    const rawSrc = (p.images && p.images.length) ? p.images[0] : '';
    // Local uploads don't need query params; Unsplash URLs get size hints
    const img = rawSrc
      ? (rawSrc.startsWith('/uploads')
          ? rawSrc
          : rawSrc + (rawSrc.includes('?') ? '&' : '?') + 'w=100&h=75&fit=crop&auto=format')
      : 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=100&auto=format&fit=crop';

    const statusColor = {
      Available: 'var(--success)',
      Sold:      'var(--danger)',
      Rented:    'var(--warning)'
    }[p.status] || 'var(--gray)';

    return `
      <tr data-prop-id="${p._id}">
        <td>
          <img src="${img}" alt="" class="table-img"
            onerror="this.src='https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=100&auto=format&fit=crop'" />
        </td>
        <td><strong style="font-size:0.85rem;color:var(--navy)">${p.title}</strong></td>
        <td>${p.locality}</td>
        <td>${p.type}</td>
        <td>${p.category}</td>
        <td style="font-weight:600;color:var(--gold-dark)">${p.priceLabel}</td>
        <td><span style="color:${statusColor};font-weight:600;font-size:0.82rem">${p.status}</span></td>
        <td style="text-align:center">${p.featured ? '⭐' : '—'}</td>
        <td>
          <button class="action-btn edit"   onclick="openEditModal('${p._id}')"               title="Edit">✏️</button>
          <button class="action-btn star"   onclick="toggleFeatured('${p._id}', ${p.featured})" title="Toggle Featured">⭐</button>
          <button class="action-btn delete" onclick="confirmDelete('${p._id}')"                title="Delete">🗑️ Delete</button>
        </td>
      </tr>
    `;
  }).join('');
}

// ── Image Upload Helpers ──

// Drag-and-drop setup for an upload zone
function setupDragDrop(zoneId, inputId, previewId) {
  const zone = document.getElementById(zoneId);
  if (!zone) return;
  zone.addEventListener('dragover',  (e) => { e.preventDefault(); zone.classList.add('dragover'); });
  zone.addEventListener('dragleave', ()  => zone.classList.remove('dragover'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('dragover');
    const input = document.getElementById(inputId);
    if (input && e.dataTransfer.files.length) {
      // Merge dropped files into the input (DataTransfer trick)
      const dt = new DataTransfer();
      for (const f of e.dataTransfer.files) dt.items.add(f);
      input.files = dt.files;
      input.dispatchEvent(new Event('change'));
    }
  });
}

// Build a preview thumbnail with a remove button; returns HTML string
function buildPreviewItem(src, key, removeFn) {
  return `
    <div class="img-preview-item" id="prev_${key}">
      <img src="${src}" alt="" onerror="this.parentElement.style.display='none'" />
      <button type="button" class="img-preview-remove" onclick="${removeFn}" title="Remove">✕</button>
    </div>`;
}

// Called when files are chosen in the Add Property form
window.previewAddImages = function(input) {
  const grid = document.getElementById('pImagePreviews');
  if (!grid) return;
  grid.innerHTML = '';
  for (let i = 0; i < input.files.length; i++) {
    const url = URL.createObjectURL(input.files[i]);
    grid.insertAdjacentHTML('beforeend',
      buildPreviewItem(url, 'add_' + i, `removeAddPreview(${i})`));
  }
};

window.removeAddPreview = function(index) {
  const input = document.getElementById('pImagesInput');
  const dt    = new DataTransfer();
  for (let i = 0; i < input.files.length; i++) {
    if (i !== index) dt.items.add(input.files[i]);
  }
  input.files = dt.files;
  // Re-render all previews
  window.previewAddImages(input);
};

// Called when extra files are chosen in the Edit modal
window.previewEditNewImages = function(input) {
  const grid = document.getElementById('eNewImagePreviews');
  if (!grid) return;
  grid.innerHTML = '';
  for (let i = 0; i < input.files.length; i++) {
    const url = URL.createObjectURL(input.files[i]);
    grid.insertAdjacentHTML('beforeend',
      buildPreviewItem(url, 'enew_' + i, `removeEditNewPreview(${i})`));
  }
};

window.removeEditNewPreview = function(index) {
  const input = document.getElementById('eImagesInput');
  const dt    = new DataTransfer();
  for (let i = 0; i < input.files.length; i++) {
    if (i !== index) dt.items.add(input.files[i]);
  }
  input.files = dt.files;
  window.previewEditNewImages(input);
};

// Remove an existing image from editKeptImages
window.removeEditKeptImage = function(index) {
  editKeptImages[index] = null; // mark as removed
  const el = document.getElementById(`eKept_${index}`);
  if (el) el.remove();
};

// Render current (existing) images in the edit modal
function renderEditCurrentImages(images) {
  const grid = document.getElementById('eCurrentImages');
  if (!grid) return;
  grid.innerHTML = '';
  if (!images || !images.length) {
    grid.innerHTML = '<p style="font-size:0.82rem;color:var(--gray);margin-bottom:0.5rem">No images yet.</p>';
    return;
  }
  images.forEach((src, i) => {
    const displaySrc = src.startsWith('/uploads')
      ? src
      : src + (src.includes('?') ? '&' : '?') + 'w=200&auto=format&fit=crop';
    grid.insertAdjacentHTML('beforeend',
      buildPreviewItem(displaySrc, '', `removeEditKeptImage(${i})`).replace('id="prev_"', `id="eKept_${i}"`));
  });
}

// ── Add Property (global) ──
window.submitProperty = async function(e) {
  e.preventDefault();
  const btn = document.getElementById('addSubmitBtn');
  btn.disabled    = true;
  btn.textContent = 'Uploading…';

  const fileInput = document.getElementById('pImagesInput');
  if (!fileInput.files.length) {
    showToast('⚠️ Please select at least one image.', 'error');
    btn.disabled    = false;
    btn.textContent = 'Add Property';
    return;
  }

  const formData = new FormData();
  formData.append('title',       document.getElementById('pTitle').value);
  formData.append('priceLabel',  document.getElementById('pPriceLabel').value);
  formData.append('price',       document.getElementById('pPrice').value);
  formData.append('area',        document.getElementById('pArea').value);
  formData.append('locality',    document.getElementById('pLocality').value);
  formData.append('type',        document.getElementById('pType').value);
  formData.append('category',    document.getElementById('pCategory').value);
  formData.append('bhk',         document.getElementById('pBhk').value);
  formData.append('furnishing',  document.getElementById('pFurnishing').value);
  formData.append('status',      document.getElementById('pStatus').value);
  formData.append('description', document.getElementById('pDescription').value);
  formData.append('parking',     document.getElementById('pParking').checked);
  formData.append('featured',    document.getElementById('pFeatured').checked);
  formData.append('amenities',   document.getElementById('pAmenities').value);

  for (const file of fileInput.files) {
    formData.append('images', file);
  }

  try {
    const res  = await fetch(API, { method: 'POST', headers: authBearer, body: formData });
    const data = await res.json();
    if (data.success) {
      showToast('✅ Property added successfully!');
      document.getElementById('addPropertyForm').reset();
      document.getElementById('pImagePreviews').innerHTML = '';
      window.showTab('all');
      await loadStats();
    } else {
      showToast('❌ ' + (data.message || 'Failed to add property'), 'error');
    }
  } catch (err) {
    showToast('❌ Server error. Is the backend running?', 'error');
    console.error(err);
  }

  btn.disabled    = false;
  btn.textContent = 'Add Property';
};

// ── Open Edit Modal (global) ──
window.openEditModal = function(id) {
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

  // Populate kept-images tracker and render thumbnails
  editKeptImages = [...(p.images || [])];
  renderEditCurrentImages(editKeptImages);

  // Clear new-file input and its previews
  const eImagesInput = document.getElementById('eImagesInput');
  if (eImagesInput) eImagesInput.value = '';
  const eNewPrev = document.getElementById('eNewImagePreviews');
  if (eNewPrev) eNewPrev.innerHTML = '';

  document.getElementById('editModal').classList.add('active');
};

// ── Close Modal (global) ──
window.closeModal = function() {
  const modal = document.getElementById('editModal');
  if (modal) modal.classList.remove('active');
};

// ── Update Property (global) ──
window.updateProperty = async function(e) {
  e.preventDefault();
  const btn = document.getElementById('editSubmitBtn');
  btn.disabled    = true;
  btn.textContent = 'Saving…';

  const id        = document.getElementById('ePropId').value;
  const keptImages = editKeptImages.filter(Boolean); // remove nulls (removed images)
  const formData   = new FormData();

  formData.append('title',          document.getElementById('eTitle').value);
  formData.append('priceLabel',     document.getElementById('ePriceLabel').value);
  formData.append('price',          document.getElementById('ePrice').value);
  formData.append('area',           document.getElementById('eArea').value);
  formData.append('locality',       document.getElementById('eLocality').value);
  formData.append('type',           document.getElementById('eType').value);
  formData.append('category',       document.getElementById('eCategory').value);
  formData.append('status',         document.getElementById('eStatus').value);
  formData.append('bhk',            document.getElementById('eBhk').value);
  formData.append('furnishing',     document.getElementById('eFurnishing').value);
  formData.append('description',    document.getElementById('eDescription').value);
  formData.append('parking',        document.getElementById('eParking').checked);
  formData.append('featured',       document.getElementById('eFeatured').checked);
  formData.append('amenities',      document.getElementById('eAmenities').value);
  formData.append('existingImages', JSON.stringify(keptImages));

  const eImagesInput = document.getElementById('eImagesInput');
  if (eImagesInput) {
    for (const file of eImagesInput.files) formData.append('images', file);
  }

  try {
    const res  = await fetch(`${API}/${id}`, { method: 'PUT', headers: authBearer, body: formData });
    const data = await res.json();
    if (data.success) {
      showToast('✅ Property updated successfully!');
      window.closeModal();
      await loadPropertiesTable();
      await loadStats();
    } else {
      showToast('❌ ' + (data.message || 'Update failed'), 'error');
    }
  } catch (err) {
    showToast('❌ Server error.', 'error');
    console.error(err);
  }

  btn.disabled    = false;
  btn.textContent = 'Save Changes';
};

// ── Custom Confirm Dialog ──
function showConfirmDialog(message, onConfirm) {
  const existing = document.getElementById('swastikConfirmDialog');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'swastikConfirmDialog';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px)';

  overlay.innerHTML = `
    <div style="background:white;border-radius:16px;padding:2rem 2.5rem;max-width:420px;width:90%;box-shadow:0 25px 60px rgba(0,0,0,0.25);text-align:center">
      <div style="font-size:2.5rem;margin-bottom:1rem">🗑️</div>
      <h3 style="color:#1B2A4A;font-family:'Playfair Display',serif;margin-bottom:0.75rem;font-size:1.2rem">Delete Property?</h3>
      <p style="color:#555;font-size:0.9rem;line-height:1.6;margin-bottom:1.75rem">${message}</p>
      <div style="display:flex;gap:1rem;justify-content:center">
        <button id="confirmCancelBtn" style="padding:0.65rem 1.5rem;border:2px solid #e5e7eb;border-radius:8px;background:white;color:#555;font-weight:600;cursor:pointer;font-size:0.9rem">Cancel</button>
        <button id="confirmDeleteBtn" style="padding:0.65rem 1.5rem;border:none;border-radius:8px;background:#EF4444;color:white;font-weight:600;cursor:pointer;font-size:0.9rem">Yes, Delete</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  document.getElementById('confirmDeleteBtn').onclick = () => { overlay.remove(); onConfirm(); };
  document.getElementById('confirmCancelBtn').onclick = () => overlay.remove();
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
}

// ── Confirm then Delete (global) ──
window.confirmDelete = function(id) {
  const p     = allProps.find(x => x._id === id);
  const title = p ? p.title : 'this property';
  showConfirmDialog(
    `You are about to permanently delete:<br/><strong style="color:#1B2A4A">${title}</strong><br/><br/>This action cannot be undone.`,
    () => doDelete(id)
  );
};

async function doDelete(id) {
  try {
    const res  = await fetch(`${API}/${id}`, { method: 'DELETE', headers: authBearer });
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

// ── Toggle Featured (global) ──
window.toggleFeatured = async function(id, currentFeatured) {
  try {
    const formData = new FormData();
    formData.append('featured', String(!currentFeatured));
    // existingImages: keep what we know from allProps
    const p = allProps.find(x => x._id === id);
    formData.append('existingImages', JSON.stringify(p ? (p.images || []) : []));

    const res  = await fetch(`${API}/${id}`, { method: 'PUT', headers: authBearer, body: formData });
    const data = await res.json();
    if (data.success) {
      showToast(data.data.featured ? '⭐ Marked as Featured!' : 'Removed from Featured.');
      await loadPropertiesTable();
      await loadStats();
    }
  } catch (err) {
    showToast('❌ Could not update.', 'error');
  }
};

// ── Logout (global) ──
window.logout = function() {
  showConfirmDialog('Are you sure you want to <strong>logout</strong>?', () => {
    localStorage.removeItem('swastik_token');
    window.location.href = 'admin-login.html';
  });
};

// ── Toast ──
function showToast(msg, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type !== 'success' ? type : ''}`;
  toast.innerHTML = `<span class="toast-msg">${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

/* ============================================================
   SITE SETTINGS
   ============================================================ */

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
    }
  } catch (err) {
    showToast('❌ Could not load settings.', 'error');
  }
}

window.saveSettings = async function(e) {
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
    };
    const res  = await fetch('/api/settings', {
      method: 'PUT',
      headers: { ...authBearer, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (data.success) {
      showToast('✅ Settings saved! Homepage stats updated.');
    } else {
      showToast('❌ ' + data.message, 'error');
    }
  } catch (err) {
    showToast('❌ Could not save settings.', 'error');
  }
  btn.disabled = false;
  btn.textContent = '💾 Save Settings';
};


/* ============================================================
   REVIEWS (Client Feedback Moderation)
   ============================================================ */

// Helper: render a single review card
function renderReviewCard(r, isPending) {
  const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
  const initials = r.clientName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const date = new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  return `
    <div style="display:flex;align-items:flex-start;gap:1rem;padding:1.25rem;border:1px solid var(--gray-light);border-radius:var(--radius);margin-bottom:1rem;background:var(--warm-white)">
      <div style="width:44px;height:44px;border-radius:50%;background:var(--navy);color:white;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:0.85rem;flex-shrink:0">${initials}</div>
      <div style="flex:1;min-width:0">
        <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.2rem">
          <strong style="color:var(--navy)">${r.clientName}</strong>
          <span style="font-size:0.76rem;color:var(--gray)">${r.location}</span>
          <span style="color:#f59e0b;font-size:0.85rem">${stars}</span>
          <span style="font-size:0.73rem;color:var(--gray);margin-left:auto">${date}</span>
        </div>
        <p style="font-size:0.87rem;color:var(--charcoal);margin:0;line-height:1.65">"${r.message}"</p>
      </div>
      <div style="display:flex;flex-direction:column;gap:0.5rem;flex-shrink:0">
        ${isPending ? `<button onclick="approveReview('${r._id}')" class="btn btn-sm" style="background:#dcfce7;color:#16a34a;border:none;padding:0.3rem 0.65rem;white-space:nowrap">✅ Approve</button>` : ''}
        <button onclick="deleteReview('${r._id}')" class="btn btn-sm" style="background:#fee2e2;color:#dc2626;border:none;padding:0.3rem 0.65rem">🗑 Delete</button>
      </div>
    </div>`;
}

async function loadReviews() {
  const pendingEl  = document.getElementById('pendingReviewsList');
  const approvedEl = document.getElementById('approvedReviewsList');
  const pendingCnt = document.getElementById('pendingCount');
  const approvedCnt= document.getElementById('approvedCount');
  if (!pendingEl) return;

  pendingEl.innerHTML  = '<p style="color:var(--gray)">Loading…</p>';
  approvedEl.innerHTML = '<p style="color:var(--gray)">Loading…</p>';

  try {
    const res  = await fetch('/api/feedback', { headers: authBearer });
    const data = await res.json();
    const all  = data.data || [];

    const pending  = all.filter(r => r.status === 'pending');
    const approved = all.filter(r => r.status === 'approved');

    // Update counters + badge
    if (pendingCnt)   pendingCnt.textContent  = pending.length;
    if (approvedCnt)  approvedCnt.textContent = approved.length;
    updatePendingBadge(pending.length);

    pendingEl.innerHTML  = pending.length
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
    const res  = await fetch('/api/feedback', { headers: authBearer });
    const data = await res.json();
    const pendingCount = (data.data || []).filter(r => r.status === 'pending').length;
    updatePendingBadge(pendingCount);
  } catch {}
}

window.approveReview = async function(id) {
  try {
    const res  = await fetch(`/api/feedback/${id}/approve`, {
      method: 'PATCH',
      headers: authBearer
    });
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
};

window.deleteReview = function(id) {
  showConfirmDialog('Permanently delete this client review?', async () => {
    try {
      const res  = await fetch(`/api/feedback/${id}`, {
        method: 'DELETE',
        headers: authBearer
      });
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
};

// ════════════════════════════════════════
// ── ABOUT PAGE FUNCTIONS ─────────────────
// ════════════════════════════════════════

const DUMMY_PHOTO = 'https://ui-avatars.com/api/?name=Mahendra+Yadav&size=400&background=1B2A4A&color=C9A84C&bold=true&font-size=0.35';

// Load current about profile into the form
async function loadAboutProfile() {
  try {
    const res  = await fetch('/api/about');
    const data = await res.json();
    if (!data.success) return;
    const p = data.data;
    document.getElementById('aName').value  = p.name  || '';
    document.getElementById('aTag').value   = p.tag   || '';
    document.getElementById('aRole').value  = p.role  || '';
    
    // Consolidate old bio fields if bio is empty (migration)
    if (!p.bio && (p.bio1 || p.bio2 || p.bio3)) {
      document.getElementById('aBio').value = [p.bio1, p.bio2, p.bio3].filter(b => b).join('\n\n');
    } else {
      document.getElementById('aBio').value = p.bio || '';
    }
    document.getElementById('aboutPhotoPreview').src = p.photoUrl || DUMMY_PHOTO;
  } catch (e) {
    showToast('❌ Could not load about profile.', 'error');
  }
}

// Save text fields
window.saveAboutProfile = async function(e) {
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
    const res  = await fetch('/api/about', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('swastik_token') },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (data.success) showToast('✅ About profile saved!', 'success');
    else showToast('❌ ' + data.message, 'error');
  } catch {
    showToast('❌ Save failed.', 'error');
  }
  btn.disabled = false; btn.textContent = '💾 Save Profile';
};

// ── Photo Crop Logic ──
let _cropImg    = null;   // raw Image object
let _cropBlob   = null;   // original file blob

window.handleAboutPhotoSelect = function(e) {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { showToast('❌ File must be under 5 MB', 'error'); return; }
  _cropBlob = file;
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
  e.target.value = '';  // allow re-selecting same file
};

window.updateCrop = function() {
  if (!_cropImg) return;
  const canvas = document.getElementById('cropCanvas');
  const SIZE   = 160;
  canvas.width  = SIZE;
  canvas.height = SIZE;
  const ctx  = canvas.getContext('2d');
  const zoom = parseFloat(document.getElementById('cropZoom').value);
  const offsetX = parseFloat(document.getElementById('cropX').value);
  const offsetY = parseFloat(document.getElementById('cropY').value);

  // Draw circular clip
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

  // Update circle preview simultaneously
  document.getElementById('aboutPhotoPreview').src = canvas.toDataURL('image/jpeg', 0.92);
};

window.uploadCroppedPhoto = async function() {
  const canvas = document.getElementById('cropCanvas');
  const btn    = document.getElementById('uploadPhotoBtn');
  btn.disabled = true; btn.textContent = 'Uploading…';

  canvas.toBlob(async blob => {
    const formData = new FormData();
    formData.append('photo', blob, 'profile.jpg');
    try {
      const res  = await fetch('/api/about/photo', {
        method:  'POST',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('swastik_token') },
        body:    formData
      });
      const data = await res.json();
      if (data.success) {
        showToast('✅ Photo uploaded!', 'success');
        document.getElementById('aboutPhotoPreview').src = data.photoUrl + '?t=' + Date.now();
        cancelCrop();
      } else {
        showToast('❌ ' + data.message, 'error');
      }
    } catch {
      showToast('❌ Upload failed.', 'error');
    }
    btn.disabled = false; btn.textContent = 'Upload Photo ✓';
  }, 'image/jpeg', 0.92);
};

window.cancelCrop = function() {
  _cropImg = null; _cropBlob = null;
  document.getElementById('cropControls').style.display = 'none';
  document.getElementById('selectPhotoBtn').style.display = '';
};
