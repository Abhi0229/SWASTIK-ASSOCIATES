/* ============================================================
   contact.js — Contact Page enquiry handler (CSP-safe)
   ============================================================ */

(function () {
  const formLoadedAt = Date.now();

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('contactForm');
    if (form) form.addEventListener('submit', submitContactForm);
  });

  async function submitContactForm(e) {
    e.preventDefault();
    const consentEl = document.getElementById('cConsent');
    if (consentEl && !consentEl.checked) {
      showToast('⚠️ Please agree to the Privacy Policy before submitting.', 'error');
      return;
    }

    const btn = document.getElementById('contactSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Sending…';

    const body = {
      name: document.getElementById('cName').value,
      phone: document.getElementById('cPhone').value,
      email: document.getElementById('cEmail').value,
      interestedIn: document.getElementById('cInterest').value,
      message: document.getElementById('cMessage').value,
      consent: { given: true, noticeVersion: 'v1' },
      website: document.getElementById('cWebsite').value,
      _formLoadedAt: formLoadedAt
    };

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
      const msg = `Hello Mahendra ji! I have a property enquiry.\nName: ${body.name}\nPhone: ${body.phone}\nInterested In: ${body.interestedIn}\nMessage: ${body.message}`;
      window.open(`https://wa.me/917977629263?text=${encodeURIComponent(msg)}`, '_blank');
      showToast('✅ Message sent via WhatsApp!', 'success');
    }

    btn.disabled = false;
    btn.textContent = 'Send Enquiry 🚀';
  }
})();
