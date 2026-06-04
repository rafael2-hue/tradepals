'use client';

import { useState } from 'react';
import type { Quote } from '@/lib/types';
import dynamic from 'next/dynamic';

// SPT-377 — Mapbox Search JS references `document` at import time, which
// crashes SSR. Load the address field client-side only.
const AddressAutocomplete = dynamic(() => import('@/components/AddressAutocomplete'), {
  ssr: false,
  loading: () => (
    <input
      type="text"
      placeholder="Property address"
      disabled
      className="w-full px-5 py-4 text-base text-slate-400 placeholder-slate-400 bg-transparent outline-none"
    />
  ),
});

type Step = 'form' | 'review' | 'booked';

type PhotoItem = { dataUrl: string; base64: string };

type Props = {
  electricianId: string;
  contactFirstName: string | null;
};

const MAX_PHOTOS = 6;
// Roughly the largest image we want to round-trip through Gemini — keep
// the request body well under a few MB. ~1.5 MB JPEG → ~2 MB base64.
const MAX_PHOTO_BYTES = 2_000_000;

function fileToBase64(file: File): Promise<PhotoItem> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] ?? '';
      resolve({ dataUrl, base64 });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function formatGBP(n: number) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0,
  }).format(n);
}

export default function QuoteFlow({ electricianId, contactFirstName }: Props) {
  const [step, setStep] = useState<Step>('form');

  // Form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  // SPT-377 — coords captured when the customer picks an address suggestion.
  const [addressLat, setAddressLat] = useState<number | null>(null);
  const [addressLng, setAddressLng] = useState<number | null>(null);
  const [addressVerified, setAddressVerified] = useState(false);
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estimate state
  const [quote, setQuote] = useState<Quote | null>(null);
  const [booking, setBooking] = useState(false);

  const handlePhotosChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const oversized = files.find((f) => f.size > MAX_PHOTO_BYTES);
    if (oversized) {
      setError(`Photos must be smaller than 2 MB each. "${oversized.name}" is too large.`);
      return;
    }
    setError(null);

    const remaining = MAX_PHOTOS - photos.length;
    const accepted = files.slice(0, remaining);
    try {
      const items = await Promise.all(accepted.map(fileToBase64));
      setPhotos((prev) => [...prev, ...items]);
    } catch {
      setError('Could not read one of the photos. Try again.');
    }
  };

  const removePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!description.trim()) {
      setError('Describe the work you need.');
      return;
    }
    // SPT-377 — require a picked (verified) address so the electrician gets the
    // exact location, not an ambiguous free-text string.
    if (!addressVerified) {
      setError('Please pick your address from the suggestions so we have the exact location.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/quote/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          electrician_id: electricianId,
          name: name.trim() || 'Customer',
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          description: description.trim(),
          photos: photos.map((p) => p.base64),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.quote) {
        setError(data?.error || 'Could not generate a quote. Please try again.');
        return;
      }
      setQuote(data.quote as Quote);
      setStep('review');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBook = async () => {
    // Hard re-entrancy guard — even with the disabled button, a quick
    // double-tap on mobile can fire onClick twice before React paints.
    if (!quote || booking || step !== 'review') return;
    setError(null);
    setBooking(true);
    try {
      const res = await fetch('/api/quote/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          electrician_id: electricianId,
          quote,
          customer_phone: phone.trim(),
          customer_email: email.trim(),
          // SPT-377 — verified coords → persisted on the job → referral-email map.
          customer_lat: addressLat,
          customer_lng: addressLng,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Could not book the job. Please try again.');
        return;
      }
      setStep('booked');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBooking(false);
    }
  };

  // ───────────────────────────────────────── booked
  if (step === 'booked') {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 py-12">
        <div className="w-72 sm:w-80 aspect-square bg-brand-500 text-white rounded-2xl shadow-2xl shadow-brand-900/30 p-8 flex flex-col items-center justify-center text-center">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 13l4 4L19 7" />
          </svg>
          <h2 className="mt-6 text-lg font-semibold">Request sent</h2>
          <p className="mt-2 text-sm text-white/80 leading-relaxed">
            You can safely close this tab. {contactFirstName || 'Your electrician'} will be in contact very soon.
          </p>
        </div>
        <p className="mt-6 text-xs text-slate-400">
          Powered by TradePals · tradepals.co
        </p>
      </div>
    );
  }

  // ───────────────────────────────────────── review
  if (step === 'review' && quote) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-6 sm:py-10 pb-32">
        <h2 className="text-2xl font-semibold text-slate-900">Your estimate</h2>
        <p className="mt-1 text-sm text-slate-500">
          AI-generated. Final price confirmed by {contactFirstName || 'your electrician'} after a site visit.
        </p>

        <div className="mt-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <p className="text-sm text-slate-500">Estimated total</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {formatGBP(quote.total_estimate_low)} – {formatGBP(quote.total_estimate_high)}
          </p>
          {quote.service_category ? (
            <span className="mt-3 inline-block text-xs font-medium text-brand-700 bg-brand-50 px-2 py-1 rounded">
              {quote.service_category}
            </span>
          ) : null}
        </div>

        <div className="mt-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wide">Job summary</h3>
          <p className="mt-2 text-slate-800 leading-relaxed">{quote.job_summary}</p>
        </div>

        {quote.line_items?.length > 0 ? (
          <div className="mt-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wide">Breakdown</h3>
            <ul className="mt-3 divide-y divide-slate-100">
              {quote.line_items.map((item, i) => (
                <li key={i} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-slate-800">{item.description}</p>
                    {item.estimated_hours ? (
                      <p className="text-xs text-slate-500 mt-0.5">
                        ~{item.estimated_hours} {item.estimated_hours === 1 ? 'hour' : 'hours'}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-slate-900 font-medium tabular-nums whitespace-nowrap">
                    {formatGBP(item.estimated_cost)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {quote.notes ? (
          <div className="mt-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wide">Notes</h3>
            <p className="mt-2 text-slate-700 leading-relaxed">{quote.notes}</p>
          </div>
        ) : null}

        {error ? (
          <p className="mt-4 text-sm text-red-600">{error}</p>
        ) : null}

        <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-slate-200 px-4 pt-3 sm:pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="max-w-2xl mx-auto flex flex-col sm:flex-row gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setStep('form')}
              disabled={booking}
              className="sm:w-1/3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-3.5 transition-colors disabled:opacity-50"
            >
              Edit details
            </button>
            <button
              type="button"
              onClick={handleBook}
              disabled={booking}
              className="flex-1 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-medium py-3.5 transition-colors disabled:opacity-50"
            >
              {booking ? 'Booking…' : 'Book this job'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ───────────────────────────────────────── form
  return (
    <>
      {submitting ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-slate-900/30 backdrop-blur-md"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="w-72 sm:w-80 aspect-square bg-brand-500 text-white rounded-2xl shadow-2xl shadow-brand-900/30 p-8 flex flex-col items-center justify-center text-center">
            <svg className="animate-spin" width="48" height="48" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.35" strokeWidth="3" />
              <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <h3 className="mt-6 text-lg font-semibold">Generating your quote</h3>
            <p className="mt-2 text-sm text-white/80 leading-relaxed">
              Our AI is reviewing the details. Usually 5–15 seconds.
            </p>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="max-w-2xl mx-auto px-4 py-6 sm:py-10 pb-32">
      <h2 className="text-2xl font-semibold text-slate-900">Describe your job</h2>
      <p className="mt-1 text-sm text-slate-500">
        We&rsquo;ll generate an instant estimate. Final price after a site visit.
      </p>

      {/* Contact card */}
      <div className="mt-6 bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
        <input
          type="text"
          inputMode="text"
          autoComplete="name"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-5 py-4 text-base text-slate-900 placeholder-slate-400 bg-transparent outline-none"
        />
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="Phone number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="w-full px-5 py-4 text-base text-slate-900 placeholder-slate-400 bg-transparent outline-none"
        />
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-5 py-4 text-base text-slate-900 placeholder-slate-400 bg-transparent outline-none"
        />
        <AddressAutocomplete
          value={address}
          placeholder="Property address — pick from the list"
          className="w-full px-5 py-4 text-base text-slate-900 placeholder-slate-400 bg-transparent outline-none"
          onChange={(v) => {
            setAddress(v);
            setAddressVerified(false);
            setAddressLat(null);
            setAddressLng(null);
          }}
          onSelect={(s) => {
            setAddress(s.address);
            setAddressLat(s.lat);
            setAddressLng(s.lng);
            setAddressVerified(true);
          }}
        />
      </div>

      {/* Photos */}
      <label className="mt-4 w-full bg-white rounded-2xl border border-slate-200 shadow-sm py-3.5 flex items-center justify-center gap-2 text-slate-700 font-medium cursor-pointer hover:bg-slate-50 transition-colors">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
        <span>{photos.length === 0 ? 'Add photos' : `Add more photos (${photos.length}/${MAX_PHOTOS})`}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/heic,image/webp"
          multiple
          onChange={handlePhotosChange}
          disabled={photos.length >= MAX_PHOTOS}
          className="sr-only"
        />
      </label>

      {photos.length > 0 ? (
        <div className="mt-3 flex gap-3 overflow-x-auto -mx-4 px-4 pb-2">
          {photos.map((p, i) => (
            <div key={i} className="relative shrink-0 w-24 h-24 rounded-xl overflow-hidden bg-slate-100 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.dataUrl} alt="" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => removePhoto(i)}
                aria-label="Remove photo"
                className="absolute top-1 right-1 w-6 h-6 rounded-full bg-slate-900/80 text-white flex items-center justify-center hover:bg-slate-900"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {/* Description */}
      <div className="mt-4 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <textarea
          rows={6}
          placeholder="E.g. 3 new kitchen sockets, wiring looks old, maybe a new consumer unit…"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-5 py-4 text-base text-slate-900 placeholder-slate-400 bg-transparent outline-none resize-none"
        />
        <p className="px-5 pb-3 text-xs text-slate-400 text-right">
          {description.length} characters
        </p>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-red-600">{error}</p>
      ) : null}

      <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-slate-200 px-4 pt-3 sm:pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto">
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-medium py-3.5 transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <svg className="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
                  <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
                Generating quote…
              </>
            ) : (
              <>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2l1.9 5.9H20l-4.95 3.6L17 17.4 12 13.8l-5 3.6 1.95-5.9L4 7.9h6.1z" />
                </svg>
                Get quote
              </>
            )}
          </button>
        </div>
      </div>
    </form>
    </>
  );
}
