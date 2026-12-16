# Content to Verify

Please review and confirm every factual claim, contact detail, and default statistic below before launching to production.

## 1. Regulatory & MahaRERA Registration
- **MahaRERA Agent Registration Number** (`reraAgentNumber` defaults to empty `""`):
  - `backend/models/SiteSettings.js` line 8
  - Editable in **Admin Dashboard → Site Settings**. Required when advertising property in Maharashtra.
- **Per-Project MahaRERA Number** (`reraProjectNumber` optional per property):
  - `backend/models/Property.js` line 28
  - Editable per listing in **Admin Dashboard → Add / Edit Property**.

## 2. Default Homepage Statistics (Editable in Admin → Site Settings)
- `propertiesListed`: default `500` — `backend/models/SiteSettings.js` line 4
- `yearsExperience`: default `15` — `backend/models/SiteSettings.js` line 5
- `happyClients`: default `1000` — `backend/models/SiteSettings.js` line 6
- `primeLocalities`: default `5` — `backend/models/SiteSettings.js` line 7

## 3. Agency Identity, Contact Info & Working Hours
- **Business Name & Agent Name:** `Swastik Associates` / `Mahendra Yadav`
  - `backend/models/AboutProfile.js` lines 4–7
  - `public/about.html` lines 7, 9, 65, 69, 72
  - `public/index.html` lines 9, 11, 303
- **Primary Phone (`9892972476`) & WhatsApp (`7977629263`):**
  - `public/index.html` lines 260–261, 290–291, 294, 312
  - `public/contact.html` lines 7, 107, 114, 139, 178, 189
  - `public/about.html` lines 84, 151–152, 155, 169
  - `public/privacy.html` lines 83, 129, 133
  - `public/disclaimer.html` lines 99, 103
  - `backend/routes/enquiry.js` line 57
- **Email (`swastikassociates29@gmail.com`):**
  - `public/index.html` lines 262, 293–294
  - `public/contact.html` lines 121, 178
  - `public/about.html` lines 154–155
  - `public/privacy.html` lines 82, 129, 134
  - `public/disclaimer.html` lines 99, 104
- **Service Localities (`Andheri`, `Juhu`, `Vile Parle`, `Santacruz`, `Bandra`):**
  - `backend/models/Property.js` line 11
  - `public/index.html` lines 57, 80–84, 210, 281–285, 295
  - `public/contact.html` lines 7, 128, 177
- **Working Hours (`Monday – Saturday, 9:00 AM – 7:00 PM`):**
  - `public/index.html` lines 297–298
  - `public/contact.html` line 135

## 4. Seed Data (Dev/Staging Only)
- `backend/seed.js` lines 13–136 contains 6 sample Mumbai listings for local development/testing only.
