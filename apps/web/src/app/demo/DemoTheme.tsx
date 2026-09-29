"use client";

import { useEffect } from "react";

/**
 * Keep the demo in step with the marketing site's day/night choice (WEB-325).
 * Same-origin localStorage is shared with the one-pager, and the `storage`
 * event fires inside the iframe the moment the footer toggle writes the key,
 * so the embedded app flips together with the page around it. Full-screen
 * visits pick the stored choice up on mount. The app's own signed-in theme
 * (WEB-144, `theme` key) is untouched.
 */
export default function DemoTheme() {
  useEffect(() => {
    const apply = () =>
      document.documentElement.classList.toggle(
        "dark",
        localStorage.getItem("marketing-theme") === "dark",
      );
    apply();
    window.addEventListener("storage", apply);
    return () => window.removeEventListener("storage", apply);
  }, []);

  return null;
}
