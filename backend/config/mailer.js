const nodemailer = require('nodemailer');

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS && process.env.NOTIFY_EMAIL);
}

function createTransporter() {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

function formatWhatsAppReplyLink(phone, name) {
  const digits = String(phone || '').replace(/\D/g, '');
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  const text = encodeURIComponent(`Hello ${name || ''}, thank you for reaching out to Swastik Associates!`);
  return `https://wa.me/${withCountry}?text=${text}`;
}

async function sendEnquiryNotification(enquiry) {
  if (!isSmtpConfigured()) {
    return { skipped: true };
  }

  try {
    const transporter = createTransporter();
    const waLink = formatWhatsAppReplyLink(enquiry.phone, enquiry.name);
    const subject = `New Property Enquiry: ${enquiry.name}${enquiry.propertyTitle ? ` (${enquiry.propertyTitle})` : ''}`;

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden">
        <div style="background:#1B2A4A;color:#C9A84C;padding:18px 24px">
          <h2 style="margin:0;font-size:18px">Swastik Associates — New Enquiry</h2>
        </div>
        <div style="padding:20px 24px;color:#2D2D2D;line-height:1.6">
          <p><strong>Name:</strong> ${escapeHtml(enquiry.name)}</p>
          <p><strong>Phone:</strong> ${escapeHtml(enquiry.phone)}</p>
          <p><strong>Email:</strong> ${escapeHtml(enquiry.email || 'Not provided')}</p>
          <p><strong>Interested In:</strong> ${escapeHtml(enquiry.interestedIn || 'General')}</p>
          ${enquiry.propertyTitle ? `<p><strong>Property:</strong> ${escapeHtml(enquiry.propertyTitle)}</p>` : ''}
          <p><strong>Message:</strong><br/>${escapeHtml(enquiry.message || '—').replace(/\n/g, '<br/>')}</p>
          <p style="margin-top:20px">
            <a href="${escapeHtml(waLink)}" style="background:#25D366;color:#ffffff;padding:10px 16px;text-decoration:none;border-radius:6px;font-weight:bold;display:inline-block">Reply on WhatsApp</a>
          </p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"Swastik Associates Website" <${process.env.SMTP_USER}>`,
      to: process.env.NOTIFY_EMAIL,
      subject,
      html,
      text: `New Enquiry from ${enquiry.name}\nPhone: ${enquiry.phone}\nEmail: ${enquiry.email || 'N/A'}\nInterest: ${enquiry.interestedIn || 'N/A'}\nProperty: ${enquiry.propertyTitle || 'N/A'}\nMessage: ${enquiry.message || ''}\nWhatsApp: ${waLink}`
    });
    return { sent: true };
  } catch (err) {
    console.error('Enquiry email notification failed:', err.message);
    return { error: err.message };
  }
}

async function sendReviewNotification(feedback) {
  if (!isSmtpConfigured()) {
    return { skipped: true };
  }

  try {
    const transporter = createTransporter();
    const stars = '★'.repeat(Math.min(5, Math.max(1, Number(feedback.rating) || 5)));
    const subject = `New Pending Client Review from ${feedback.clientName}`;

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden">
        <div style="background:#1B2A4A;color:#C9A84C;padding:18px 24px">
          <h2 style="margin:0;font-size:18px">Swastik Associates — New Client Review (Pending Approval)</h2>
        </div>
        <div style="padding:20px 24px;color:#2D2D2D;line-height:1.6">
          <p><strong>Client Name:</strong> ${escapeHtml(feedback.clientName)}</p>
          <p><strong>Location:</strong> ${escapeHtml(feedback.location)}</p>
          <p><strong>Rating:</strong> ${escapeHtml(stars)} (${escapeHtml(feedback.rating)}/5)</p>
          <p><strong>Review:</strong><br/>"${escapeHtml(feedback.message).replace(/\n/g, '<br/>')}"</p>
          <p style="margin-top:16px;color:#6B7280;font-size:13px">Log in to the Admin Dashboard → Reviews tab to approve or delete this review.</p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"Swastik Associates Website" <${process.env.SMTP_USER}>`,
      to: process.env.NOTIFY_EMAIL,
      subject,
      html,
      text: `New Pending Review\nClient: ${feedback.clientName}\nLocation: ${feedback.location}\nRating: ${feedback.rating}/5\nReview: ${feedback.message}`
    });
    return { sent: true };
  } catch (err) {
    console.error('Review email notification failed:', err.message);
    return { error: err.message };
  }
}

module.exports = {
  isSmtpConfigured,
  sendEnquiryNotification,
  sendReviewNotification
};
