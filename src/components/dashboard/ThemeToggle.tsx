"use client";

import { useEffect, useState } from "react";
import { Sun, Moon, Desktop, type LucideIcon } from "@/lib/icons";

/** Theme switch (WEB-144) — Light / Dark / System, persisted to localStorage. */
type Mode = "light" | "dark" | "system";

const OPTIONS: { value: Mode; label: string; Icon: LucideIcon }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Desktop },
];

function applyTheme(mode: Mode) {
  const dark =
    mode === "dark" ||
    (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export default function ThemeToggle() {
  const [mode, setMode] = useState<Mode>("system");

  useEffect(() => {
    setMode((localStorage.getItem("theme") as Mode) || "system");
  }, []);

  // Follow the OS when on "system".
  useEffect(() => {
    if (mode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mode]);

  function choose(next: Mode) {
    setMode(next);
    localStorage.setItem("theme", next);
    applyTheme(next);
  }

  return (
    <div className="inline-flex rounded-full border border-line bg-canvas p-0.5">
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          onClick={() => choose(value)}
          aria-pressed={mode === value}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
            mode === value ? "bg-paper text-ink shadow-button" : "text-muted hover:text-ink"
          }`}
        >
          <Icon className="h-4 w-4" />
          {label}
        </button>
      ))}
    </div>
  );
}
