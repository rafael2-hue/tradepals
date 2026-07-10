"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useColumnVisibility, type ColumnDef } from "@/lib/use-column-visibility";
import type { CertRow, CertType, CertStatus } from "@/lib/certificates-types";

/** Columns for the certificates table's Display control (WEB-179 / WEB-368). */
export const CERT_COLUMNS: ColumnDef[] = [
  { key: "client", label: "Client", always: true },
  { key: "type", label: "Type" },
  { key: "status", label: "Status" },
  { key: "inspection", label: "Inspection" },
];

type Ctx = {
  rows: CertRow[];
  q: string;
  setQ: (v: string) => void;
  type: CertType | "all";
  setType: (v: CertType | "all") => void;
  status: CertStatus | "all";
  setStatus: (v: CertStatus | "all") => void;
  filtered: CertRow[];
  activeFilterCount: number;
  isVisible: (key: string) => boolean;
  toggle: (key: string) => void;
  reset: () => void;
};

const CertsCtx = createContext<Ctx | null>(null);

export function useCertsFilter() {
  const c = useContext(CertsCtx);
  if (!c) throw new Error("useCertsFilter must be used inside <CertificatesFilterProvider>");
  return c;
}

/**
 * Shared certificates filter/display state (WEB-368). Lives in a provider so the
 * PageHeader's Filter / Display / Export buttons and the table below stay in sync —
 * no inline search/filter/export chrome in the content (CLAUDE.md #9/#11).
 */
export function CertificatesFilterProvider({ rows, children }: { rows: CertRow[]; children: ReactNode }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<CertType | "all">("all");
  const [status, setStatus] = useState<CertStatus | "all">("all");
  const { isVisible, toggle, reset } = useColumnVisibility("certificates", CERT_COLUMNS);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (type !== "all" && r.type !== type) return false;
      if (status !== "all" && r.status !== status) return false;
      if (
        term &&
        !r.client.toLowerCase().includes(term) &&
        !(r.address ?? "").toLowerCase().includes(term) &&
        !(r.certificateNumber ?? "").toLowerCase().includes(term)
      )
        return false;
      return true;
    });
  }, [rows, q, type, status]);

  const activeFilterCount = (type !== "all" ? 1 : 0) + (status !== "all" ? 1 : 0) + (q.trim() ? 1 : 0);

  return (
    <CertsCtx.Provider
      value={{ rows, q, setQ, type, setType, status, setStatus, filtered, activeFilterCount, isVisible, toggle, reset }}
    >
      {children}
    </CertsCtx.Provider>
  );
}
