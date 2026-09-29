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
  const electrician = await selectOne<Electrician>('electricians_public', { slug });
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
  const electrician = await selectOne<Electrician>('electricians_public', { slug });
  if (!electrician) notFound();

  const initial = (electrician.business_name?.[0] || 'E').toUpperCase();

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12">
      <section className="w-full max-w-md rounded-[26px] border border-line bg-paper p-8 shadow-soft sm:p-10">
        <div className="flex flex-col items-center text-center">
          {electrician.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={electrician.logo_url}
              alt={electrician.business_name}
              className="h-20 w-20 rounded-full bg-canvas object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-500 text-3xl font-medium text-white shadow-soft">
              {initial}
            </div>
          )}

          <h1 className="mt-6 text-[28px] font-medium tracking-[-0.02em] text-ink">
            {electrician.business_name}
          </h1>
          {electrician.service_area ? (
            <p className="mt-1.5 text-[15px] text-faint">{electrician.service_area}</p>
          ) : null}

          <p className="mt-8 text-[16px] leading-relaxed text-muted">
            Get an instant electrical quote. Describe the job, add photos, and{' '}
            {electrician.contact_name?.split(' ')[0] || 'your electrician'} will be in touch.
          </p>

          <Link
            href={`/${electrician.slug}/quote`}
            className="mt-8 inline-flex h-[52px] w-full items-center justify-center rounded-full bg-brand-500 text-[16px] font-medium tracking-tight text-white shadow-soft transition-colors duration-200 ease-out hover:bg-brand-600"
          >
            Get a quote
          </Link>

          <p className="mt-6 text-[13px] text-faint">
            Powered by TradePals · tradepals.co
          </p>
        </div>
      </section>
    </main>
  );
}
