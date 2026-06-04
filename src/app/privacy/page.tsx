import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | TradePals",
};

export default function Privacy() {
  return (
    <main className="max-w-[700px] mx-auto px-5 sm:px-6 py-16 sm:py-24">
      <a href="/" className="text-[14px] text-gray-400 hover:text-gray-900 transition-colors">&larr; Back to home</a>
      <h1 className="text-[32px] sm:text-[40px] font-bold text-gray-900 tracking-tight mt-8">Privacy Policy</h1>
      <p className="text-[13px] text-gray-400 mt-2">Last updated: February 2026</p>

      <div className="mt-10 space-y-8 text-[15px] text-gray-600 leading-relaxed">
        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Who we are</h2>
          <p>TradePals is operated by Rafael Vazquez. If you have any questions about this policy, you can contact us at info@cearth.co.</p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">What we collect</h2>
          <p>When you join our waitlist, we collect:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>Your email address</li>
            <li>Your IP address (for security purposes)</li>
            <li>The date and time you signed up</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">How we use your data</h2>
          <p>We use your email address to:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>Confirm your place on the waitlist</li>
            <li>Notify you when TradePals is ready to use</li>
            <li>Send occasional updates about the product (you can unsubscribe at any time)</li>
          </ul>
          <p className="mt-3">We use your IP address solely to prevent abuse and duplicate signups. We do not use it for tracking or advertising.</p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Who we share it with</h2>
          <p>We use Resend to send emails. Your email address is shared with them for delivery purposes only. We do not sell, rent, or share your data with anyone else.</p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">How we store your data</h2>
          <p>Your data is stored securely and encrypted in transit. We retain your information for as long as you remain on the waitlist or as a customer. You can request deletion at any time by emailing us.</p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Your rights</h2>
          <p>Under UK GDPR, you have the right to:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>Access the data we hold about you</li>
            <li>Request correction of inaccurate data</li>
            <li>Request deletion of your data</li>
            <li>Withdraw consent at any time</li>
          </ul>
          <p className="mt-3">To exercise any of these rights, email us at info@cearth.co.</p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Cookies</h2>
          <p>We do not use cookies or third-party tracking on this website.</p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Changes to this policy</h2>
          <p>We may update this policy from time to time. Any changes will be posted on this page with an updated date.</p>
        </section>
      </div>
    </main>
  );
}
