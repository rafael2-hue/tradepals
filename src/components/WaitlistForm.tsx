"use client";

import { useState } from "react";

export default function WaitlistForm() {
  const [email, setEmail] = useState("");
  const [trade, setTrade] = useState("");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");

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

  if (status === "success") {
    return (
      <div className="max-w-md mx-auto bg-green-50 border border-green-200 rounded-xl p-6 text-center">
        <svg
          className="w-10 h-10 text-green-500 mx-auto mb-3"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <p className="text-green-800 font-semibold">You&rsquo;re on the list!</p>
        <p className="text-green-600 text-sm mt-1">
          We&rsquo;ll be in touch when SitePilot is ready for you.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-lg mx-auto">
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          className="flex-1 px-4 py-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 placeholder:text-slate-400"
        />
        <select
          value={trade}
          onChange={(e) => setTrade(e.target.value)}
          className="px-4 py-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 text-slate-600 bg-white"
        >
          <option value="">Your trade</option>
          <option value="electrician">Electrician</option>
          <option value="plumber">Plumber</option>
          <option value="hvac">HVAC / Heating Engineer</option>
          <option value="gas">Gas Engineer</option>
          <option value="multi">Multi-trade</option>
          <option value="other">Other</option>
        </select>
        <button
          type="submit"
          disabled={status === "loading"}
          className="px-6 py-3 bg-brand-600 text-white text-sm font-semibold rounded-lg hover:bg-brand-700 transition-colors shadow-sm disabled:opacity-60 whitespace-nowrap"
        >
          {status === "loading" ? "Joining..." : "Join Waitlist"}
        </button>
      </div>
      {status === "error" && (
        <p className="mt-2 text-red-600 text-sm">
          Something went wrong. Please try again.
        </p>
      )}
    </form>
  );
}
