"use client";

import { useState } from "react";

interface WaitlistFormProps {
  variant?: "hero" | "default" | "cta";
}

export default function WaitlistForm({ variant = "default" }: WaitlistFormProps) {
  const [email, setEmail] = useState("");
  const [trade, setTrade] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;

    setStatus("loading");

    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, trade }),
      });

      if (res.ok) {
        setStatus("success");
        setEmail("");
        setTrade("");
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }

  const isHero = variant === "hero";
  const isCta = variant === "cta";
  const isDark = isHero || isCta;

  if (status === "success") {
    return (
      <div className={`rounded-xl p-5 text-center ${isDark ? "bg-white/10 border border-white/20" : "bg-accent-green/10 border border-accent-green/20"}`}>
        <svg className={`w-8 h-8 mx-auto mb-2 ${isDark ? "text-accent-green" : "text-accent-green"}`} fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p className={`font-semibold ${isDark ? "text-white" : "text-charcoal-900"}`}>
          You&rsquo;re on the list!
        </p>
        <p className={`text-sm mt-1 ${isDark ? "text-white/60" : "text-charcoal-500"}`}>
          We&rsquo;ll be in touch when TradePals is ready.
        </p>
      </div>
    );
  }

  if (isHero) {
    return (
      <form onSubmit={handleSubmit} className="w-full max-w-md">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            className="flex-1 px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-transparent"
          />
          <button
            type="submit"
            disabled={status === "loading"}
            className="px-6 py-3 bg-brand-500 text-white text-sm font-semibold rounded-lg hover:bg-brand-400 transition-all shadow-sm hover:shadow-lg disabled:opacity-60 whitespace-nowrap"
          >
            {status === "loading" ? "Joining..." : "Join waitlist"}
          </button>
        </div>
        <select
          value={trade}
          onChange={(e) => setTrade(e.target.value)}
          className="mt-2.5 w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white/60 focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-transparent"
        >
          <option value="">Select your trade (optional)</option>
          <option value="electrician">Electrician</option>
          <option value="plumber">Plumber</option>
          <option value="hvac">HVAC / Heating Engineer</option>
          <option value="gas">Gas Engineer</option>
          <option value="multi">Multi-trade</option>
          <option value="other">Other</option>
        </select>
        {status === "error" && (
          <p className="mt-2 text-accent-red text-sm">Something went wrong. Please try again.</p>
        )}
      </form>
    );
  }

  if (isCta) {
    return (
      <form onSubmit={handleSubmit} className="w-full max-w-lg mx-auto">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            className="flex-1 px-4 py-3.5 bg-white/10 border border-white/20 rounded-lg text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-white/30 focus:border-transparent"
          />
          <select
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            className="px-4 py-3.5 bg-white/10 border border-white/20 rounded-lg text-sm text-white/60 focus:outline-none focus:ring-2 focus:ring-white/30 focus:border-transparent"
          >
            <option value="">Your trade</option>
            <option value="electrician">Electrician</option>
            <option value="plumber">Plumber</option>
            <option value="hvac">HVAC / Heating</option>
            <option value="gas">Gas Engineer</option>
            <option value="multi">Multi-trade</option>
            <option value="other">Other</option>
          </select>
          <button
            type="submit"
            disabled={status === "loading"}
            className="px-8 py-3.5 bg-white text-brand-700 text-sm font-semibold rounded-lg hover:bg-brand-50 transition-all shadow-sm disabled:opacity-60 whitespace-nowrap"
          >
            {status === "loading" ? "Joining..." : "Join waitlist"}
          </button>
        </div>
        {status === "error" && (
          <p className="mt-2 text-accent-red text-sm">Something went wrong. Please try again.</p>
        )}
      </form>
    );
  }

  // Default variant
  return (
    <form onSubmit={handleSubmit} className="w-full max-w-lg mx-auto">
      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          className="flex-1 px-4 py-3 border border-charcoal-200 rounded-lg text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
        />
        <select
          value={trade}
          onChange={(e) => setTrade(e.target.value)}
          className="px-4 py-3 border border-charcoal-200 rounded-lg text-sm text-charcoal-600 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 bg-white"
        >
          <option value="">Your trade</option>
          <option value="electrician">Electrician</option>
          <option value="plumber">Plumber</option>
          <option value="hvac">HVAC / Heating</option>
          <option value="gas">Gas Engineer</option>
          <option value="multi">Multi-trade</option>
          <option value="other">Other</option>
        </select>
        <button
          type="submit"
          disabled={status === "loading"}
          className="px-6 py-3 bg-brand-500 text-white text-sm font-semibold rounded-lg hover:bg-brand-600 transition-colors shadow-sm disabled:opacity-60 whitespace-nowrap"
        >
          {status === "loading" ? "Joining..." : "Join waitlist"}
        </button>
      </div>
      {status === "error" && (
        <p className="mt-2 text-accent-red text-sm">Something went wrong. Please try again.</p>
      )}
    </form>
  );
}
