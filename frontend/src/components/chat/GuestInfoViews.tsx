import React, { useState } from 'react';
import {
  Building2,
  Clock,
  Copy,
  Info,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Wifi,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  HotelProfile,
  HotelTimingRecord,
  MenuImageRecord,
} from '../../types';
import { getGuestUiStrings, GuestUiLang } from '../../utils/guestTranslations';
import { formatDisplayTime } from '../../utils/timeFormat';
import { Tilt3DCard } from '../common/Tilt3DCard';

export const GuestMenuView: React.FC<{
  menuImages: MenuImageRecord[];
  loading: boolean;
  uiLang?: GuestUiLang;
  onGoToOrderChat: () => void;
}> = ({ menuImages, loading, uiLang = 'en', onGoToOrderChat }) => {
  const [zoomedImage, setZoomedImage] = useState<MenuImageRecord | null>(null);
  const t = getGuestUiStrings(uiLang);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6 animate-fade-up-3d">
      {/* Header + Direct Jump to Request (Chat) */}
      <div className="border-b border-[#E2DACB] pb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-block rounded-full border border-[#DFC484] bg-[#FBF5E6] px-3 py-0.5 text-xs font-bold text-[#9A7018] mb-2">
            {t.menuTag}
          </span>
          <h1 className="font-serif text-2xl md:text-3xl font-bold text-[#111111]">
            {t.menuHeading}
          </h1>
          <p className="text-sm text-neutral-600 mt-1 max-w-2xl">{t.menuSubheading}</p>
        </div>

        <button
          type="button"
          onClick={onGoToOrderChat}
          className="btn-outline !text-xs !text-[#9A7018] shrink-0"
        >
          <MessageSquare className="h-4 w-4" />
          {t.menuOrderBtn}
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-neutral-600 py-10 text-center">{t.menuLoading}</p>
      ) : menuImages.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-3">
          <p className="font-serif text-lg font-bold text-[#111111]">{t.menuEmptyTitle}</p>
          <p className="text-sm text-neutral-600 max-w-md mx-auto">{t.menuEmptyBody}</p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onGoToOrderChat}
              className="btn-outline !py-2 !px-4 !text-xs"
            >
              {t.openChatBtn}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6 stage-3d">
          {menuImages.map((img, idx) => (
            <div
              key={img._id}
              className="card-surface card-3d-hover animate-fade-up-3d p-3 sm:p-5 space-y-3 border-t-4 border-t-[#C89B3C]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="rounded-md bg-[#111111] px-2.5 py-0.5 text-xs font-bold text-[#F5D061] shrink-0">
                    {t.pageLabel(idx + 1)}
                  </span>
                  <h2 className="font-serif text-base sm:text-lg font-bold text-[#111111] truncate">
                    {img.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setZoomedImage(img)}
                  className="btn-outline !py-1.5 !px-3 !text-xs shrink-0"
                >
                  <ZoomIn className="h-3.5 w-3.5 text-[#9A7018]" />
                  {t.zoomBtn}
                </button>
              </div>

              <div
                onClick={() => setZoomedImage(img)}
                className="cursor-zoom-in rounded-xl border border-[#E2DACB] bg-white overflow-hidden shadow-inner"
              >
                <img
                  src={img.imageDataUrl}
                  alt={img.title}
                  className="w-full h-auto max-h-[80vh] object-contain mx-auto transition-transform duration-500 hover:scale-[1.015]"
                />
              </div>
            </div>
          ))}

          <div className="card-surface p-5 bg-[#FBF5E6] border-2 border-[#DFC484] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-semibold text-[#111111]">
              {t.readyToOrder}
            </div>
            <button
              type="button"
              onClick={onGoToOrderChat}
              className="btn-outline !text-xs"
            >
              <MessageSquare className="h-4 w-4 text-[#C89B3C]" />
              {t.goToChatBtn}
            </button>
          </div>
        </div>
      )}

      {/* Full-Screen Zoom Lightbox for Mobile & Desktop */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col p-3 sm:p-6"
          onClick={() => setZoomedImage(null)}
        >
          <div
            className="max-w-5xl w-full mx-auto flex items-center justify-between bg-white rounded-t-2xl px-4 py-3 border-b border-[#E2DACB] animate-pop-in-3d"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="font-serif text-base font-bold text-[#111111] truncate">
              {zoomedImage.title}
            </span>
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              className="btn-outline !py-1 !px-3 !text-xs"
            >
              <X className="h-4 w-4" />
              {t.closeBtn}
            </button>
          </div>
          <div
            className="max-w-5xl w-full mx-auto flex-1 overflow-auto bg-[#F9F6F0] rounded-b-2xl p-2 sm:p-4 flex items-start justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={zoomedImage.imageDataUrl}
              alt={zoomedImage.title}
              className="max-w-full h-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export const GuestTimingsView: React.FC<{
  timings: HotelTimingRecord[];
  loading: boolean;
  uiLang?: GuestUiLang;
}> = ({ timings, loading, uiLang = 'en' }) => {
  const t = getGuestUiStrings(uiLang);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6 animate-fade-up-3d">
      <div className="border-b border-[#E2DACB] pb-4">
        <span className="inline-block rounded-full border border-[#DFC484] bg-[#FBF5E6] px-3 py-0.5 text-xs font-bold text-[#9A7018] mb-2">
          {t.timingsTag}
        </span>
        <h1 className="font-serif text-2xl md:text-3xl font-bold text-[#111111]">
          {t.timingsHeading}
        </h1>
        <p className="text-sm text-neutral-600 mt-1">{t.timingsSubheading}</p>
      </div>

      {loading ? (
        <p className="text-sm text-neutral-600 py-8 text-center">{t.timingsLoading}</p>
      ) : timings.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-2">
          <p className="font-serif text-lg font-bold text-[#111111]">{t.timingsEmptyTitle}</p>
          <p className="text-sm text-neutral-600 max-w-md mx-auto">{t.timingsEmptyBody}</p>
        </div>
      ) : (
        <>
          {/* Desktop / Tablet Structured Table: Activity | From | To | Details */}
          <div className="hidden sm:block card-surface card-3d-hover overflow-hidden border-t-4 border-t-[#C89B3C]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FBF5E6] border-b border-[#E2DACB] text-xs font-bold uppercase tracking-wider text-[#111111]">
                  <th className="py-3.5 px-5">{t.colActivity}</th>
                  <th className="py-3.5 px-4">{t.colFrom}</th>
                  <th className="py-3.5 px-4">{t.colTo}</th>
                  <th className="py-3.5 px-5">{t.colDetails}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DACB] text-sm">
                {timings.map((item) => (
                  <tr key={item._id} className="hover:bg-[#F9F6F0] transition">
                    <td className="py-4 px-5 font-serif font-bold text-[#111111]">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-[#C89B3C] shrink-0" />
                        <span>{item.activity}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className="rounded-lg bg-[#FBF5E6] border border-[#DFC484] px-2.5 py-1 text-xs font-bold text-[#111111]">
                        {formatDisplayTime(item.fromTime)}
                      </span>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className="rounded-lg bg-[#111111] px-2.5 py-1 text-xs font-bold text-[#F5D061]">
                        {formatDisplayTime(item.toTime)}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-xs text-neutral-700 leading-relaxed">
                      {item.details ? item.details : <span className="text-neutral-400">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Structured Cards: Activity, From -> To, Details */}
          <div className="sm:hidden space-y-3 stage-3d">
            {timings.map((item) => (
              <div
                key={item._id}
                className="card-surface card-3d-hover animate-fade-up-3d p-4 space-y-2.5 border-l-4 border-l-[#C89B3C]"
              >
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#C89B3C] shrink-0" />
                  <h3 className="font-serif text-base font-bold text-[#111111]">
                    {item.activity}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-neutral-500 font-semibold">{t.colFrom}:</span>
                  <span className="rounded-md bg-[#FBF5E6] border border-[#DFC484] px-2.5 py-0.5 font-bold text-[#111111]">
                    {formatDisplayTime(item.fromTime)}
                  </span>
                  <span className="text-neutral-500 font-semibold ml-1">{t.colTo}:</span>
                  <span className="rounded-md bg-[#111111] px-2.5 py-0.5 font-bold text-[#F5D061]">
                    {formatDisplayTime(item.toTime)}
                  </span>
                </div>

                {item.details && (
                  <p className="text-xs text-neutral-700 leading-relaxed pt-1 border-t border-[#E2DACB]">
                    {item.details}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export const GuestAboutHotelView: React.FC<{
  hotel: HotelProfile | null;
  loading: boolean;
  uiLang?: GuestUiLang;
}> = ({ hotel, loading, uiLang = 'en' }) => {
  const [copiedWifi, setCopiedWifi] = useState(false);
  const t = getGuestUiStrings(uiLang);

  const handleCopyWifi = async (pwd: string) => {
    await navigator.clipboard.writeText(pwd);
    setCopiedWifi(true);
    setTimeout(() => setCopiedWifi(false), 1800);
  };

  const hasContactDetails = Boolean(hotel?.address || hotel?.phone || hotel?.email);
  const hasWifiDetails = Boolean(hotel?.wifiSsid || hotel?.wifiPassword);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6 animate-fade-up-3d">
      <div className="border-b border-[#E2DACB] pb-4">
        <span className="inline-block rounded-full border border-[#DFC484] bg-[#FBF5E6] px-3 py-0.5 text-xs font-bold text-[#9A7018] mb-2">
          {t.aboutTag}
        </span>
        <h1 className="font-serif text-2xl md:text-3xl font-bold text-[#111111]">
          {hotel?.name || 'Hotel Signature Inn'}
        </h1>
        <p className="text-sm text-neutral-600 mt-1">{t.aboutSubheading}</p>
      </div>

      {loading ? (
        <p className="text-sm text-neutral-600 py-8 text-center">{t.aboutLoading}</p>
      ) : (
        <div className="space-y-5 stage-3d">
          <Tilt3DCard
            maxTiltDeg={6}
            liftPx={5}
            className="card-surface p-6 space-y-3 border-t-4 border-t-[#C89B3C]"
          >
            <div className="flex items-center gap-2.5 preserve-3d">
              <div className="emblem-3d h-9 w-9 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
                <Info className="h-4 w-4" />
              </div>
              <h2 className="font-serif text-lg font-bold text-[#111111] depth-z-10">
                {t.aboutWelcomePrefix(hotel?.name || 'Hotel Signature Inn')}
              </h2>
            </div>

            {hotel?.aboutDescription ? (
              <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-line">
                {hotel.aboutDescription}
              </p>
            ) : (
              <p className="text-sm text-neutral-600 leading-relaxed">{t.aboutPlaceholder}</p>
            )}
          </Tilt3DCard>

          {(hasWifiDetails || hasContactDetails) && (
            <div className="grid gap-4 md:grid-cols-2 stage-3d">
              {hasWifiDetails && hotel && (
                <Tilt3DCard
                  maxTiltDeg={7}
                  liftPx={5}
                  className="card-surface p-5 space-y-3 bg-[#FBF5E6] border-2 border-[#DFC484]"
                >
                  <div className="flex items-center justify-between preserve-3d">
                    <div className="flex items-center gap-2.5">
                      <div className="emblem-3d h-9 w-9 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
                        <Wifi className="h-4 w-4" />
                      </div>
                      <h3 className="font-serif text-lg font-bold text-[#111111] depth-z-10">
                        {t.wifiTitle}
                      </h3>
                    </div>
                    {hotel.wifiPassword && (
                      <button
                        type="button"
                        onClick={() => void handleCopyWifi(hotel.wifiPassword!)}
                        className="btn-outline !py-1 !px-2.5 !text-xs depth-z-10"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedWifi ? t.copiedPassword : t.copyPassword}
                      </button>
                    )}
                  </div>
                  <div className="text-xs space-y-1 text-[#111111]">
                    {hotel.wifiSsid && (
                      <div>
                        <span className="text-neutral-600">{t.wifiNetwork}</span>
                        <strong className="font-mono">{hotel.wifiSsid}</strong>
                      </div>
                    )}
                    {hotel.wifiPassword && (
                      <div>
                        <span className="text-neutral-600">{t.wifiPassword}</span>
                        <strong className="font-mono">{hotel.wifiPassword}</strong>
                      </div>
                    )}
                  </div>
                </Tilt3DCard>
              )}

              {hasContactDetails && hotel && (
                <Tilt3DCard
                  maxTiltDeg={7}
                  liftPx={5}
                  className="card-surface p-5 space-y-2.5 border-t-4 border-t-[#111111]"
                >
                  <div className="flex items-center gap-2.5 preserve-3d">
                    <div className="emblem-3d h-9 w-9 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <h3 className="font-serif text-lg font-bold text-[#111111] depth-z-10">
                      {t.propertyFrontDesk}
                    </h3>
                  </div>
                  <div className="text-xs text-neutral-700 space-y-1.5">
                    {hotel.address && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-[#C89B3C] shrink-0" />
                        <span>{hotel.address}</span>
                      </div>
                    )}
                    {hotel.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-[#C89B3C] shrink-0" />
                        <span>{hotel.phone}</span>
                      </div>
                    )}
                    {hotel.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-[#C89B3C] shrink-0" />
                        <span>{hotel.email}</span>
                      </div>
                    )}
                  </div>
                </Tilt3DCard>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
