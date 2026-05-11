// SPT-206 universal search — single hook each tab root calls so the
// GlobalSearchBar always has the full data set, regardless of which
// tab is currently active. Loads jobs, certificates, outgoing
// referrals, and pending invites in parallel; refreshes on focus.

import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { loadJobs } from '../lib/storage';
import { loadEICRCertificates } from '../lib/eicr-storage';
import { listOutgoingReferrals, listPendingInvites } from '../lib/referrals';
import type { GlobalSearchSources } from '../lib/global-search';

const EMPTY: GlobalSearchSources = {
  jobs: [],
  certificates: [],
  referrals: [],
  invites: [],
};

export function useGlobalSearchSources(): GlobalSearchSources {
  const { user } = useAuth();
  const [sources, setSources] = useState<GlobalSearchSources>(EMPTY);

  const load = useCallback(async () => {
    if (!user?.id) {
      setSources(EMPTY);
      return;
    }
    const [jobs, certificates, referrals, invites] = await Promise.all([
      loadJobs(user.id),
      loadEICRCertificates(user.id),
      listOutgoingReferrals(user.id),
      listPendingInvites(user.id),
    ]);

    // Resolve referee/customer display names so search is meaningful.
    const refereeIds = Array.from(
      new Set(referrals.map((r) => r.referee_id).filter((v): v is string => !!v)),
    );
    const jobIds = Array.from(
      new Set([
        ...referrals.map((r) => r.job_id),
        ...invites.map((i) => i.job_id),
      ]),
    );
    const [refereeRes, jobRes] = await Promise.all([
      refereeIds.length
        ? supabase
            .from('electricians')
            .select('id, business_name, contact_name')
            .in('id', refereeIds)
        : Promise.resolve({ data: [] as any[] }),
      jobIds.length
        ? supabase.from('jobs').select('id, quote').in('id', jobIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);
    const refereeName = new Map<string, string>();
    for (const r of (refereeRes as any).data ?? []) {
      refereeName.set(r.id, r.business_name || r.contact_name || 'Electrician');
    }
    const customerName = new Map<string, string>();
    for (const j of (jobRes as any).data ?? []) {
      customerName.set(j.id, j.quote?.customer_name ?? 'Customer');
    }

    const referralRows = referrals.map((ref) => ({
      ref,
      refereeName: ref.referee_id
        ? refereeName.get(ref.referee_id) ?? ref.referee_email
        : ref.referee_email,
      customerName: customerName.get(ref.job_id) ?? 'Customer',
    }));
    const inviteRows = invites.map((invite) => ({
      invite,
      customerName: customerName.get(invite.job_id) ?? 'Customer',
    }));

    setSources({
      jobs,
      certificates,
      referrals: referralRows,
      invites: inviteRows,
    });
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return sources;
}
