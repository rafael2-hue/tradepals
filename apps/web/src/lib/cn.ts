import { clsx, type ClassValue } from "clsx";

/** Compose class names. Keep it tiny — the whole design system leans on it. */
export const cn = (...inputs: ClassValue[]) => clsx(inputs);
