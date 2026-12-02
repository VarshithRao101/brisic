# Brisic launch checklist

Everything still needed to let real listeners and artists use Brisic, in order. The app code is finished and live on https://brisic.netlify.app (GitHub: `VarshithRao101/brisic`, branch `main`; every push redeploys). Technical details are in `SETUP.md`.

---

## Step 1: Put the keys into Netlify (do this first)

The live site has none of the keys yet, so admin, uploads and payments are off.

1. Open `brisic-app/.env.netlify` on your computer (git ignores it; never push it to GitHub). Select all and copy.
2. Go to **app.netlify.com** → the **brisic** site → **Site configuration → Environment variables**.
3. **Add a variable → Import from a .env file** → paste → tick **Contains secret values** → **Import variables**.
4. **Deploys → Trigger deploy → Deploy site**. Wait about 3 minutes.
5. In **Paystack** → **Settings → API Keys & Webhooks** → set **Webhook URL** to `https://brisic.netlify.app/api/paystack/webhook` → Save.

**Check:** sign in on the site with **brisicmusic850@gmail.com** → Profile shows **Open Admin workspace** → /admin → the **Setup** list shows ticks for Admins, Song & audio uploads, Payments, Google sign-in.

**Second admin:** in Netlify, edit `ADMIN_EMAILS` to `brisicmusic850@gmail.com,second@email.com` (comma, no spaces), then Trigger deploy. Only accounts in this list ever see Admin.

---

## Step 2: Test the whole thing live (30 minutes, before inviting anyone)

Use a second Google or email account as "the artist".

1. **Artist account:** Profile → **Become a Brisic artist** → fill the form (real bank details) → Send.
2. **Admin account:** Admin → **Applications** → open it → **Approve**.
3. **Artist account:** Profile → **Open Creator Studio** → finish **Set up your artist page** → **Music** tab → upload one song (MP3) with a cover → it appears on Home under "New on Brisic".
4. **Any account:** play the song → it should play and the seek bar should work.
5. **Admin:** Admin → **Playlists** → create a playlist in a Home shelf → add the song → it appears on Home.
6. **Money (small real payment):** listener account → **Coins** → buy the ₦100 bundle with a real card → coins arrive (and Admin → **Payments** shows "success"). If coins don't arrive, check the webhook URL from Step 1.
7. **Gift:** listener → open the artist → **Support Artist → Send a gift** (e.g. Mic, 30 coins) → artist's Studio → **Payouts** shows the earning (70% = ₦21).
8. **Payout:** the minimum payout is ₦5,000; to test now, temporarily set `PAYOUT_MIN_NAIRA=10` in Netlify + redeploy → artist asks for a payout → Admin → **Payouts** → send the money from your bank → **I paid it by bank** + reference → artist sees "Paid". Put `PAYOUT_MIN_NAIRA` back to 5000.
9. Clean up: delete the test song (Admin → Content), remove the test artist (Admin → Artists → Account; or keep it as your own test account).

If any step fails, see **Troubleshooting** below.

---

## Step 3: Your own domain (e.g. brisic.com)

Buy the domain (Namecheap, GoDaddy, Cloudflare, or Netlify itself). Then **all five** of these must change, or sign-in, uploads, emails or payments break:

1. **Netlify → Domain management → Add a domain** → follow the DNS steps → wait for HTTPS ("certificate provisioned").
2. **Netlify env variable** `AUTH_URL` → `https://yourdomain.com` → Trigger deploy.
3. **Google sign-in** → console.cloud.google.com (project **Brisic Music**, signed in as brisicmusic850@gmail.com) →
   - **Google Auth Platform → Clients → Brisic Web**: add **Authorized JavaScript origin** `https://yourdomain.com` and **Authorized redirect URI** `https://yourdomain.com/api/auth/callback/google` (keep the netlify ones too) → Save.
   - **Branding**: add `yourdomain.com` to **Authorized domains**; change home page / privacy / terms links to the new domain → Save.
4. **Uploads (storage CORS)** → on your computer, in the `brisic-app` folder, run in PowerShell:
   ```
   $env:SITE_ORIGINS="https://yourdomain.com,https://brisic.netlify.app,http://localhost:3000"; node --env-file=.env.local scripts/setup-storage.mjs
   ```
   It prints "CORS set on brisic-media for: …". Then `node --env-file=.env.local scripts/check-storage.mjs` should print six OK lines.
5. **Paystack webhook URL** → `https://yourdomain.com/api/paystack/webhook`.

