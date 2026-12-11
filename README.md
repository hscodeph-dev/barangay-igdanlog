# Barangay Igdanlog - Phase 1

A runnable Next.js + TypeScript + Tailwind CSS foundation for the approved Barangay Igdanlog website. **Not a finished or production-ready website.** This phase contains static route placeholders; it does not claim to implement the screenshot layouts or Supabase authentication.

## Prerequisites (Windows)
Install Node.js LTS (Node >=20.9), Git and Visual Studio Code. Check in PowerShell:
```powershell
node --version
npm --version
git --version
code --version
```

## Local installation
Extract ZIP, open PowerShell in the `barangay-igdanlog` folder:
```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```
Open http://localhost:3000. In VS Code: `code .`. To stop: Ctrl+C. The empty Supabase values are intentional; Phase 1 does not use them.

## Tests to run
```powershell
npm run lint
npx tsc --noEmit
npm run build
```
Check `/`, `/about`, `/news`, `/services`, `/projects`, `/sk`, `/events`, `/gallery`, `/contact`, `/admin/login`, and `/api/health`. Health should return JSON with `status: ok`. Check 375px/mobile and desktop widths, navigation, live Philippine time, no real contact information, no admin sign-in form. **Tests must be run on your machine if not marked verified in the release notes.**

## GitHub
Create an EMPTY private repository named `barangay-igdanlog` in GitHub (do not initialize README). Then:
```powershell
git init
git branch -M main
git add .
git commit -m "feat: initialize Barangay Igdanlog phase 1"
git remote add origin https://github.com/YOUR_USERNAME/barangay-igdanlog.git
git push -u origin main
```
Replace YOUR_USERNAME with your actual GitHub username. If `Repository not found`, verify repository existence, spelling, account permissions and authentication. If `remote origin already exists`, run `git remote -v` and use `git remote set-url origin <correct-url>`.

## Supabase and Vercel plan
Phase 2: create Supabase project, store URL and publishable key in `.env.local`, run reviewed SQL migrations, enable RLS and authentication, configure email verification and account approval, bootstrap Super Admin through a trusted procedure. Never commit secrets or use a service-role key in NEXT_PUBLIC variables.
Phase 18: connect GitHub repository to Vercel, configure environment variables per environment, deploy preview branches, verify production routes and Supabase Auth redirect URLs, configure domain and monitoring, test rollback. Do not deploy admin CRUD before Phase 2 authorization and RLS are complete.

## Troubleshooting
- `node` not found: install Node.js LTS and reopen terminal.
- Port 3000 busy: stop old process or run `npm run dev -- -p 3001`.
- npm dependency issue: use Node LTS, delete `node_modules` and `package-lock.json`, run `npm install` again.
- `git push` denied: check repository permissions and GitHub credential authentication.
- Empty content: intentional until its assigned phase; do not use screenshot statistics as real data.

See `docs/` for architecture, permission matrix, reference mapping, features and roadmap.
