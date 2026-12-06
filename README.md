# Still Blooming

A gentle companion app: a pug, daily goals, a mood garden and a mood chart.

## Run it on your computer
    npm install
    npm run dev

## Put it on your phone (Vercel)
1. Push this folder to a new GitHub repo.
2. In Vercel: Add New → Project → pick the repo → Deploy (it detects Vite automatically).
3. Open the Vercel link on your phone:
   - Android (Chrome): menu ⋮ → "Add to Home screen" / "Install app"
   - iPhone (Safari): Share → "Add to Home Screen"

## Turn on sync (once)
1. Create a free project at supabase.com (or reuse one).
2. SQL Editor → paste everything in `supabase.sql` → Run.
3. Authentication → Sign In / Providers → Email: turn OFF "Confirm email"
   (or leave it on and click the link in the email after creating your account).
4. Project Settings → API: copy the Project URL and the anon public key.
5. Copy `.env.example` to `.env` and paste them in. Restart `npm run dev`.
6. On Vercel: Settings → Environment Variables → add the same two, then redeploy.
7. In the app: ☰ Menu → Sync across devices → Create account. On your other devices, Sign in.

## Your data
Data is always saved on the device first, so the app works offline.
When you're signed in it syncs: a moment after each change, whenever you open the app, and every minute.
If two devices change things while offline, both sets of "done" items and journal entries are kept,
and for the mood check-in the most recent edit wins.
Only your account can read your data (row level security in supabase.sql).
☰ Menu → "Download backup" still works too.

## What's inside
- src/assets/: your art (pug poses, backgrounds, flowers, icons) as .webp files
- src/components/ui.jsx: Pug (blink, breathe, jump, hearts), Scene, bottom Sheet, Confetti
- src/screens/Today.jsx: pug, check-in sheet, daily goals, celebrations
- src/screens/Garden.jsx: one flower per day (bellflower = low, leafy = steady, sunflower = up)
- src/screens/Sky.jsx: two-sided mood chart + sleep bars
- src/screens/Journal.jsx: prompts from the pug, writing, past entries by month
- src/screens/Report.jsx: printable 30-day summary + CSV for your doctor
- src/screens/Menu.jsx: name, goals, my people, backup
- src/lib.js: dates, mood scale, pattern noticing
- src/store.jsx: saving to localStorage + running sync
- src/sync.js: Supabase client and the merge rules
- src/styles.css: all styling and animation

To swap any picture, replace the file in src/assets with the same name.

The app goes quiet (no animation or confetti, wind-down goals first) when today is logged as up,
and shows just three small goals when today is logged as heavy.
