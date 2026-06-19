"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { CertEditFields } from "@/lib/certificates-types";

/**
 * Save the editable header + observations of a certificate (WEB-61). Writes the
 * same `eicr_certificates` columns the app reads, so a web edit shows up in the
 * app. RLS + the explicit electrician_id filter scope the write to the owner.
 * The full circuit/inspection-schedule table, scan-import and PDF are follow-ups.
 */
export async function saveCertificate(id: string, f: CertEditFields): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const t = (v: string) => (v.trim() ? v.trim() : null);
  const completed = f.status === "completed";
  const observations = f.observations
    .filter((o) => o.code || o.description.trim())
    .map((o) => ({
      code: o.code || null,
      description: o.description.trim() || null,
      location: o.location.trim() || null,
      recommendation: o.recommendation.trim() || null,
    }));

  const circuits = f.circuits
    .filter((c) => c.circuitDesignation.trim() || c.circuitNumber != null)
    .map((c) => ({
      ...c,
      circuitDesignation: c.circuitDesignation.trim(),
      typeOfWiring: c.typeOfWiring.trim(),
      referenceMethod: c.referenceMethod.trim(),
      overcurrentDevice: c.overcurrentDevice.trim(),
      conductorSizeLive: c.conductorSizeLive.trim(),
      conductorSizeCpc: c.conductorSizeCpc.trim(),
      observations: c.observations.trim(),
    }));

  const { error } = await supabase
    .from("eicr_certificates")
    .update({
      status: completed ? "completed" : "in_progress",
      completed_at: completed ? new Date().toISOString() : null,
      certificate_number: t(f.certificate_number),
      certification_body: t(f.certification_body),
      overall_condition: t(f.overall_condition),
      client_name: t(f.client_name),
      client_address: t(f.client_address),
      client_phone: t(f.client_phone),
      client_email: t(f.client_email),
      installation_address: t(f.installation_address),
      installation_description: t(f.installation_description),
      installation_occupier: t(f.installation_occupier),
      contractor_name: t(f.contractor_name),
      contractor_registration: t(f.contractor_registration),
      contractor_phone: t(f.contractor_phone),
      contractor_email: t(f.contractor_email),
      inspector_name: t(f.inspector_name),
      inspector_position: t(f.inspector_position),
      supply_type: t(f.supply_type),
      earthing_type: t(f.earthing_type),
      reason_for_inspection: t(f.reason_for_inspection),
      date_of_inspection: t(f.date_of_inspection),
      date_of_next_inspection: t(f.date_of_next_inspection),
      overall_comments: t(f.overall_comments),
      observations,
      circuits,
    })
    .eq("id", id)
    .eq("electrician_id", user.id);
  if (error) return { error: error.message };

  revalidatePath(`/dashboard/certificates/${id}`);
  revalidatePath("/dashboard/certificates");
  revalidatePath("/dashboard");
  return { error: null };
}
