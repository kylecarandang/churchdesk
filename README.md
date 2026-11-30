# ChurchDesk

**A simple, accessible, and adaptable church management and administration platform for churches and ministries of all sizes in the Philippines.**

Designed to make digital church administration accessible even to small churches with limited resources—using personal Android smartphones and a regular web browser—while providing the structure, role-based permissions, and multi-tenant isolation to support larger churches as they grow.

---

## 1. Project Overview

ChurchDesk organizes everyday church administration into clear, focused modules:

- **Church Overview Dashboard**: Displays registered member counts, upcoming events, official record counts, recent non-financial administrative updates, quick actions, and church announcements. Financial figures are **never** shown on the general dashboard.
- **Administrative**: Manages church members (search, filter, pagination), official church records (baptisms, weddings, funerals), and private administrative documents.
- **Finance (Separate & Restricted)**: Dedicated ledger for authorized pastors, administrators, and treasurers to record tithes, offerings, donations, expenses, budgets, and Philippine Peso (`₱`) summaries with strict database-level protection.
- **Operations**: Manages church events, weekly/monthly schedules, and ministry volunteer assignments.
- **Reports**: View, print, and export CSV reports per authorized module.
- **Help & Technical Support**: Built-in user guides, Android PWA installation instructions, troubleshooting checklist, and an internal support request workflow.
- **User Management & Settings**: Multi-church support, role presets (`Pastor / Administrator`, `Church Secretary`, `Church Treasurer`, `Operations Coordinator`, `Viewer`), and customizable module permissions.

There is **no AI functionality** inside the ChurchDesk application.

---

## 2. Intended Users & Purpose

ChurchDesk is built for churches, fellowships, and religious organizations of all sizes:

- **Pastors & Church Administrators**
- **Church Secretaries**
- **Church Treasurers**
- **Operations & Ministry Coordinators**
- **Authorized Church Staff & Volunteers**

Users do not need dedicated office servers, IT personnel, or advanced technical training. The interface adapts automatically between Android smartphones (bottom navigation + stacked cards), tablets (compact sidebar), and laptops/desktops (full sidebar + searchable tables).

---

## 3. Technology Stack

- **Frontend**: React 19, Vite 6, TypeScript, Tailwind CSS v4, Lucide React
- **Backend & Database**: Supabase (PostgreSQL, Supabase Auth, Row Level Security, Private Storage, Selective Realtime)
- **PWA**: `vite-plugin-pwa` (Workbox static app-shell caching; sensitive Supabase API responses are always `NetworkOnly`)
- **Hosting & CI**: GitHub + Netlify (SPA routing & security headers in `netlify.toml`)
- **Localization Defaults**: English UI (structured under `src/i18n/` for future Filipino/regional translations), Philippine Peso (`PHP ₱`), `Asia/Manila` timezone.

---

## 4. Installation Instructions

### Prerequisites

