"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * The stage every marketing scene is drawn on. It is a size container, so a scene
 * is laid out in `cqw` and scales as one picture from a phone to a wide desktop.
 *
 * Motion (styles in globals.css, "Marketing scenes"): the pieces enter once, the
 * first time the scene is on screen (`data-play`), and the small loops pause while
 * it's off screen (`data-run`). `autoplay` starts at first paint, for a hero.
 * Without JS, or under reduced motion, the finished picture shows, static.
 *
 * It reads as one image to assistive tech: `label` is its alt text.
 */
export default function Scene({
  label,
  ratio = "16 / 11",
  autoplay = false,
  className,
  children,
}: {
  label: string;
  ratio?: string;
  autoplay?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [play, setPlay] = useState(autoplay);
  const [run, setRun] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setPlay(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setPlay(true);
        setRun(e.isIntersecting);
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      data-play={play ? "1" : "0"}
      data-run={run ? "1" : "0"}
      className={cn("scene relative w-full select-none [container-type:inline-size]", className)}
      style={{ aspectRatio: ratio }}
    >
      <div aria-hidden className="contents">
        {children}
      </div>
    </div>
  );
}
