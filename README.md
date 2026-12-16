# 🏠 Swastik Associates — Real Estate Website

Full-stack real estate website for **Swastik Associates**, Mumbai (Mahendra Yadav).  
Built with Node.js, Express, MongoDB Atlas (Mongoose), Cloudinary direct uploads, Nodemailer, and a Vanilla HTML/CSS/JS frontend deployed on Vercel.

---

## Features
- **Property Discovery:** Server-side paginated listings (12/page), debounced keyword search, multi-filter bar (type, category, locality, max price), sorting, and URL deep-linking.
- **Property Details:** Image gallery, specs, amenities, locality Google Map embed, Web Share / WhatsApp / Copy Link sharing, visible reference ID, MahaRERA agent & project numbers, and similar listings.
- **Leads & Reviews:** DPDP-compliant enquiry and review forms with consent tracking, honeypot + time-to-submit spam protection, and instant Gmail SMTP email + WhatsApp links.
- **Admin Dashboard:** JWT-protected SPA for managing properties (Cloudinary direct upload with client-side resize & progress bars), enquiries (filter, search, pagination, status updates, CSV export), client review moderation, About profile + circular photo cropper, and Site Settings (homepage counters + MahaRERA registration number).
- **Security & Compliance:** Bcrypt admin auth, Helmet strict CSP, CORS allowlist, per-route rate limiting, `express-validator` input validation, `express-mongo-sanitize`, XSS escaping, DPDP Privacy Policy (`privacy.html`), Terms & Disclaimer (`disclaimer.html`), and breach checklist (`docs/BREACH_RESPONSE.md`).

---

## Environment Variables

Copy `.env.example` to `.env` for local development, and configure all required variables in Vercel Project Settings for production.

| Variable | Required | Purpose | Where to Get It |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes (prod) | Set to `production` on Vercel (`development` locally) | Set manually |
| `PORT` | Optional | Local server port (defaults to `5000`) | Set manually |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string | MongoDB Atlas → Database → Connect |
| `JWT_SECRET` | Yes | Signing secret for admin JWTs (min 32 chars in production) | Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `ADMIN_USERNAME` | Yes | Admin login username | Choose a secure username |
| `ADMIN_PASSWORD_HASH` | Yes | Bcrypt hash of the admin password | Run `npm run hash-password` |
| `ALLOWED_ORIGINS` | Optional | Comma-separated CORS origins (empty = same-origin only) | Your production domain(s) |
| `UPSTASH_REDIS_REST_URL` | Optional | Upstash Redis REST endpoint for distributed rate limiting | Upstash Console → Redis DB |
| `UPSTASH_REDIS_REST_TOKEN` | Optional | Upstash Redis REST token | Upstash Console → Redis DB |
| `CLOUDINARY_CLOUD_NAME` | Yes (uploads) | Cloudinary cloud name | Cloudinary Dashboard |
| `CLOUDINARY_API_KEY` | Yes (uploads) | Cloudinary API key | Cloudinary Dashboard |
| `CLOUDINARY_API_SECRET` | Yes (uploads) | Cloudinary API secret (server-side signature only) | Cloudinary Dashboard |
| `SMTP_USER` | Optional | Gmail address used to send lead/review alerts | Google Account |
| `SMTP_PASS` | Optional | Gmail App Password (16-char) | Google Account → Security → App Passwords |
| `NOTIFY_EMAIL` | Optional | Recipient email for new enquiry & review notifications | Agency email (`swastikassociates29@gmail.com`) |

> **Serverless Rate Limiting Note:** When `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are unset, `express-rate-limit` falls back to its in-memory store, which is best-effort per serverless instance on Vercel. Configure Upstash Redis for strict distributed rate limiting across cold starts.

---

## Local Setup & Scripts

```bash
npm install
cp .env.example .env
# Fill in .env (including JWT_SECRET, ADMIN_USERNAME, ADMIN_PASSWORD_HASH, MONGODB_URI)
npm start
```

| Script | Command | Description |
| :--- | :--- | :--- |
| Start server | `npm start` | Runs Express server (`backend/server.js`) |
| Dev mode | `npm run dev` | Runs server with `nodemon` |
| Hash password | `npm run hash-password` | Prompts for a password and outputs a bcrypt hash for `ADMIN_PASSWORD_HASH` |
| Seed sample data | `npm run seed` | Inserts sample properties in dev when collection is empty (`--force` to overwrite) |
| Backup database | `npm run backup` | Exports all collections to timestamped JSON files in `/backups` (gitignored) |

---

## Changing the Admin Password
1. Run `npm run hash-password` and enter your new password (minimum 8 characters).
2. Copy the printed `$2b$12$...` hash into `ADMIN_PASSWORD_HASH` in `.env` (local) and Vercel Environment Variables (production).
3. Redeploy on Vercel (and optionally rotate `JWT_SECRET` to log out existing sessions).

---

## Backup & Restore
* **Backup:** Run `npm run backup`. JSON snapshots for `properties`, `enquiries`, `feedback`, `aboutprofiles`, and `sitesettings` are saved under `backups/backup-<timestamp>/`.
* **Restore:** Using MongoDB Database Tools (`mongoimport`):
  ```bash
  mongoimport --uri="$MONGODB_URI" --collection=properties --file=backups/backup-<timestamp>/properties.json --jsonArray --drop
  mongoimport --uri="$MONGODB_URI" --collection=enquiries --file=backups/backup-<timestamp>/enquiries.json --jsonArray --drop
  mongoimport --uri="$MONGODB_URI" --collection=feedback --file=backups/backup-<timestamp>/feedback.json --jsonArray --drop
  mongoimport --uri="$MONGODB_URI" --collection=aboutprofiles --file=backups/backup-<timestamp>/aboutprofiles.json --jsonArray --drop
  mongoimport --uri="$MONGODB_URI" --collection=sitesettings --file=backups/backup-<timestamp>/sitesettings.json --jsonArray --drop
  ```

---

## Deploying to Vercel
1. Push the repository to GitHub.
2. Import the project in **Vercel** (root directory, no build command needed — `public/` is served statically and `vercel.json` routes `/api/*` and `/sitemap.xml` to `api/index.js`).
3. Add all required environment variables in **Vercel → Project Settings → Environment Variables**.
4. Deploy and test `/api/health`, `/sitemap.xml`, `/robots.txt`, and `/admin-login.html`.
