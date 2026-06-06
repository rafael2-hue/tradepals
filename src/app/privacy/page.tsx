import type { Metadata } from "next";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "Privacy Policy | TradePals",
};

export default function Privacy() {
  return (
    <main className="max-w-[700px] mx-auto px-5 sm:px-6 py-16 sm:py-24">
      <a href="/" className="text-[14px] text-gray-400 hover:text-gray-900 transition-colors">&larr; Back to home</a>
      <h1 className="text-[32px] sm:text-[40px] font-bold text-gray-900 tracking-tight mt-8">Privacy Policy</h1>
      <p className="text-[13px] text-gray-400 mt-2">Last updated: {COMPANY.lastUpdated}</p>

      <div className="mt-10 space-y-8 text-[15px] text-gray-600 leading-relaxed">
        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Who we are</h2>
          <p>
            TradePals (&ldquo;TradePals&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) is a workflow app for tradespeople.
            TradePals is operated by {COMPANY.legalName}, a company registered in {COMPANY.governingLaw} (company
            number {COMPANY.companyNumber}), registered office {COMPANY.address}. We are the data controller for the
            personal data described in this policy and are registered with the UK Information Commissioner&rsquo;s Office
            (registration {COMPANY.icoNumber}). For any privacy question or request, contact us at {COMPANY.contactEmail}.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Who this policy covers</h2>
          <p>This policy explains what we collect when you:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>use the TradePals app as a tradesperson, or</li>
            <li>submit a quote request to a tradesperson through TradePals as their customer.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Information we collect</h2>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li><strong>Account &amp; profile (tradesperson):</strong> name, email, phone, business details, company logo, trade and service area, and the pricing settings you enter to train your AI.</li>
            <li><strong>Sign-in details:</strong> if you sign in with Apple, Google or Facebook, we receive basic profile information (such as name and email) from that provider.</li>
            <li><strong>Customer &amp; job information:</strong> a customer&rsquo;s name, contact details, job-site address (typed by you or the customer — we do <em>not</em> collect device GPS location), and the job description.</li>
            <li><strong>Photos &amp; voice recordings:</strong> job photos and audio you capture so the AI can produce a quote or help complete a certificate.</li>
            <li><strong>Payment information:</strong> when an invoice is paid we receive confirmation and limited details (amount, status, payment metadata) from Stripe; subscription purchases are handled by Apple. We never receive or store full card numbers.</li>
            <li><strong>Usage &amp; device data:</strong> analytics events (screens viewed, features used) and a device/analytics identifier via PostHog, plus basic technical data (app version, device type) needed to run and secure the service.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">How we use your data, and our legal bases</h2>
          <p>Under UK GDPR we rely on the following legal bases:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>To provide the app — generate quotes, invoices and certificates and manage your account (<em>performance of a contract</em>).</li>
            <li>To process invoice payments and subscriptions (<em>performance of a contract</em>).</li>
            <li>To secure the service, prevent fraud and understand how features are used (<em>legitimate interests</em>).</li>
            <li>To send service and transactional messages; product updates only where you have agreed (<em>legitimate interests / consent</em>).</li>
            <li>To meet legal and tax obligations (<em>legal obligation</em>).</li>
          </ul>
          <p className="mt-3">Where the customer self-quote flow captures the microphone or camera, we rely on the <em>consent</em> we collect before capture begins.</p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">AI processing of voice and images</h2>
          <p>
            To turn a spoken description and photos into a quote or certificate, your audio and images are sent to our AI
            sub-processors — Google (Gemini) and Deepgram — for transcription and analysis, and a result is returned to the
            app. Before the customer self-quote captures the microphone or camera, we show a notice naming these providers
            and ask for consent. We do not use this content to train our own models.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Who we share your data with</h2>
          <p>We share data only with providers that help us run TradePals, each under contract:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li><strong>Supabase</strong> — database, authentication and file storage.</li>
            <li><strong>Stripe</strong> — invoice payments and tradesperson payouts (Stripe Connect).</li>
            <li><strong>Apple</strong> — subscription billing (in-app purchases).</li>
            <li><strong>Google (Gemini)</strong> and <strong>Deepgram</strong> — AI processing of images and audio for quotes and certificates.</li>
            <li><strong>PostHog</strong> — product analytics.</li>
            <li><strong>Resend</strong> — transactional email delivery.</li>
            <li><strong>Mapbox</strong>, <strong>OpenStreetMap (Nominatim)</strong> and <strong>Photon</strong> — address autocomplete, geocoding and static maps. When you type a job or customer address, it is sent to one of these services to look up the location.</li>
            <li><strong>Expo</strong> — push notifications.</li>
            <li><strong>FreeAgent, Xero, QuickBooks</strong> — only if you choose to connect your accounting software, to sync invoices.</li>
          </ul>
          <p className="mt-3">We do not sell your personal data, and we do not share it for advertising.</p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">International transfers</h2>
          <p>
            Some of our providers are based outside the UK (for example, in the US). Where personal data is transferred
            outside the UK, we rely on appropriate safeguards such as the UK International Data Transfer Agreement / Addendum
            or the EU Standard Contractual Clauses.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">How long we keep your data</h2>
          <p>
            We keep your account and job data for as long as your account is active and as needed to provide the service and
            meet legal and tax obligations. You can delete your account at any time in the app (Settings &rarr; Delete
            Account), which permanently removes your account and associated data; some records may be retained where the law
            requires it (for example, transaction records).
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Your rights</h2>
          <p>Under UK GDPR you have the right to:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>access the personal data we hold about you;</li>
            <li>have inaccurate data corrected;</li>
            <li>have your data deleted;</li>
            <li>restrict or object to certain processing;</li>
            <li>data portability; and</li>
            <li>withdraw consent at any time.</li>
          </ul>
          <p className="mt-3">
            To exercise any of these, email {COMPANY.contactEmail} or use the in-app account-deletion option. You also have
            the right to complain to the Information Commissioner&rsquo;s Office (ico.org.uk).
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Cookies &amp; analytics</h2>
          <p>
            We use PostHog for product analytics. We do not use advertising cookies or cross-site tracking, and the app does
            not use Apple&rsquo;s advertising identifier (IDFA).
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Children</h2>
          <p>TradePals is intended for businesses and adults (18+). It is not directed at children, and we do not knowingly collect data from children.</p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Security</h2>
          <p>We protect your data with encryption in transit, access controls and reputable infrastructure providers. No system is perfectly secure, but we work hard to keep your information safe.</p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Changes to this policy</h2>
          <p>We may update this policy as the product evolves. Any changes will be posted on this page with an updated date.</p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Contact</h2>
          <p>Questions about this policy or your data? Email us at {COMPANY.contactEmail}.</p>
        </section>
      </div>
    </main>
  );
}
