import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { selectOne } from '@/lib/supabase';
import type { Electrician } from '@/lib/types';
import QuoteFlow from './QuoteFlow';

type Params = { slug: string };

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const electrician = await selectOne<Electrician>('electricians', { slug });
  if (!electrician) {
    return { title: 'Not found — TradePals', robots: { index: false } };
  }
  return {
    title: `Get a quote — ${electrician.business_name}`,
    robots: { index: false, follow: false },
  };
}

export default async function QuotePage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const electrician = await selectOne<Electrician>('electricians', { slug });
  if (!electrician) notFound();

  const initial = (electrician.business_name?.[0] || 'E').toUpperCase();

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link
            href={`/${electrician.slug}`}
            aria-label="Back"
            className="w-10 h-10 -ml-2 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </Link>
          {electrician.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={electrician.logo_url}
              alt=""
              className="w-9 h-9 rounded-full object-cover bg-slate-100"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-brand-500 text-white flex items-center justify-center text-sm font-semibold">
              {initial}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">
              {electrician.business_name}
            </p>
            {electrician.service_area ? (
              <p className="text-xs text-slate-500 truncate">{electrician.service_area}</p>
            ) : null}
          </div>
        </div>
      </header>

      <QuoteFlow electricianId={electrician.id} contactFirstName={electrician.contact_name?.split(' ')[0] || null} />
    </main>
  );
}
