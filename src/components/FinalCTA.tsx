import WaitlistForm from "./WaitlistForm";

export default function FinalCTA() {
  return (
    <section className="py-20 bg-brand-600 relative overflow-hidden">
      {/* Subtle pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0" style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 1px)",
          backgroundSize: "32px 32px"
        }} />
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative">
        <h2 className="text-3xl sm:text-4xl font-bold text-white">
          Stop losing leads. Stop chasing payments.
          <br />
          Start running your business properly.
        </h2>
        <p className="mt-4 text-lg text-brand-200 max-w-2xl mx-auto">
          Join the waitlist and be the first to get access when TradePals
          launches. Early members get a founding discount.
        </p>

        <div className="mt-10">
          <WaitlistForm />
        </div>

        <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-6 max-w-2xl mx-auto">
          <div className="text-center">
            <div className="text-2xl font-bold text-white">14 days</div>
            <div className="text-sm text-brand-200">Free trial</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-white">No card</div>
            <div className="text-sm text-brand-200">Required</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-white">2 months</div>
            <div className="text-sm text-brand-200">Free (annual)</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-white">Cancel</div>
            <div className="text-sm text-brand-200">Anytime</div>
          </div>
        </div>
      </div>
    </section>
  );
}
