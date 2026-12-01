import Link from "next/link";
import { CONTACT_EMAIL, LegalPage } from "@/components/legal-page";

export const metadata = { title: "Terms of Service — Brisic", description: "The rules for using Brisic." };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="1 December 2026">
      <p>These terms are an agreement between you and Brisic for using the Brisic app and website. By creating an account or using Brisic, you agree to them. Please also read our <Link href="/privacy" className="text-primary">Privacy Policy</Link>.</p>

      <section>
        <h2>Your account</h2>
        <ul>
          <li>You must give accurate details and keep your login secure. You are responsible for activity on your account.</li>
          <li>You must be at least 13 years old to use Brisic.</li>
          <li>You can delete your account at any time in Settings.</li>
        </ul>
      </section>

      <section>
        <h2>Using Brisic</h2>
        <ul>
          <li>Music, videos and podcasts on Brisic are for personal, non-commercial listening inside the app.</li>
          <li>Do not copy, download outside the app, resell or redistribute content, or try to get around how Brisic works or its security.</li>
          <li>Be respectful in listening parties and messages. No harassment, hate, spam or illegal content.</li>
        </ul>
      </section>

      <section>
        <h2>B-Coins, gifts and exclusives</h2>
        <ul>
          <li>B-Coins are in-app coins (1 B-Coin = ₦1 when bought) used to send gifts to artists and unlock exclusive content. They have no cash value and cannot be exchanged back for money.</li>
          <li>Purchases are processed by Paystack. Gifts and unlocks are final once sent.</li>
          <li>If a payment is charged but coins do not arrive, contact us and we will fix it.</li>
        </ul>
      </section>

      <section>
        <h2>Premium</h2>
        <p>Premium is paid once for the period you choose (for example 1 or 12 months) and does not renew automatically. Buying again adds more time.</p>
      </section>

      <section>
        <h2>Creators</h2>
        <ul>
          <li>Artists and podcasters join by invitation. You may only upload content you own or have the rights to publish.</li>
          <li>You keep ownership of your content. You give Brisic permission to store, stream and display it in Brisic, and to show it in playlists, charts and promotions inside the app.</li>
          <li>Merch sold through your own store link is between you and the buyer.</li>
          <li>Brisic may remove content that breaks these terms or the law, or that someone reports as infringing their rights.</li>
        </ul>
      </section>

      <section>
        <h2>Ending access</h2>
        <p>We may suspend or close accounts that break these terms. You can stop using Brisic and delete your account at any time.</p>
      </section>

      <section>
        <h2>Disclaimers</h2>
        <p>Brisic is provided “as is”. We work to keep it running and secure but cannot promise it will always be available or error-free. To the extent the law allows, Brisic is not liable for indirect losses from using the service.</p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>We may update these terms and will post the new version here. Questions: <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary">{CONTACT_EMAIL}</a>.</p>
      </section>
    </LegalPage>
  );
}
