"use client";

import { createContext, useContext, useMemo } from "react";
import {
  deriveAccess,
  type AuthCtx,
  type StaffCapability,
  type Feature,
} from "@/lib/access";

/**
 * Client-side `useAuth` for the control center (WEB-32) — the web mirror of the
 * app's AuthContext. Seeded from the server layout (which loaded the electrician
 * under their own RLS session), so every client tab + action reads the same
 * `isAdmin` / `can(capability)` / `hasFeature(feature)` the phone app uses.
 */
type AuthValue = {
  ctx: AuthCtx;
  isAdmin: boolean;
  can: (capability: StaffCapability) => boolean;
  hasFeature: (feature: Feature) => boolean;
};

const Ctx = createContext<AuthValue | undefined>(undefined);

export function AuthProvider({
  ctx,
  children,
}: {
  ctx: AuthCtx;
  children: React.ReactNode;
}) {
  const value = useMemo<AuthValue>(() => ({ ctx, ...deriveAccess(ctx) }), [ctx]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
