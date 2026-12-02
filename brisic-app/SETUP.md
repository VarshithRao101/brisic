# Brisic — production app

Next.js 16 (App Router, TypeScript, Tailwind v4) · Auth.js v5 (Google + email/password) · Prisma 6 · Neon Postgres · deployed on Netlify (one site: pages + backend).

Live: https://brisic.netlify.app

## Run it
```
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npx eslint src     # lint
```
Env files: `.env` holds `DATABASE_URL` + `DIRECT_URL`; `.env.local` holds the auth keys. Both are gitignored. See `.env.example` for every variable.

## What is built
Every prototype screen is a real, responsive page (phone → tablet → desktop sidebar layout):

| Area | Routes |
|---|---|
| Sign in | `/login`, `/signup` (email, Google, Apple, Facebook), `/forgot-password`, `/reset-password` |
| Listen | `/` Home, `/search`, `/genres`, `/genre/[id]`, `/trending`, `/stations`, `/see-all/[id]` |
| Music | `/artist/[id]`, `/album/[id]`, `/playlist/[id]`, `/player` (full player + lyrics), `/queue` |
| Library | `/library`, `/library/liked`, `/library/history`, `/library/playlists/[id]`, `/following` |
| Fans | `/artist/[id]/support`, `/gifts` (tiered gifts), `/exclusive`, `/merch`, `/coins` (Naira bundles) |
| Spotlight | `/spotlight` (artist video hub: interviews, documentaries, performances, lives), `/spotlight/[id]` |
| Party | `/party` (create or join by code), `/party/[code]` (live room: queue, votes, chat) |
| Podcasts | `/shows`, `/shows/[id]`, `/watch/[id]` |
| You | `/profile`, `/profile/edit` (photo upload), `/settings` (password, delete account), `/notifications`, `/premium`, `/info/[topic]` |
| Creators | `/apply` (become an artist), `/studio` (artists: first-time setup, overview & earnings, music, videos & live, exclusives & merch, payouts, profile; podcasters: shows & episodes) |
| Admin | `/admin` overview, `/admin/applications`, `/admin/artists`, `/admin/payouts`, `/admin/users`, `/admin/payments`, `/admin/playlists`, `/admin/parties`, `/admin/content` |
| Other | `/ai` Brisic AI, `/download` (get-the-app page), `/api/health`, `/api/party/[code]` |

**Design:** matches the prototype in `Brisic-Prototype/`: B logo header, a 4-tab bottom bar (Home, Search, Library, Profile) around a centre Brisic AI waveform button, poster covers in Bebas Neue, illustrated artist portraits. **Themes:** Green, Red, Chrome, Purple and Gold (Settings) recolour the whole app and are saved per account.

**Brisic AI button:** voice commands use the browser's speech recognition (Chrome, Edge, Safari, Android), with typing as a fallback, and return playable picks. "Identify a song" needs an audio-recognition service and says so until one is connected.

**Community Party:** real rooms stored in the database. The host creates a room and shares the code (BRS-XXXXX) or link; listeners join, add songs, vote (the top-voted song plays next), chat and see who is in the room. Phones poll `/api/party/[code]` every 3.5 s, paused while the tab is hidden. The host can skip, close the chat or end the party. Rooms end after 6 idle hours.

**Saved per user:** liked songs, playlists, followed artists, listening history (kept to the newest 500, respects Private session), settings, profile photo, B-Coin balance with a full ledger, gifts, exclusive unlocks, notifications. New accounts get 500 welcome B-Coins.