1. **Node.js 20+** and **npm** installed on your computer.
2. A free or paid **Supabase** account ([supabase.com](https://supabase.com)).
3. A **GitHub** account and **Netlify** account for online deployment.

### Install Project Dependencies

```bash
git clone <your-github-repo-url>
cd ChurchDesk
npm install
```

*(If creating a fresh repo from these files, run `npm install` inside the `ChurchDesk` folder.)*

---

## 5. Local Development Instructions

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Fill in your Supabase values in `.env` (see Section 6 & Section 9).
3. Start the local development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:5173](http://localhost:5173) in your browser.

Useful commands:
- `npm run typecheck` — runs TypeScript type checking (`tsc --noEmit`).
- `npm run build` — builds the production bundle into `dist/`.
- `npm run preview` — previews the production build locally.

---

## 6. Supabase Project Setup

1. Sign in to [supabase.com](https://supabase.com) and click **New Project**.
2. Choose a project name (e.g., `churchdesk`), set a strong database password, and select a nearby region (such as **Singapore**).
3. Once created, open **Project Settings -> Data API / API Keys** and copy:
   - **Project URL** (`https://YOUR-PROJECT-ID.supabase.co`)
   - **Publishable key** (or `anon` public key — **never** use `service_role` in frontend code)
4. Open **Authentication -> URL Configuration**:
   - Set **Site URL** to your production URL (e.g., `https://app.yourdomain.com` or `https://your-site.netlify.app`), or `http://localhost:5173` while testing locally.
   - Under **Redirect URLs**, add all URLs you will use:
     - `http://localhost:5173/**`
     - `https://your-site.netlify.app/**`
     - `https://app.yourdomain.com/**`

---

## 7. SQL Schema & Private Storage Installation

1. In your Supabase Dashboard, open **SQL Editor -> New query**.
2. Open the file [`supabase/schema.sql`](supabase/schema.sql) from this repository, copy its entire contents, paste it into the SQL Editor, and click **Run**.
3. Verify that all tables were created under **Database -> Tables**:
   - `churches`, `profiles`, `church_memberships`, `church_invitations`, `members`, `official_records`, `documents`, `financial_transactions`, `budgets`, `events`, `volunteer_assignments`, `announcements`, `support_requests`.
4. Verify under **Storage -> Buckets** that two **Private** buckets exist:
   - `church-documents` (Public: **OFF**)
   - `financial-documents` (Public: **OFF**)

---

## 8. First Church Administrator Setup

You can set up your first church and administrator in **either** of two ways:

### Option A: In-App Onboarding (Recommended)
1. Start ChurchDesk locally (`npm run dev`) or open your deployed Netlify URL.
2. Click **Create an account**, enter your name, email, and password.
3. Confirm your email if Supabase email confirmation is enabled, then sign in.
4. On the **Welcome to ChurchDesk** onboarding screen, fill in **Set Up a New Church** (Church Name, Denomination, City, Province) and click **Create Church Workspace**.
5. You are automatically assigned as the church's **Pastor / Administrator** with full permissions.

### Option B: Manual SQL Setup
If you prefer to pre-create the church from Supabase:
1. Create the administrator user under **Authentication -> Users** in Supabase.
2. Open [`supabase/first_admin_setup.sql`](supabase/first_admin_setup.sql), replace `v_admin_email` and `v_church_name` with your values, and run it in the **SQL Editor**.

### Adding More Church Staff
Once signed in as Pastor / Administrator, open **User Management** and click **Add / Invite User** to grant access to Secretaries, Treasurers, Operations Coordinators, or Viewers.

---

## 9. Environment Variable Configuration

ChurchDesk uses only two public client environment variables:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
```

- **Local development**: Save these in `.env` (which is listed in `.gitignore` and must never be committed).
- **Production (Netlify)**: Add these in **Netlify -> Site configuration -> Environment variables**.
- **Security rule**: Never place `SUPABASE_SERVICE_ROLE_KEY` in `.env`, `VITE_*` variables, or frontend code.

---

## 10. GitHub Instructions

1. Initialize Git (if not already initialized) and verify `.env` is ignored:
   ```bash
   git init
   git status
   ```
   Confirm `.env` does **not** appear in untracked files.
2. Commit the project files:
   ```bash
   git add .
   git commit -m "Initial ChurchDesk application"
   ```
3. Create a repository on GitHub, link it, and push:
   ```bash
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/churchdesk.git
   git push -u origin main
   ```

---

## 11. Netlify Deployment

[`netlify.toml`](netlify.toml) already configures the build command, publish directory, SPA fallback routing, and security headers.

1. Log in to [app.netlify.com](https://app.netlify.com) and click **Add new site -> Import an existing project**.
2. Connect your GitHub account and select your `churchdesk` repository.
3. Verify the build settings (auto-detected from `netlify.toml`):
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
4. Open **Environment variables** (or **Site configuration -> Environment variables** after creating the site) and add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
5. Click **Deploy site**.
6. Copy your live `https://....netlify.app` URL and add `https://your-site.netlify.app/**` to Supabase **Authentication -> URL Configuration -> Redirect URLs**.

---

## 12. Custom Subdomain Configuration (e.g., `app.yourdomain.com`)

1. In Netlify, go to **Domain management -> Add a domain** and enter your subdomain (e.g., `app.yourdomain.com`).
2. In your domain registrar's DNS settings (Cloudflare, Namecheap, GoDaddy, etc.), add a **CNAME** record:
   - **Type**: `CNAME`
   - **Name / Host**: `app` (or your chosen subdomain)
   - **Target / Value**: `your-site-name.netlify.app`
3. Wait for DNS propagation, then verify in Netlify that **HTTPS / Let's Encrypt SSL** is active.
4. In Supabase **Authentication -> URL Configuration**, update **Site URL** to `https://app.yourdomain.com` and add `https://app.yourdomain.com/**` to **Redirect URLs**.

---

## 13. PWA Installation on Android & Future Capacitor Portability

### Installing on Android Phones
1. Open your HTTPS ChurchDesk URL in **Google Chrome** on Android.
2. Tap the **Install ChurchDesk** button in **Help & Technical Support** or **Settings**, OR tap Chrome's **⋮ menu -> Install app / Add to Home screen**.
3. ChurchDesk opens full-screen from the phone's home screen.

### Future Android Packaging with Capacitor
The codebase uses standard Vite + React static output (`dist/`), no server-side rendering, and clean `src/lib/` service boundaries—so it can later be wrapped with Capacitor (`npx cap init` / `npx cap add android`) without rewriting the UI or database layer.

---

## 14. Troubleshooting

- **"Supabase Connection Setup Needed" screen appears**: `.env` (or Netlify environment variables) is missing `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY`. Add them and restart/redeploy.
- **Permission denied / Empty lists after signing up**: Verify `supabase/schema.sql` ran completely without errors, and confirm your user finished onboarding or claimed an invitation.
- **Document upload fails with "Bucket not found"**: Check Supabase **Storage -> Buckets** and ensure `church-documents` and `financial-documents` exist (run section 12 of `supabase/schema.sql`).
- **Password reset link redirects to an error**: Make sure your localhost and Netlify URLs are listed under Supabase **Authentication -> URL Configuration -> Redirect URLs**.

---

## 15. Known Limitations

- **No Full Offline Database Sync**: For data security and simplicity, ChurchDesk caches only static application files (HTML, CSS, JS, icons). Financial records, member lists, and private documents are never cached publicly offline. An internet connection is required to load or save church records.
- **Internal Official Records Only**: Baptism, wedding, and funeral entries are internal church registries and do not generate legally binding civil certificates.
- **Single-Currency Display**: Financial calculations and formatting default to Philippine Peso (`PHP ₱`) and `Asia/Manila` time.
- **Manual Cloud Provisioning**: Creating the Supabase project, running `supabase/schema.sql`, connecting GitHub, and deploying to Netlify require manual setup by the project owner.
