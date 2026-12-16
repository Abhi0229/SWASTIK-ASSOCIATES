# Manual Steps Required Before Launch

Complete the items below manually using your own accounts and official business details.

---

## 1. Rotate Previously Committed Credentials (CRITICAL)
Prior to Phase 1 security hardening, hardcoded admin credentials (`Mahendra` / `Abhi@2912`) were present in git commit history (`backend/routes/auth.js`).
- [ ] Run `npm run hash-password` locally and choose a **brand-new strong password** (never reuse `Abhi@2912`).
- [ ] Set `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH` in `.env` and Vercel Environment Variables.
- [ ] Generate a strong `JWT_SECRET` (at least 32 characters):
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## 2. Configure Database & Hosting Secrets
- [ ] **MongoDB Atlas:** Create/confirm your cluster and set `MONGODB_URI` in Vercel Environment Variables.
- [ ] **CORS Origins:** Set `ALLOWED_ORIGINS` to your production URL(s), e.g. `https://swastikassociates.vercel.app` (leave empty for same-origin only).
- [ ] **Optional Distributed Rate Limiting:** If strict cross-instance rate limiting is desired on Vercel, create a free Upstash Redis database and set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.

## 3. Configure Cloudinary (Required for Property & Profile Photo Uploads)
- [ ] Create a Cloudinary account at https://cloudinary.com/.
- [ ] Copy your **Cloud Name**, **API Key**, and **API Secret** from the Cloudinary Dashboard.
- [ ] Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `.env` and Vercel.
- [ ] Keep unsigned uploads disabled — the Admin Dashboard uses signed direct uploads via `POST /api/upload/signature`.

## 4. Configure Gmail SMTP Email Alerts (Optional but Recommended)
- [ ] Enable 2-Step Verification on your Google Account (`swastikassociates29@gmail.com` or sender account).
- [ ] Generate a **16-character App Password** (Google Account → Security → App Passwords).
- [ ] Set `SMTP_USER`, `SMTP_PASS`, and `NOTIFY_EMAIL` in `.env` and Vercel.

## 5. Add Your MahaRERA Registration Number
- [ ] Log in to `/admin-login.html` → **Site Settings**.
- [ ] Enter your official **MahaRERA Agent Registration Number** (`reraAgentNumber`) and save.
- [ ] Whenever listing a RERA-registered project, enter its optional **MahaRERA Project Reg. No.** (`reraProjectNumber`) in Add/Edit Property.

## 6. Verify All Website Content & Numbers
- [ ] Review every item listed in [`CONTENT_TO_VERIFY.md`](./CONTENT_TO_VERIFY.md) — confirm phone numbers, email, working hours, localities, bio text, and default Site Settings counters (`500`, `15`, `1000`, `5`) match reality, and update any numbers via Admin Dashboard → Site Settings / About Page.
