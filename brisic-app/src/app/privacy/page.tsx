import { CONTACT_EMAIL, LegalPage } from "@/components/legal-page";

export const metadata = { title: "Privacy Policy — Brisic", description: "How Brisic collects, uses and protects your information." };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="1 December 2026">
      <p>Brisic is a music streaming app for listeners, artists and podcasters. This policy explains what information Brisic collects, why, and the choices you have.</p>

      <section>
        <h2>Information we collect</h2>
        <ul>
          <li><b>Account details:</b> your name, email address and, if you set one, a password (stored only as a secure hash). If you sign in with Google, Apple or Facebook, we receive your name, email address and profile photo from that service.</li>
          <li><b>Profile:</b> your username, bio, profile photo and settings (such as player colour and language).</li>
          <li><b>Activity:</b> songs you play (listening history), likes, playlists, artists you follow, listening parties you join and messages you send in them, gifts you send and content you unlock.</li>
          <li><b>Payments:</b> when you buy B-Coins or Premium, the payment is handled by Paystack. We receive the payment reference, amount and status. We never see or store your full card details.</li>
          <li><b>Creator uploads:</b> if you are an invited artist or podcaster, the songs, audio, images, videos, links and text you publish.</li>
          <li><b>Technical data:</b> your IP address and basic request information, used for security and to limit abuse (for example, too many login attempts).</li>
        </ul>
      </section>

      <section>
        <h2>How we use it</h2>
        <ul>
          <li>To run Brisic: sign you in, play music, keep your library, and show creators&apos; content.</li>
          <li>To show trending charts, monthly listeners and play counts, and to recommend music.</li>
          <li>To process B-Coin and Premium purchases and record your coin balance.</li>
          <li>To send you notifications in the app and, if email is enabled, account emails such as password resets and email confirmation.</li>
          <li>To keep Brisic secure and prevent fraud and abuse.</li>
        </ul>
        <p className="mt-2">We do not sell your personal information, and we do not show third-party ads.</p>
      </section>

      <section>
        <h2>Who we share it with</h2>
        <ul>
          <li><b>Service providers</b> that run Brisic for us: hosting (Netlify), database and file storage (Neon), payments (Paystack), email (Resend), and video playback (YouTube, for videos creators share).</li>
          <li><b>Sign-in providers</b> (Google, Apple, Facebook) only when you choose to sign in with them.</li>
          <li><b>Artists</b> see totals such as plays, followers, gifts and unlocks, and the name and message on gifts you send them.</li>
          <li><b>Other listeners</b> in a listening party see your display name and the chat messages you send there.</li>
          <li>Authorities, if the law requires it.</li>
        </ul>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li>Turn on <b>Private session</b> in Settings so the songs you play are not added to your history.</li>
          <li>Clear your listening history any time in Library.</li>
          <li>Edit your profile, or remove your photo, in Profile.</li>
          <li><b>Delete your account</b> yourself in Settings. This permanently removes your profile, playlists, likes, follows, history, coins and other account data.</li>
        </ul>
      </section>

      <section>
        <h2>Security and retention</h2>
        <p>Passwords are hashed, connections are encrypted (HTTPS), and uploaded files are private and served through short-lived signed links. We keep your data while your account exists; listening history is limited to your most recent plays. Payment records may be kept as long as the law requires.</p>
      </section>

      <section>
        <h2>Children</h2>
        <p>Brisic is not meant for children under 13, and we do not knowingly collect their information.</p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>We will update this page if this policy changes. Questions or requests about your data: <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary">{CONTACT_EMAIL}</a>.</p>
      </section>
    </LegalPage>
  );
}
