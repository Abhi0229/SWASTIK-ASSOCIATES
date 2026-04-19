/* ============================================================
   properties.js — Shared helpers for property listing pages
   ============================================================ */

// This file is intentionally minimal — the listing logic lives
// in each page's inline <script> for clarity. This file houses
// any additional shared helpers for property pages.

// Utility: format price number as Indian locale string
function formatPrice(price) {
  if (!price) return 'Price on Request';
  if (price >= 10000000) return '₹' + (price / 10000000).toFixed(2) + ' Cr';
  if (price >= 100000)   return '₹' + (price / 100000).toFixed(0) + ' Lakh';
  return '₹' + price.toLocaleString('en-IN') + '/mo';
}
