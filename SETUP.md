# MOSTECHNO Download Platform — Setup Guide

## What is included
- `index.html`: public Arabic RTL download portal.
- `admin.html`: private admin sign-in and upload/edit/delete dashboard.
- `app.js`, `admin.js`, `style.css`: site behavior and design.
- `config.js`: public Supabase project URL and anon/publishable key placeholders.
- `supabase-schema.sql`: database, storage bucket, and Row Level Security policies.

## 1. Create the Supabase backend
1. Create a project at https://supabase.com/ and save the database password securely.
2. In **SQL Editor**, run the complete contents of `supabase-schema.sql`.
3. In **Authentication → Users**, add/invite the admin user with this exact email:
   `mos3bko.technology@gmail.com`
4. Set a strong unique password. Confirm the email if Supabase requires it.
5. In **Project Settings → API** (or API Keys), copy the Project URL and the anon/public/publishable key.

The SQL policy checks the authenticated user's email against the exact admin email. Other signed-in users cannot add, edit, or delete programs or upload files. Do not change the email in the SQL unless you intend to change the admin identity.

## 2. Configure the website
Edit `config.js` and replace:
- `PASTE_YOUR_SUPABASE_PROJECT_URL` with the Supabase Project URL.
- `PASTE_YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY` with the anon/public/publishable key.

Never put a `service_role` or secret key in browser files, GitHub, or `config.js`.

## 3. Publish to GitHub Pages
Upload/replace the project files in the root of:
`https://github.com/mostechno-tech/mostechno-tech.github.io`
Keep `index.html` at repository root. Commit changes. GitHub Pages will redeploy automatically.

## 4. Use the admin dashboard
Open `https://mostechno-tech.github.io/admin.html`, sign in with the admin email and password, then add a program:
- choose category, title, version, platform, file size and description;
- select the software file; optionally select a cover image;
- choose Published or Draft;
- save.

Published items appear in the public download library. Drafts remain visible only in the admin list. The public bucket makes uploaded files downloadable by anyone; only the admin can upload/update/delete them.

## Important safety and operations
- Upload only software you own or are authorized to redistribute. Do not host pirated games, copyrighted installers without permission, cracked applications, or malware.
- PlayStation category is intended for lawful utilities, official updates and guides; it is not a piracy or DRM-circumvention section.
- Scan files for malware before publishing. Keep original publisher/source links and version information where possible.
- Current upload limit is 500 MB per file in the storage bucket. Change the limit and plan if you need larger files.
- The contact email on the public site is `mos3bko.technology@gmail.com`.
- GitHub Pages hosts the frontend only; Supabase provides authentication, database, and file storage.