**Accounts:** Google or email + password sign-up; change password (or add one to a Google account); password reset by email; profile photo upload (resized to 256px in the browser, stored in the database, cached forever); self-serve account deletion (removes all the user's data).

**Security:** passwords hashed with bcrypt; database-backed rate limits — login (8 per email / 30 per IP per 15 min), sign-up (5 per IP per hour), password reset and change, gifts/unlocks (20 per minute), playlists, photo uploads; coin spending is atomic and checked on the server; reset links are single-use, hashed, and expire in 30 minutes; login and reset never reveal whether an email has an account.

**Player:** persistent bar on every page, queue, shuffle, seek, next/prev, lock-screen metadata, queue restored after reload.

**Get-the-app:** "Get app" banner on mobile web, "Install app" on desktop, `/download`, installable web app. Set `NEXT_PUBLIC_APK_URL` to turn on the Android download button.

## Performance
- Every page fetches the user and its own data in **one parallel round trip** (no waterfall); pages that only need the login read it from the session cookie without a database call.
- On Netlify the app always goes through Neon's **connection pooler** with a small per-instance pool, so traffic spikes cannot exhaust database connections.
- Indexed lookups for every per-user list (likes, history, notifications incl. unread count, playlists, ledger).
- **Keep-awake:** `netlify/functions/keep-warm.mjs` pings `/api/health` every 4 minutes during peak hours (08:00–17:59 UTC) so Neon does not fall asleep. Neon's free plan has a monthly compute allowance; staying awake 24/7 would use it up in about two weeks, so widen the hours only on a paid plan.

## Keys still needed (add in Netlify → Environment variables, then redeploy)
Everything below is already built; each part switches on by itself when its keys are set. /admin shows a live checklist.

| What | Variables | Until then |
|---|---|---|
| Admin access | `ADMIN_EMAILS` (your email, comma separated) | /admin is hidden |
| Song, audio, photo uploads | `NEON_S3_ENDPOINT`, `NEON_S3_REGION`, `NEON_S3_ACCESS_KEY_ID`, `NEON_S3_SECRET_ACCESS_KEY`, `NEON_S3_BUCKET` | creators can only add YouTube videos, lives and links |
| Payments (B-Coins, Premium) | `PAYSTACK_SECRET_KEY` (+ webhook URL in Paystack) | Pay buttons are disabled |
| Artist payouts by Paystack (optional) | `PAYSTACK_TRANSFERS=on` (Transfers enabled on your Paystack business) | admins pay by bank and mark paid |
| Artist share and minimum payout (optional) | `ARTIST_SHARE_PERCENT` (default 70), `PAYOUT_MIN_NAIRA` (default 5000) | defaults are used |
| Emails (password reset, email confirmation) | `RESEND_API_KEY`, `EMAIL_FROM` | "Forgot password" is hidden, no confirmation emails |
| Facebook sign-in | `AUTH_FACEBOOK_ID`, `AUTH_FACEBOOK_SECRET` | button says "being set up" |
| Apple sign-in | `AUTH_APPLE_ID`, `AUTH_APPLE_SECRET` | button says "being set up" |
| YouTube direct upload (optional) | `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN` | creators paste YouTube links |

For local testing put the same names in `brisic-app/.env.local` (gitignored).

## Brisic's own catalog (no sample content)
Everything listeners see comes from the database; there is no sample music. A screen with nothing on it yet shows a friendly empty state ("Brisic is just getting started").

**Three views**
- **Listener** (everyone): listens, follows, makes playlists, buys B-Coins and Premium, gifts artists, unlocks exclusives. Profile has nothing extra except one row: **Become a Brisic artist**.
- **Artist**: everything a listener has, plus **Open Creator Studio** on Profile and Settings.
- **Admin** (only the accounts in `ADMIN_EMAILS`, e.g. 2 emails): everything, plus **Open Admin workspace**. Admins can't apply as artists.

**The artist journey (full circle)**
1. **Apply** (`/apply`, from Profile → Become a Brisic artist): artist name, legal name, phone, country/city, genre, bio, links to their music, social links, experience, and the **payout bank account** (bank, 10-digit account number, account name; with Paystack connected the bank confirms the name). They confirm they own their music and accept the Terms. Admins get a notification.
2. **Review** (Admin → **Applications**): the admin sees everything (including the full account number) and approves or rejects with a note. The applicant is notified; a rejected applicant can edit and re-apply.
3. **Set up**: on approval the account becomes an artist, the artist page is created and the payout account from the application is saved. The first time they open the studio they finish their page (name, genre, bio, photo).
4. **Publish** (Creator Studio): songs and albums with lyrics, videos and lives, exclusives, merch, profile.
5. **Earn**: every gift and exclusive unlock credits the artist's earnings in the same database transaction as the fan's coin spend. The artist keeps `ARTIST_SHARE_PERCENT` (default **70%**) of what fans spend (1 B-Coin = ₦1). Earnings live in an `ArtistLedger` (kobo); the balance is its sum.
6. **Payout** (Studio → **Payouts**): balance, total earned, paid out, on its way, history and recent earnings. The artist asks for a payout (at least `PAYOUT_MIN_NAIRA`, default **₦5,000**); the amount is held from their balance at once. Payouts always go to the account from the application; only an admin can change it (Admin → Artists → artist → Change payout account).
7. **Pay** (Admin → **Payouts**): send the money from your bank and press **I paid it by bank** with the transfer reference, or (with `PAYSTACK_TRANSFERS=on`) **Send with Paystack**, which pays from the Paystack balance and is marked paid by the webhook. **Reject** returns the amount to the artist's balance. The artist is notified either way.
8. **Monitor** (Admin): **Overview** (to-dos, money owed to artists, Paystack balance, totals, setup checklist), **Applications**, **Artists** (each artist's catalog, earnings, payouts, ledger, payout account), **Payouts**, **Users** (every account, coins and coin history, payments, gifts), **Payments** (every Paystack checkout), **Playlists**, **Parties**, **Content** (take anything down).

Artists can't delete their account while they have unpaid earnings or a payout in progress.

**Notifications** are sent for: a new song, exclusive or live from an artist you follow; a gift or unlock you received (artists); coins added or Premium started after a payment.

- **Video playback** stays inside Brisic: YouTube embed with `playsinline=1` and `rel=0` (youtube-nocookie domain), so phones never leave the app and no outside channels are suggested.
- **Uploaded files** go straight from the phone to storage with a signed upload link, and play through `/api/media/...`, which checks the user is signed in (and, for exclusives, that they unlocked it) and redirects to a short-lived signed link.

### File storage (Neon Object Storage), one-time setup
1. Neon Console → the Brisic project → branch **production** → **Object storage** → **New bucket**, name `brisic-media`, access **private**.
2. **Connect** → **Storage** → **Parameters only**: copy the endpoint, region, access key id and secret.
3. Netlify → Environment variables: add `NEON_S3_ENDPOINT`, `NEON_S3_REGION`, `NEON_S3_ACCESS_KEY_ID`, `NEON_S3_SECRET_ACCESS_KEY`, `NEON_S3_BUCKET=brisic-media` (mark the two keys as secret). Netlify reserves the `AWS_*` names, so don't use those.
4. Allow uploads from the website (CORS), once: put the same values in `.env` and run `node --env-file=.env scripts/setup-storage.mjs`.
5. Redeploy. /admin shows "Neon storage connected".

### YouTube direct upload (later)
Already built: the creator picks a video file, the server opens a YouTube upload session on Brisic's channel with `privacyStatus: "unlisted"`, and the phone sends the file straight to YouTube. To switch it on: create the Brisic YouTube channel, enable **YouTube Data API v3** in the Google Cloud project, create an OAuth client, get a refresh token for the channel owner (scope `youtube.upload`), and set `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN` in Netlify. Until Google approves the app (API audit), YouTube keeps API uploads private, so keep using pasted links for launch.

### Global Tune (if it ever arrives)
`src/lib/catalog/globaltune.ts` is still a plug-in point; set `CATALOG_PROVIDER="globaltune"` to use it. Anything it doesn't implement falls back to Brisic's own catalog.

## Paystack (B-Coin bundles)
Built: **Premium (Individual)** is paid once with Paystack in Naira for 1 or 12 months (no automatic renewal; buying again adds time; Duo, Family and Student say "coming soon"). The Coins page opens a Paystack checkout (card, bank transfer, USSD, mobile money) for the chosen bundle (₦100 to ₦250,000, 1 B-Coin = ₦1). Coins are added only after the server confirms the payment with Paystack's verify API, once per payment, from either the return page (`/api/paystack/callback`) or the webhook (`/api/paystack/webhook`, signature checked). Every checkout is stored in the `Payment` table.

To switch it on: Paystack Dashboard → Settings → **API Keys & Webhooks** → copy the **secret key** into Netlify as `PAYSTACK_SECRET_KEY` (mark it secret) and set the **Webhook URL** to `https://brisic.netlify.app/api/paystack/webhook`. Use the test key (`sk_test_…`) first; the page then says "Test mode" and Paystack's test cards work. Swap in the live key (`sk_live_…`) after Paystack approves the business. Merch is bought through each artist's own store link for now.

## Sign in with Apple and Facebook
The login and sign-up pages show Google, Apple and Facebook. Apple and Facebook start working when their keys are in Netlify:
- **Facebook:** developers.facebook.com → create an app → add **Facebook Login** → valid redirect URI `https://brisic.netlify.app/api/auth/callback/facebook` → set `AUTH_FACEBOOK_ID` (App ID) and `AUTH_FACEBOOK_SECRET` (App secret).
- **Apple:** needs an Apple Developer account (paid). Create a **Services ID** with Sign in with Apple, domain `brisic.netlify.app`, return URL `https://brisic.netlify.app/api/auth/callback/apple`, and a Sign in with Apple **key**. Set `AUTH_APPLE_ID` (the Services ID) and `AUTH_APPLE_SECRET` (the client-secret JWT made from the key; it expires every 6 months, so regenerate it).
Until then those buttons say the option is being set up.

## Offline listening (Premium)
Premium members can choose **Save for offline** in any song's menu. The song is downloaded once into the phone's browser storage and plays from there with no data, including from **Library → Saved for offline** (`/offline`), which opens even with no connection (the service worker `public/sw.js` keeps it). Saved songs are removed if Premium ends. The player uses the saved copy automatically.

## Settings that work
Player colour, home style, **Fade between songs**, **Load the next song early**, **Autoplay similar music** (continues with songs of the same artist/genre when the queue ends), notification choices (**New releases**, **Gifts**) and **Private session**. Options Brisic can't honour yet (audio quality levels, data saver, languages, volume normalising) were removed rather than shown as fake switches.

## Turning on password-reset emails
Create a free account at resend.com, verify a domain, then add `RESEND_API_KEY` and `EMAIL_FROM` (e.g. `Brisic <noreply@yourdomain.com>`) to Netlify's environment variables and redeploy. Until then "Forgot password?" is hidden on the live site.

## Not live yet
- **Song uploads in production:** need the Neon storage bucket (see above). YouTube videos and lives work without it.
- **Payments:** B-Coin bundles and Premium go live with `PAYSTACK_SECRET_KEY` (above). Merch checkout inside Brisic is not built (artists link their own store).
- **Smarter AI recommendations and song recognition:** Brisic AI matches genres, moods and names from the catalog; recognising a song playing nearby needs a recognition service.
- **Android app (APK):** the installable web app covers home screen, lock-screen controls and offline saves; a Play Store app is separate work.

## Deploy (Netlify)
`netlify.toml` at the repo root sets the base directory (`brisic-app`), Node 22, the build command (`npm run build:deploy`, which also applies database migrations), the Next.js runtime plugin and the secret-scan exceptions. Every push to `main` on `VarshithRao101/brisic` redeploys.

Netlify environment variables: `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_URL=https://brisic.netlify.app`, `AUTH_TRUST_HOST=true`, plus the keys in "Keys still needed" above. `CATALOG_PROVIDER` is no longer needed (remove it or leave it as anything except `globaltune`).

Google Cloud → Google Auth Platform → Clients → "Brisic Web" has `https://brisic.netlify.app` (origin) and `https://brisic.netlify.app/api/auth/callback/google` (redirect). Google login is in Testing mode: add testers under Audience → Test users, or publish the app.

## Database
Neon project `shy-resonance-92964381` (AWS US East). Migrations live in `prisma/migrations` and are applied on every deploy. To add one, edit `schema.prisma`, then generate SQL without a shadow database:
```
npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations/<timestamp>_<name>/migration.sql
npx prisma migrate deploy
```
Never point a shadow database at this database: it gets wiped.
