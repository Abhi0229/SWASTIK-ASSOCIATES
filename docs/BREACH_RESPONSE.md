# Data Breach Response Checklist

If you suspect or detect unauthorized access, accidental exposure, or a leak of personal data stored by **Swastik Associates**, follow these steps immediately:

## 1. Contain & Rotate Credentials
- [ ] **Rotate `JWT_SECRET`** (at least 32 random characters) to invalidate all active admin sessions.
- [ ] **Rotate `ADMIN_PASSWORD_HASH`** using `npm run hash-password` and update `ADMIN_USERNAME` if needed.
- [ ] **Rotate `MONGODB_URI`** database user password in MongoDB Atlas and review Atlas IP access logs.
- [ ] **Rotate `CLOUDINARY_API_SECRET`** and `SMTP_PASS` (Gmail App Password) in Vercel environment variables.
- [ ] Redeploy the application so new environment variables take effect immediately.

## 2. Assess Scope & Impact
- [ ] Identify what collections/records may have been accessed (`Enquiry`, `Feedback`, admin access logs).
- [ ] Determine how many individuals were affected and which fields (names, phone numbers, emails, messages) were exposed.
- [ ] Preserve relevant server logs, MongoDB Atlas audit logs, and Vercel deployment logs.

## 3. Notify Under India's DPDP Act, 2023 & DPDP Rules, 2025
- [ ] Notify the **Data Protection Board of India** in the prescribed manner and timeframe without undue delay upon becoming aware of a personal data breach.
- [ ] Notify **affected individuals** in clear, plain language covering: what happened, the likely impact, steps taken to mitigate risk, and how to reach the grievance contact (`swastikassociates29@gmail.com`, `9892972476`).

## 4. Document & Remediate
- [ ] Record the full timeline: discovery time, root cause, affected records, containment actions, and notifications sent.
- [ ] Patch the vulnerability and verify via `npm start` + security checks before restoring normal operations.
- [ ] Handle any user erasure requests immediately by deleting records permanently from the Admin Dashboard.
