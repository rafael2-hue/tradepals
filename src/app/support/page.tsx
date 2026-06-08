import type { Metadata } from "next";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "Support | TradePals",
  description:
    "Get help with TradePals. Contact our support team, manage your subscription, or learn how to quote, invoice and certify.",
};

export default function Support() {
  const email = COMPANY.contactEmail;

  return (
    <main className="max-w-[700px] mx-auto px-5 sm:px-6 py-16 sm:py-24">
      <a href="/" className="text-[14px] text-gray-400 hover:text-gray-900 transition-colors">&larr; Back to home</a>
      <h1 className="text-[32px] sm:text-[40px] font-bold text-gray-900 tracking-tight mt-8">Support</h1>
      <p className="text-[15px] text-gray-600 mt-3 leading-relaxed">
        Need a hand? We are here to help you get the most out of TradePals.
      </p>

      {/* Primary contact — kept prominent so it is the first thing reviewers and users see. */}
      <div className="mt-10 rounded-2xl border border-gray-200 bg-gray-50 p-6 sm:p-8">
        <h2 className="text-[18px] font-semibold text-gray-900">Contact us</h2>
        <p className="text-[15px] text-gray-600 mt-2 leading-relaxed">
          Email our team and we will get back to you, usually within one business day.
        </p>
        <a
          href={`mailto:${email}`}
          className="inline-flex items-center justify-center mt-4 rounded-full bg-brand-500 hover:bg-brand-600 text-white text-[15px] font-medium px-6 py-3 transition-colors"
        >
          {email}
        </a>
      </div>

      <div className="mt-12 space-y-8 text-[15px] text-gray-600 leading-relaxed">
        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Subscriptions and billing</h2>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>TradePals offers two plans, Core and Grow, with a free trial to start.</li>
            <li>Subscriptions are billed through your Apple Account and renew automatically unless cancelled at least 24 hours before the end of the period.</li>
            <li>To manage, change or cancel your plan, open the Settings app on your iPhone, tap your name, then Subscriptions, and choose TradePals.</li>
            <li>Restore a purchase from inside the app under Settings if a plan is not showing after reinstalling.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Getting started</h2>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li><strong>Quotes:</strong> share your quote link and customers describe the job themselves. Every lead lands in your app, priced and ready.</li>
            <li><strong>Invoices:</strong> create an invoice in seconds and take card payment on the spot.</li>
            <li><strong>Certificates:</strong> complete an EICR on site and export a compliant report before you leave.</li>
            <li><strong>Pass and Earn:</strong> pass on a job you cannot take and earn a commission when the customer pays.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Manage your account</h2>
          <p>
            You can update your business details, payment setup and accounting connections from Settings inside the app.
            To delete your account and associated data, go to Settings, then Delete Account.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Privacy and terms</h2>
          <p>
            Read our{" "}
            <a href="/privacy" className="text-brand-600 hover:text-brand-700 underline underline-offset-2">Privacy Policy</a>{" "}
            and{" "}
            <a href="/terms" className="text-brand-600 hover:text-brand-700 underline underline-offset-2">Terms of Use</a>.
            For any privacy request, email{" "}
            <a href={`mailto:${email}`} className="text-brand-600 hover:text-brand-700 underline underline-offset-2">{email}</a>.
          </p>
        </section>
      </div>
    </main>
  );
}
