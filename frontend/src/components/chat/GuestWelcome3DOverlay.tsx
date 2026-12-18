import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { getGuestUiStrings, GuestUiLang } from '../../utils/guestTranslations';

interface GuestWelcome3DOverlayProps {
  hotelName: string;
  roomNumber: string;
  guestFirstName: string;
  guestLastName: string;
  uiLang?: GuestUiLang;
  onComplete: () => void;
}

const WELCOME_DISPLAY_MS = 3300;

/**
 * Full-screen, box-free 3D calligraphy welcome message shown immediately
 * after a guest verifies their Room Number and QR access.
 */
export const GuestWelcome3DOverlay: React.FC<GuestWelcome3DOverlayProps> = ({
  hotelName,
  roomNumber,
  guestFirstName,
  guestLastName,
  uiLang = 'en',
  onComplete,
}) => {
  const [closing, setClosing] = useState(false);
  const t = getGuestUiStrings(uiLang);

  const normalizedBrand = hotelName.trim().replace(/^Hotel\s+/i, '') || 'Signature Inn';
  const welcomeHeadline = `${t.welcomeToPrefix} ${normalizedBrand}`;

  const dismissSmoothly = React.useCallback(() => {
    setClosing((prev) => {
      if (prev) return prev;
      setTimeout(onComplete, 350);
      return true;
    });
  }, [onComplete]);

  useEffect(() => {
    const timer = window.setTimeout(dismissSmoothly, WELCOME_DISPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [dismissSmoothly]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={welcomeHeadline}
      onClick={dismissSmoothly}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 py-10 bg-floral-overlay stage-3d cursor-pointer select-none transition-all duration-350 ${
        closing ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle Ambient Gold Radial Glows (No Box) */}
      <div
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle, rgba(245, 208, 97, 0.24) 0%, rgba(223, 196, 132, 0.12) 45%, transparent 72%)',
        }}
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[26rem] w-[26rem] sm:h-[34rem] sm:w-[34rem] rounded-full blur-3xl animate-orb-drift"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-gradient-to-bl from-[#C89B3C]/20 via-transparent to-transparent blur-3xl animate-orb-drift"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-gradient-to-tr from-[#C89B3C]/20 via-transparent to-transparent blur-3xl animate-orb-drift"
      />

      {/* Open, Box-Free 3D Calligraphy Typography Composition */}
      <div className="relative z-10 max-w-4xl w-full text-center preserve-3d">
        <div className="inline-flex items-center gap-3 text-[#9A7018] mb-3 animate-fade-up-3d">
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#C89B3C]" />
          <Sparkles className="h-4 w-4 text-[#C89B3C]" />
          <span className="font-serif italic text-sm sm:text-base tracking-wide">
            {t.roomLabel(roomNumber)}
          </span>
          <Sparkles className="h-4 w-4 text-[#C89B3C]" />
          <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#C89B3C]" />
        </div>

        <div
          className="font-calligraphy text-5xl sm:text-6xl md:text-7xl text-[#9A7018] leading-tight animate-welcome-lead-3d"
          style={{
            textShadow: '0 6px 20px rgba(200, 155, 60, 0.25)',
          }}
        >
          {t.welcomeToPrefix}
        </div>

        <h2
          className="font-calligraphy text-6xl sm:text-8xl md:text-9xl text-[#111111] leading-[1.05] mt-1 px-2 animate-welcome-hero-3d"
          style={{
            textShadow:
              '0 2px 0 #DFC484, 0 12px 32px rgba(200, 155, 60, 0.34), 0 4px 14px rgba(17, 17, 17, 0.14)',
          }}
        >
          {normalizedBrand}
        </h2>

        {/* Delicate Expanding Gold Flourish Line */}
        <div className="mx-auto mt-6 mb-5 h-px w-48 sm:w-64 bg-gradient-to-r from-transparent via-[#C89B3C] to-transparent animate-welcome-rule" />

        <p className="font-serif italic text-base sm:text-xl text-neutral-700 animate-fade-up-3d stagger-2">
          {uiLang === 'hi' ? 'आपकी सेवा में, ' : 'Delighted to host you, '}
          <span className="not-italic font-semibold text-[#111111]">
            {guestFirstName} {guestLastName}
          </span>
        </p>

        <p className="mt-6 text-[11px] uppercase tracking-[0.28em] font-semibold text-neutral-500 animate-fade-up-3d stagger-3">
          {t.tapToContinue}
        </p>
      </div>

      {/* Hairline Progress Indicator at Screen Bottom */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-1 bg-[#E2DACB]/50">
        <div className="h-full w-full bg-gradient-to-r from-[#C89B3C] via-[#F5D061] to-[#C89B3C] animate-welcome-progress" />
      </div>
    </div>
  );
};
