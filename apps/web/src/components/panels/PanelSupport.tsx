"use client";

export default function PanelSupport() {
  return (
    <div className="max-w-[700px] mx-auto px-6 py-8">
      <h1 className="text-[24px] font-bold text-text-primary mb-8">Support</h1>

      {/* Contact Cards */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <a
          href="tel:01211234567"
          className="bg-white rounded-xl p-6 shadow-sm border border-border-light hover:border-primary hover:shadow-md transition-all text-center"
        >
          <span className="text-3xl mb-3 block">📞</span>
          <p className="text-[13px] text-text-secondary">Phone</p>
          <p className="text-[16px] font-semibold text-primary">0121 234 5678</p>
        </a>
        <a
          href="mailto:info@abcelectrical.co.uk"
          className="bg-white rounded-xl p-6 shadow-sm border border-border-light hover:border-primary hover:shadow-md transition-all text-center"
        >
          <span className="text-3xl mb-3 block">✉️</span>
          <p className="text-[13px] text-text-secondary">Email</p>
          <p className="text-[16px] font-semibold text-primary">info@abc.co.uk</p>
        </a>
      </div>

      {/* Opening Hours */}
      <div className="mb-8">
        <h2 className="text-[18px] font-semibold text-text-primary mb-4">Opening Hours</h2>
        <div className="bg-white rounded-xl shadow-sm border border-border-light overflow-hidden">
          <div className="flex justify-between p-4 border-b border-border-light">
            <span className="text-[15px] text-text-primary">Monday - Friday</span>
            <span className="text-[15px] font-semibold text-text-primary">8am - 6pm</span>
          </div>
          <div className="flex justify-between p-4 border-b border-border-light">
            <span className="text-[15px] text-text-primary">Saturday</span>
            <span className="text-[15px] font-semibold text-text-primary">9am - 1pm</span>
          </div>
          <div className="flex justify-between p-4">
            <span className="text-[15px] text-text-primary">Sunday</span>
            <span className="text-[15px] font-semibold text-text-primary">Closed</span>
          </div>
        </div>
        <div className="bg-primary-bg rounded-xl p-4 mt-4">
          <p className="text-[14px] text-primary text-center font-medium">
            🚨 Emergency? Call and leave a message anytime
          </p>
        </div>
      </div>

      {/* FAQ */}
      <div>
        <h2 className="text-[18px] font-semibold text-text-primary mb-4">Frequently Asked Questions</h2>
        <div className="bg-white rounded-xl shadow-sm border border-border-light overflow-hidden">
          <div className="p-5 border-b border-border-light">
            <h3 className="text-[15px] font-semibold text-text-primary mb-2">How quickly can you provide a quote?</h3>
            <p className="text-[14px] text-text-secondary">We aim to respond within 24 hours on working days.</p>
          </div>
          <div className="p-5 border-b border-border-light">
            <h3 className="text-[15px] font-semibold text-text-primary mb-2">What areas do you cover?</h3>
            <p className="text-[14px] text-text-secondary">Birmingham and surrounding areas (15-mile radius).</p>
          </div>
          <div className="p-5 border-b border-border-light">
            <h3 className="text-[15px] font-semibold text-text-primary mb-2">Are you NICEIC registered?</h3>
            <p className="text-[14px] text-text-secondary">Yes, we&apos;re fully registered and can self-certify all work.</p>
          </div>
          <div className="p-5">
            <h3 className="text-[15px] font-semibold text-text-primary mb-2">Do you offer payment plans?</h3>
            <p className="text-[14px] text-text-secondary">Yes, flexible payment options available for larger jobs.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
