"use client";

import { useEffect, useState } from "react";

type Platform = "ios" | "android" | "desktop";

// TODO: swap in the real App Store URL once the TradePals listing is live
// (currently pre-launch — bundle id com.quotepilot.app, team 452KJ8UXA2).
const APP_STORE_URL = "https://apps.apple.com/app/tradepals/id0000000000";
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.quotepilot.app";

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

export default function InviteClient({ token }: { token: string }) {
  const [platform, setPlatform] = useState<Platform>("desktop");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPlatform(detectPlatform());
  }, []);

  // Clipboard hand-off: preserves the invite token across an App Store install.
  // Must run on a user gesture per iOS clipboard policy, so we wire it to the
  // CTA click rather than on mount.
  const handleStoreClick = async (storeUrl: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
    } catch {
      // Clipboard write failed (permissions, non-secure context, etc.) —
      // the store flow still works, we just lose the deferred deep link.
    }
    window.location.href = storeUrl;
  };

  const inviteUrl = `https://tradepals.co/invite/${token}`;

  return (
    <main className="max-w-[560px] mx-auto px-5 sm:px-6 py-16 sm:py-24">
      <div className="flex flex-col items-center text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#007AFF] flex items-center justify-center mb-6">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path
              d="M5 12L10 17L19 8"
              stroke="white"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <h1 className="text-[28px] sm:text-[34px] font-bold text-gray-900 tracking-tight">
          You&apos;ve got a lead waiting
        </h1>
        <p className="text-[15px] sm:text-[16px] text-gray-600 leading-relaxed mt-3 max-w-[420px]">
          Another electrician has passed a job to you on TradePals. Open the app to review the
          details and claim it.
        </p>

        {platform === "ios" && (
          <div className="mt-10 w-full flex flex-col items-center gap-4">
            <button
              onClick={() => handleStoreClick(APP_STORE_URL)}
              className="w-full max-w-[320px] bg-black text-white font-semibold rounded-xl px-6 py-4 text-[16px] hover:bg-gray-800 transition-colors"
            >
              Open in App Store
            </button>
            <p className="text-[13px] text-gray-400">
              Already installed? Tap your original invite link again — it&apos;ll jump straight
              into the app.
            </p>
            {copied && (
              <p className="text-[13px] text-[#007AFF]">
                Invite copied — we&apos;ll finish claiming it after install.
              </p>
            )}
          </div>
        )}

        {platform === "android" && (
          <div className="mt-10 w-full flex flex-col items-center gap-4">
            <button
              onClick={() => handleStoreClick(PLAY_STORE_URL)}
              className="w-full max-w-[320px] bg-black text-white font-semibold rounded-xl px-6 py-4 text-[16px] hover:bg-gray-800 transition-colors"
            >
              Open in Play Store
            </button>
            <p className="text-[13px] text-gray-400">
              Already installed? Re-tap your invite link and Android will route you into the app.
            </p>
            {copied && (
              <p className="text-[13px] text-[#007AFF]">
                Invite copied — we&apos;ll finish claiming it after install.
              </p>
            )}
          </div>
        )}

        {platform === "desktop" && (
          <div className="mt-10 w-full flex flex-col items-center gap-6">
            <div className="bg-white border border-gray-200 rounded-2xl p-6 flex flex-col items-center">
              {/* Public QR service — no API key required. Encodes the invite URL. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=0&data=${encodeURIComponent(inviteUrl)}`}
                alt="Scan with your phone to claim this lead"
                width={200}
                height={200}
              />
              <p className="text-[13px] text-gray-500 mt-4 max-w-[240px] text-center">
                Scan with your phone camera to open the invite on iOS or Android.
              </p>
            </div>
            <p className="text-[14px] text-gray-500 max-w-[380px]">
              TradePals is a mobile app. Claim this lead from your phone — scan the code above or
              open this link on your device.
            </p>
          </div>
        )}

        <div className="mt-12 pt-8 border-t border-gray-100 w-full">
          <a
            href="/"
            className="text-[14px] text-gray-400 hover:text-gray-900 transition-colors"
          >
            What is TradePals? &rarr;
          </a>
        </div>
      </div>
    </main>
  );
}
