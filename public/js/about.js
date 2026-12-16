/* ============================================================
   about.js — About Page dynamic profile loader (CSP-safe)
   ============================================================ */

document.addEventListener('DOMContentLoaded', async () => {
  const photoEl = document.getElementById('profilePhoto');
  if (photoEl && !photoEl.getAttribute('src')) {
    photoEl.src = DEFAULT_AVATAR_SVG;
  }

  try {
    const res = await fetch('/api/about');
    const data = await res.json();
    if (!data.success || !data.data) return;
    const p = data.data;

    if (p.photoUrl && photoEl) {
      const safeUrl = sanitizeImageUrl(p.photoUrl);
      if (safeUrl) photoEl.src = safeUrl;
    }
    if (p.name) document.getElementById('profileName').textContent = p.name;
    if (p.tag)  document.getElementById('profileTag').textContent  = p.tag;
    if (p.role) document.getElementById('profileRole').textContent = p.role;

    const bioText = p.bio || [p.bio1, p.bio2, p.bio3].filter(Boolean).join('\n\n');
    if (bioText) {
      const paragraphs = bioText
        .split(/\n\s*\n/)
        .map(para => para.split('\n').map(line => line.trim()).filter(Boolean).join(' '))
        .filter(Boolean);
      document.getElementById('profileBio').innerHTML = paragraphs
        .map(para => `<p>${escapeHtml(para)}</p>`)
        .join('');
    }
  } catch (e) {
    /* keep static defaults */
  }
});
