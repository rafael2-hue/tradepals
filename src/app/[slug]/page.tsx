import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { selectOne } from '@/lib/supabase';
import type { Electrician } from '@/lib/types';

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
    title: `${electrician.business_name} — Get a quote`,
    description: `Get an instant electrical quote from ${electrician.business_name}. No app install needed.`,
    robots: { index: false, follow: false },
  };
}

export default async function ElectricianLandingPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const electrician = await selectOne<Electrician>('electricians', { slug });
  if (!electrician) notFound();

  const initial = (electrician.business_name?.[0] || 'E').toUpperCase();

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
      <section className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10">
        <div className="flex flex-col items-center text-center">
          {electrician.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={electrician.logo_url}
              alt={electrician.business_name}
              className="w-20 h-20 rounded-full object-cover bg-slate-100"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-brand-500 text-white flex items-center justify-center text-3xl font-semibold">
              {initial}
            </div>
          )}

          <h1 className="mt-6 text-2xl font-semibold text-slate-900">
            {electrician.business_name}
          </h1>
          {electrician.service_area ? (
            <p className="mt-1 text-sm text-slate-500">{electrician.service_area}</p>
          ) : null}

          <p className="mt-8 text-base text-slate-600 leading-relaxed">
            Get an instant electrical quote — describe the job, add photos, and {electrician.contact_name?.split(' ')[0] || 'your electrician'} will be in touch.
          </p>

          <Link
            href={`/${electrician.slug}/quote`}
            className="mt-8 w-full inline-flex items-center justify-center rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-medium py-3.5 transition-colors"
          >
            Get a quote
          </Link>

          <p className="mt-6 text-xs text-slate-400">
            Powered by TradePals · tradepals.co
          </p>
        </div>
      </section>
    </main>
  );
}
