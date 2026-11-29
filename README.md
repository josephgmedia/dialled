# Dialled

Coffee bags, editable filter recipes, brew timing and a personal brew journal.

## Local development

Use Node 24, run `npm ci`, then `npm run dev`.
`npm test` checks recipe deadlines, stream easing, draft recovery, backup validation
and safe public configuration. `npm run build` creates `dist/` for Vercel.

## Deployment

The Vercel project is `dialled` in `josephgmedias-projects`.
The rollout source is kept on `rollout-v4` while the existing GitHub Pages
prototype remains on `main`. Do not replace that prototype until migration is verified.

The frontend works locally without cloud configuration. Cloud accounts require:

1. A free Supabase project with `supabase/migrations/001_library.sql` applied once.
2. Google sign-in enabled in Supabase, with the production origin allowed as a redirect.
3. `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` set in Vercel, followed by a deployment.

Only the publishable key is exposed through `/api/config`. Service-role and secret
keys are rejected. Photos use a private bucket and short-lived signed URLs.
Library writes check both the authenticated owner and the expected revision,
so an account change or concurrent write cannot silently replace another copy.

## Verification before calling cloud rollout complete

- Confirm Google sign-in and sign-out on the production origin.
- Verify two separate accounts cannot read or change each other's rows or photos.
- Verify saving and reloading a collection, including its photo.
- Verify a second device receives the same collection and concurrent writes show a conflict.
- Export a self-contained backup from the GitHub Pages prototype and import it
  in the new app. Browser-local storage does not move automatically between origins.

Cloud syncing is not an independent backup. Retain downloadable exports and arrange
off-site database/photo backups before treating the app as the sole copy of valuable data.