Also update `CONTACT_EMAIL` in `src/components/legal-page.tsx` if you want a support address on your domain (e.g. support@yourdomain.com), then push.

---

## Step 4: Emails with Resend (password reset + email confirmation)

1. resend.com → sign up → **Domains → Add domain** (your domain) → add the DNS records it shows (at your domain provider) → wait for **Verified**.
2. **API Keys → Create** (Sending access).
3. Netlify env: `RESEND_API_KEY` = the key (secret), `EMAIL_FROM` = `Brisic <noreply@yourdomain.com>` → Trigger deploy.
4. **Check:** log out → Log in page now shows **Forgot password?** → request a reset → the email arrives. New email sign-ups get a "Confirm your email" message.

---

## Step 5: Money and accounts before launch

- **Paystack activation:** live payments only work once Paystack has approved your business (Dashboard shows "Live" / activated, with your bank account added for settlements).
- **Artist payouts** are paid by you from the bank and marked paid in Admin → Payouts. When Paystack enables **Transfers** for your business: set `PAYSTACK_TRANSFERS=on` in Netlify → "Send with Paystack" appears.
- **Revenue split:** artists keep 70% of gifts/unlocks (`ARTIST_SHARE_PERCENT`), minimum payout ₦5,000 (`PAYOUT_MIN_NAIRA`). Change in Netlify any time.
- **Plans to upgrade for real users:**
  - **Neon** (database + music files): free plan sleeps when idle and has monthly limits → upgrade to a paid plan before launch.
  - **Netlify**: free plan has a monthly function limit; busy listening parties use it fast → upgrade if usage grows (Netlify → Usage).
- **Legal:** have the Privacy Policy (`/privacy`) and Terms (`/terms`) reviewed by someone qualified, especially payouts, uploads and copyright.

---

## Step 6: Bring people in

1. **Artists:** send them your link and say: sign up → Profile → **Become a Brisic artist**. Approve them in Admin → Applications. They upload in Creator Studio.
2. **Podcasters:** they sign up; you add them in Admin → Artists → **Add a creator directly** → Podcaster.
3. **Fill Home:** once songs exist, make playlists in Admin → **Playlists** (each fills a Home shelf like Afro-pop, Love Songs…), start **featured parties** in Admin → Parties.
4. **Listeners:** share the link; on phones they can **Install** it (Get app banner / Add to Home Screen).

---

## Daily running (admins)

- **Admin → Overview**: what needs attention (applications, payouts), money owed to artists, Paystack balance.
- **Applications**: approve/reject new artists.
- **Payouts**: pay artists, then "I paid it by bank" with the reference.
- **Content**: remove anything that breaks the rules or copyright.
- **Users / Payments**: look up any account or payment when someone asks for help.

---

## Optional later

| Feature | What's needed |
|---|---|
| Facebook login | developers.facebook.com app → `AUTH_FACEBOOK_ID`, `AUTH_FACEBOOK_SECRET` (redirect `https://yourdomain.com/api/auth/callback/facebook`) |
| Apple login | paid Apple Developer account → `AUTH_APPLE_ID`, `AUTH_APPLE_SECRET` (secret expires every 6 months) |
| YouTube direct upload | Brisic YouTube channel + Google API keys `YOUTUBE_*` (creators paste links until then) |
| Not built yet | merch checkout inside Brisic, Premium Duo/Family/Student, song recognition, Play Store app, phone push notifications |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| /admin says "not found" | Your email isn't in `ADMIN_EMAILS`, or you didn't redeploy after changing it |
| Studio says "File uploads open once storage is connected" | `NEON_S3_*` missing in Netlify → import + redeploy |
| Upload fails in the browser | Storage CORS doesn't include your domain → run the command in Step 3.4 |
| Google login error "redirect_uri_mismatch" | Add the domain's redirect URI in Google (Step 3.3) and check `AUTH_URL` |
| Paid but no coins | Paystack webhook URL wrong or missing; the coins also arrive when the buyer returns to the site |
| "Forgot password" missing | `RESEND_API_KEY` / `EMAIL_FROM` not set, or domain not verified in Resend |
| Site slow on first visit | Neon database waking from sleep (free plan) → upgrade Neon |
| Song won't play | Check the file is MP3/M4A/WAV; Admin → Content to see it; re-upload |

**Where things live:** Netlify (hosting + env vars), Neon project `shy-resonance-92964381` (database + `brisic-media` bucket), Google Cloud project **Brisic Music** (Google sign-in), Paystack (payments), GitHub `VarshithRao101/brisic` (code). Push to `main` to redeploy.
