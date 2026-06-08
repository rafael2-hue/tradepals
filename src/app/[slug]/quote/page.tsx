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
  const electrician = await selectOne<Electrician>('electricians_public', { slug });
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
  const electrician = await selectOne<Electrician>('electricians_public', { slug });
  if (!electrician) notFound();

  const initial = (electrician.business_name?.[0] || 'E').toUpperCase();

  return (
    <main className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-10 border-b border-line bg-paper/85 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <Link
            href={`/${electrician.slug}`}
            aria-label="Back"
            className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-canvas hover:text-ink"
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
              className="h-9 w-9 rounded-full bg-canvas object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 text-sm font-medium text-white">
              {initial}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium text-ink">
              {electrician.business_name}
            </p>
            {electrician.service_area ? (
              <p className="truncate text-[13px] text-faint">{electrician.service_area}</p>
            ) : null}
          </div>
        </div>
      </header>

      <QuoteFlow electricianId={electrician.id} contactFirstName={electrician.contact_name?.split(' ')[0] || null} />
    </main>
  );
}
