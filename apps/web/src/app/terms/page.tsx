import type { Metadata } from "next";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = {
  title: "Terms of Service | TradePals",
};

export default function Terms() {
  return (
    <main className="max-w-[700px] mx-auto px-5 sm:px-6 py-16 sm:py-24">
      <a href="/" className="text-[14px] text-gray-400 hover:text-gray-900 transition-colors">&larr; Back to home</a>
      <h1 className="text-[32px] sm:text-[40px] font-bold text-gray-900 tracking-tight mt-8">Terms of Service</h1>
      <p className="text-[13px] text-gray-400 mt-2">Last updated: {COMPANY.termsUpdated}</p>

      <div className="mt-10 space-y-8 text-[15px] text-gray-600 leading-relaxed">
        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">About these terms</h2>
          <p>
            These Terms of Service (&ldquo;Terms&rdquo;) are an agreement between you and {COMPANY.legalName}
            (&ldquo;TradePals&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) governing your use of the TradePals app and
            website. By creating an account or using TradePals, you agree to these Terms. If you don&rsquo;t agree, please
            don&rsquo;t use TradePals.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">What TradePals is</h2>
          <p>
            TradePals is a software tool that helps tradespeople produce quotes, invoices and certificates and pass leads.
            TradePals is a platform — when a tradesperson does work for a customer, the contract for that work is directly
            between the tradesperson and the customer. We are not a party to it, we do not carry out the work, and we are
            not responsible for the quality, safety or legality of work carried out.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Eligibility &amp; your account</h2>
          <p>
            You must be at least 18 and able to enter into a binding contract. You are responsible for your account, for
            keeping your login secure, and for all activity under it. Please provide accurate information and keep it up to
            date. We may remove or suspend accounts that appear fraudulent or abusive.
          </p>
        </section>

        <section>
          {/* Packages since 30 September 2026 (lib/packages.ts). DRAFT wording — to be
              reviewed by the founder / a solicitor before charging customers. */}
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Packages &amp; billing</h2>
          <p>
            TradePals is offered as monthly packages. The package you choose sets what you can use and, where it
            applies, how many certificates you can create each calendar month. Prices are shown on our pricing page and
            exclude VAT, which is added where it applies.
          </p>
          <p className="mt-3">
            Packages are billed monthly in advance through Stripe and renew automatically until you cancel. You can
            change or cancel your package at any time from Settings, Plan &amp; payments; a cancellation takes effect at
            the end of the month you have paid for, and we don&rsquo;t refund part months. Certificate allowances reset at
            the start of each calendar month and unused certificates don&rsquo;t carry over.
          </p>
          <p className="mt-3">
            Prices may change. We&rsquo;ll give you at least 30 days&rsquo; notice by email before a change applies to you,
            and you can cancel before it does. Separately, a commission applies to invoices paid through the app (see
            &ldquo;Invoice payments &amp; commission&rdquo; below).
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Invoice payments &amp; commission</h2>
          <p>
            TradePals lets a tradesperson collect payment for their invoices from their customers via Stripe. Payments and
            payouts are handled through Stripe (including Stripe Connect). We deduct a flat platform commission of 3.9% of
            each successfully paid invoice; the remainder settles directly in the tradesperson&rsquo;s connected account. We do
            not hold customer deposits, and we are not a bank or payment institution — Stripe is the payment processor, and
            your use of payments is also subject to Stripe&rsquo;s terms.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">AI-generated estimates</h2>
          <p>
            Quotes produced with TradePals&rsquo; AI are indicative estimates based on the information and media provided.
            They are not binding quotes and are not professional advice. The tradesperson is responsible for reviewing and
            setting the final price; customers should treat AI estimates as a starting point, not a contract.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Certificates</h2>
          <p>
            TradePals provides tools to help qualified tradespeople prepare and complete certificates (for example,
            electrical certificates to BS 7671). TradePals does not certify work and is not a competent person. The
            tradesperson is solely responsible for the accuracy, completeness, competence and legal validity of any
            certificate they issue.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Acceptable use</h2>
          <p>You agree not to misuse TradePals. In particular, you must not:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>use it for any unlawful, fraudulent or infringing purpose;</li>
            <li>upload content you don&rsquo;t have the right to use;</li>
            <li>attempt to break, overload, or reverse-engineer the service; or</li>
            <li>use it to issue false certificates or invoices.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Customer data</h2>
          <p>
            If you input or upload another person&rsquo;s data (for example, your customer&rsquo;s contact details or photos
            of their property), you confirm that you have the right to do so and a lawful basis to share it with us for the
            processing described in our Privacy Policy.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Intellectual property</h2>
          <p>
            TradePals and its content, software, branding and designs are owned by us or our licensors. We grant you a
            limited, non-exclusive, non-transferable licence to use the app for your business while these Terms apply. The
            documents you generate — your quotes, invoices and certificates — are yours.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Third-party services</h2>
          <p>
            TradePals relies on third parties (such as Apple, Stripe, Google and Supabase) and can integrate with services
            you choose to connect (such as FreeAgent, Xero or QuickBooks). Your use of those services is subject to their own
            terms, and we are not responsible for them.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Disclaimers</h2>
          <p>
            TradePals is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. To the extent permitted by law, we
            disclaim implied warranties and do not guarantee that the service will be uninterrupted or error-free, or that AI
            outputs will be accurate.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Limitation of liability</h2>
          <p>
            To the extent permitted by law, we are not liable for indirect or consequential loss, or for loss of profit, data
            or goodwill, or for losses arising from AI estimates, work carried out by a tradesperson, or third-party
            services. Our total liability to you in any 12-month period is limited to the greater of the fees you paid us in
            that period or £100. Nothing in these Terms limits liability that cannot be excluded by law (such as liability
            for death or personal injury caused by negligence, or for fraud). If you are a consumer, your statutory rights
            are not affected.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Indemnity</h2>
          <p>
            You agree to indemnify us against claims, losses and costs arising from your misuse of TradePals, your breach of
            these Terms, or the work you carry out for your customers.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Suspension &amp; termination</h2>
          <p>
            You can stop using TradePals and delete your account at any time. We may suspend or end your access if you breach
            these Terms or where necessary to protect the service or other users.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Changes to these terms</h2>
          <p>
            We may update the service and these Terms as the product develops. We&rsquo;ll post changes on this page with an
            updated date. Continued use of TradePals after changes are posted means you accept the updated Terms.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Governing law</h2>
          <p>
            These Terms are governed by the laws of {COMPANY.governingLaw}, and the courts of {COMPANY.governingLaw} have
            jurisdiction. If you are a consumer, you may also benefit from mandatory protections under the law of the country
            where you live.
          </p>
        </section>

        <section>
          <h2 className="text-[18px] font-semibold text-gray-900 mb-3">Contact</h2>
          <p>Questions about these Terms? Email us at {COMPANY.contactEmail}.</p>
        </section>
      </div>
    </main>
  );
}
