import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Building2,
  Check,
  ClipboardCheck,
  Clock,
  Globe,
  Info,
  LogOut,
  Menu,
  MessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
  UtensilsCrossed,
  WifiOff,
  X,
} from 'lucide-react';
import { ChatMessageBubble } from '../../components/chat/ChatMessageBubble';
import {
  GuestAboutHotelView,
  GuestMenuView,
  GuestTimingsView,
} from '../../components/chat/GuestInfoViews';
import { GuestWelcome3DOverlay } from '../../components/chat/GuestWelcome3DOverlay';
import { QuickReplyBar } from '../../components/chat/QuickReplyBar';
import {
  DepartmentBadge,
  RequestStatusBadge,
} from '../../components/common/StatusBadge';
import { Tilt3DCard } from '../../components/common/Tilt3DCard';
import { useAuth } from '../../context/AuthContext';
import { SOCKET_EVENTS, useRealtimeSocket } from '../../hooks/useRealtimeSocket';
import { extractErrorMessage, guestApi, publicApi } from '../../services/api';
import {
  formatRelativeTime,
  getGuestUiStrings,
  GuestUiLang,
  loadSavedGuestUiLang,
  saveGuestUiLang,
} from '../../utils/guestTranslations';
import { playCompletionChime } from '../../utils/soundAlert';
import {
  ApiSuccessResponse,
  ChatMessage,
  GuestSessionInfo,
  HotelProfile,
  HotelTimingRecord,
  MenuImageRecord,
  QuickReplyChip,
  ServiceRequest,
} from '../../types';

type GuestNavTab = 'chat' | 'menu' | 'timings' | 'about';

const GuestLanguageSwitcher: React.FC<{
  lang: GuestUiLang;
  onChange: (lang: GuestUiLang) => void;
}> = ({ lang, onChange }) => (
  <div
    role="group"
    aria-label="Language switcher"
    className="inline-flex items-center rounded-xl border border-[#DFC484] bg-[#FBF5E6] p-0.5 text-[11px] font-bold shrink-0"
  >
    <Globe className="h-3 w-3 text-[#9A7018] mx-1.5" />
    <button
      type="button"
      onClick={() => onChange('en')}
      className={`rounded-lg px-2 py-1 transition ${
        lang === 'en'
          ? 'bg-[#111111] text-[#F5D061] shadow-sm'
          : 'text-[#111111] hover:bg-white/60'
      }`}
    >
      EN
    </button>
    <button
      type="button"
      onClick={() => onChange('hi')}
      className={`rounded-lg px-2 py-1 transition ${
        lang === 'hi'
          ? 'bg-[#111111] text-[#F5D061] shadow-sm'
          : 'text-[#111111] hover:bg-white/60'
      }`}
    >
      हिन्दी
    </button>
  </div>
);

const RequestProgressStepper: React.FC<{
  status: ServiceRequest['status'];
  uiLang: GuestUiLang;
}> = ({ status, uiLang }) => {
  const t = getGuestUiStrings(uiLang);
  const currentStep =
    status === 'completed' ? 3 : status === 'in_progress' ? 2 : status === 'cancelled' ? 0 : 1;

  const steps = [
    { key: 1, label: t.stepSent },
    { key: 2, label: t.stepInProgress },
    { key: 3, label: t.stepCompleted },
  ];

  return (
    <div className="mt-2 pt-2 border-t border-[#E2DACB]">
      <div className="flex items-center gap-1.5">
        {steps.map((step, idx) => {
          const reached = currentStep >= step.key;
          const isCurrent = currentStep === step.key;
          return (
            <React.Fragment key={step.key}>
              <div className="flex items-center gap-1 shrink-0">
                <span
                  className={`h-4 w-4 rounded-full flex items-center justify-center text-[9px] font-bold transition ${
                    reached
                      ? step.key === 3
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#111111] text-[#F5D061]'
                      : 'bg-neutral-200 text-neutral-500'
                  } ${isCurrent && step.key < 3 ? 'ring-2 ring-[#C89B3C]/60' : ''}`}
                >
                  {reached && (step.key < currentStep || step.key === 3) ? (
                    <Check className="h-2.5 w-2.5" />
                  ) : (
                    step.key
                  )}
                </span>
                <span
                  className={`text-[10px] font-semibold ${
                    reached ? 'text-[#111111]' : 'text-neutral-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {idx < steps.length - 1 && (
                <div
                  className={`h-0.5 flex-1 rounded-full transition ${
                    currentStep > step.key ? 'bg-[#C89B3C]' : 'bg-neutral-200'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

export const GuestPortalPage: React.FC = () => {
  const { qrToken = '' } = useParams<{ qrToken: string }>();
  const { guestToken, guestSession, setGuestAuth, clearGuestAuth } = useAuth();

  const isAuthenticatedForThisQr = Boolean(
    guestToken && guestSession && guestSession.qrToken === qrToken
  );

  const [uiLang, setUiLang] = useState<GuestUiLang>(loadSavedGuestUiLang);
  const t = getGuestUiStrings(uiLang);

  const handleLangChange = (nextLang: GuestUiLang) => {
    setUiLang(nextLang);
    saveGuestUiLang(nextLang);
  };

  const [qrCheckLoading, setQrCheckLoading] = useState(true);
  const [qrExpiredMessage, setQrExpiredMessage] = useState<string | null>(null);
  const [hotelName, setHotelName] = useState('Hotel Signature Inn');
  const [qrRoomNumber, setQrRoomNumber] = useState<string>('');

  // Verification form (room number auto-bound from permanent Room QR; fallback input only if missing)
  const [roomNumber, setRoomNumber] = useState('');
  const [lastName, setLastName] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [showWelcome3D, setShowWelcome3D] = useState(false);

  // Guest sidebar navigation
  const [activeTab, setActiveTab] = useState<GuestNavTab>('chat');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Zero-token static hotel info, Admin menu images & structured timings
  const [menuImages, setMenuImages] = useState<MenuImageRecord[]>([]);
  const [timings, setTimings] = useState<HotelTimingRecord[]>([]);
  const [hotelProfile, setHotelProfile] = useState<HotelProfile | null>(null);
  const [infoLoading, setInfoLoading] = useState(false);

  // Chat & request state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [quickReplies, setQuickReplies] = useState<QuickReplyChip[]>([]);
  const [showRequestsDrawer, setShowRequestsDrawer] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [aiTyping, setAiTyping] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const { socket, isConnected, isReconnecting } = useRealtimeSocket(
    isAuthenticatedForThisQr ? guestToken : null
  );

  const GUEST_NAV_ITEMS: { id: GuestNavTab; label: string; icon: React.ElementType }[] = [
    { id: 'chat', label: t.navChat, icon: MessageSquare },
    { id: 'menu', label: t.navMenu, icon: UtensilsCrossed },
    { id: 'timings', label: t.navTimings, icon: Clock },
    { id: 'about', label: t.navAbout, icon: Info },
  ];

  const appendUniqueMessage = useCallback((incoming: ChatMessage) => {
    setMessages((prev) =>
      prev.some((m) => m._id === incoming._id) ? prev : [...prev, incoming]
    );
  }, []);

  const upsertRequest = useCallback((incoming: ServiceRequest) => {
    setRequests((prev) => {
      const exists = prev.some((r) => r._id === incoming._id);
      return exists
        ? prev.map((r) => (r._id === incoming._id ? incoming : r))
        : [incoming, ...prev];
    });
  }, []);

  // 1. Inspect QR token validity & auto-resolve the room number bound to this QR
  useEffect(() => {
    if (!qrToken) {
      setQrExpiredMessage('Missing QR code. Please scan your room QR card again.');
      setQrCheckLoading(false);
      return;
    }

    setQrCheckLoading(true);
    publicApi
      .get<ApiSuccessResponse<{ valid: boolean; hotelName: string; roomNumber?: string }>>(
        `/auth/guest/qr/${encodeURIComponent(qrToken)}`
      )
      .then((res) => {
        setHotelName(res.data.data.hotelName || 'Hotel Signature Inn');
        const resolvedRoom = res.data.data.roomNumber || '';
        setQrRoomNumber(resolvedRoom);
        if (resolvedRoom) {
          setRoomNumber(resolvedRoom);
        }
        setQrExpiredMessage(null);
      })
      .catch((err) => {
        if (guestSession?.qrToken === qrToken) {
          clearGuestAuth();
        }
        setQrExpiredMessage(
          extractErrorMessage(
            err,
            'This room’s QR portal is currently inactive until check-in at Reception, or your stay has been checked out.'
          )
        );
      })
      .finally(() => setQrCheckLoading(false));
  }, [qrToken, guestSession?.qrToken, clearGuestAuth]);

  const refreshHotelStaticContent = useCallback(async () => {
    const [menuRes, timingsRes, hotelRes] = await Promise.all([
      guestApi.get<ApiSuccessResponse<MenuImageRecord[]>>('/hotels/menu-images'),
      guestApi.get<ApiSuccessResponse<HotelTimingRecord[]>>('/hotels/timings'),
      guestApi.get<ApiSuccessResponse<HotelProfile>>('/hotels/profile'),
    ]);
    setMenuImages(menuRes.data.data);
    setTimings(timingsRes.data.data);
    setHotelProfile(hotelRes.data.data);
    if (hotelRes.data.data?.name) {
      setHotelName(hotelRes.data.data.name);
    }
  }, []);

  // 2. Load chat state AND zero-token Admin Menu Images / Timings / About Hotel data from MongoDB
  useEffect(() => {
    if (!isAuthenticatedForThisQr) return;

    setInfoLoading(true);
    Promise.all([
      guestApi.get<
        ApiSuccessResponse<{
          messages: ChatMessage[];
          requests: ServiceRequest[];
          quickReplies: QuickReplyChip[];
        }>
      >('/chat/history'),
      refreshHotelStaticContent(),
    ])
      .then(([chatRes]) => {
        setMessages(chatRes.data.data.messages);
        setRequests(chatRes.data.data.requests);
        setQuickReplies(chatRes.data.data.quickReplies);
      })
      .catch((err) => {
        setChatError(extractErrorMessage(err, 'Failed to load guest portal details'));
      })
      .finally(() => setInfoLoading(false));
  }, [isAuthenticatedForThisQr, refreshHotelStaticContent]);

  // 3. Real-time Socket.IO events
  useEffect(() => {
    if (!socket) return;

    const onNewMessage = (msg: ChatMessage) => appendUniqueMessage(msg);
    const onTyping = (payload: { isTyping: boolean }) => setAiTyping(Boolean(payload.isTyping));
    const onReqChange = (req: ServiceRequest) => upsertRequest(req);
    const onReqCompleted = (req: ServiceRequest) => {
      upsertRequest(req);
      playCompletionChime();
    };
    const onChatCleared = () => setMessages([]);
    const onSingleChatDeleted = (payload: { messageId: string }) =>
      setMessages((prev) => prev.filter((m) => m._id !== payload.messageId));
    const onReqDeleted = (payload: { requestId: string }) =>
      setRequests((prev) => prev.filter((r) => r._id !== payload.requestId));
    const onHotelContentUpdated = () => {
      void refreshHotelStaticContent().catch(() => undefined);
    };
    const onCheckedOut = () => {
      clearGuestAuth();
      setQrExpiredMessage(
        'Your stay has been checked out. Thank you for staying at Hotel Signature Inn!'
      );
    };

    socket.on(SOCKET_EVENTS.CHAT_NEW_MESSAGE, onNewMessage);
    socket.on(SOCKET_EVENTS.CHAT_AI_TYPING, onTyping);
    socket.on(SOCKET_EVENTS.CHAT_MESSAGE_DELETED, onSingleChatDeleted);
    socket.on(SOCKET_EVENTS.CHAT_CLEARED, onChatCleared);
    socket.on(SOCKET_EVENTS.REQUEST_CREATED, onReqChange);
    socket.on(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, onReqChange);
    socket.on(SOCKET_EVENTS.REQUEST_COMPLETED, onReqCompleted);
    socket.on(SOCKET_EVENTS.REQUEST_DELETED, onReqDeleted);
    socket.on(SOCKET_EVENTS.STAY_CHECKED_OUT, onCheckedOut);
    socket.on(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, onHotelContentUpdated);

    return () => {
      socket.off(SOCKET_EVENTS.CHAT_NEW_MESSAGE, onNewMessage);
      socket.off(SOCKET_EVENTS.CHAT_AI_TYPING, onTyping);
      socket.off(SOCKET_EVENTS.CHAT_MESSAGE_DELETED, onSingleChatDeleted);
      socket.off(SOCKET_EVENTS.CHAT_CLEARED, onChatCleared);
      socket.off(SOCKET_EVENTS.REQUEST_CREATED, onReqChange);
      socket.off(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, onReqChange);
      socket.off(SOCKET_EVENTS.REQUEST_COMPLETED, onReqCompleted);
      socket.off(SOCKET_EVENTS.REQUEST_DELETED, onReqDeleted);
      socket.off(SOCKET_EVENTS.STAY_CHECKED_OUT, onCheckedOut);
      socket.off(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, onHotelContentUpdated);
    };
  }, [socket, appendUniqueMessage, upsertRequest, clearGuestAuth, refreshHotelStaticContent]);

  useEffect(() => {
    document.title =
      isAuthenticatedForThisQr && guestSession
        ? `${hotelName} — Room ${guestSession.roomNumber} Concierge`
        : `${hotelName} — Guest Concierge`;
  }, [hotelName, isAuthenticatedForThisQr, guestSession]);

  useEffect(() => {
    if (activeTab === 'chat') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, aiTyping, activeTab]);

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setVerifyError(null);
    try {
      const effectiveRoom = (qrRoomNumber || roomNumber).trim();
      const res = await publicApi.post<
        ApiSuccessResponse<{ token: string; session: GuestSessionInfo }>
      >('/auth/guest/verify', {
        qrToken,
        ...(effectiveRoom ? { roomNumber: effectiveRoom } : {}),
        lastName: lastName.trim(),
      });
      setShowWelcome3D(true);
      setGuestAuth(res.data.data.token, res.data.data.session);
    } catch (err) {
      setVerifyError(
        extractErrorMessage(err, 'Please check your Last Name and try again.')
      );
    } finally {
      setVerifying(false);
    }
  };

  // Keep draft intact until backend confirms delivery; preserve typed text automatically if send fails
  const sendMessageText = async (textToSend: string, clearDraftOnSuccess = false) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setChatError(null);

    try {
      const res = await guestApi.post<
        ApiSuccessResponse<{
          guestMessage: ChatMessage;
          aiMessage: ChatMessage;
          serviceRequest: ServiceRequest | null;
        }>
      >('/chat/message', { text: trimmed });

      if (clearDraftOnSuccess) {
        setDraftText('');
      }
      appendUniqueMessage(res.data.data.guestMessage);
      appendUniqueMessage(res.data.data.aiMessage);
      if (res.data.data.serviceRequest) {
        upsertRequest(res.data.data.serviceRequest);
      }
    } catch (err) {
      if (clearDraftOnSuccess) {
        setDraftText(trimmed);
      }
      setChatError(`${extractErrorMessage(err, 'Failed to send message')} — ${t.sendKeptDraftNote}`);
    } finally {
      setSending(false);
    }
  };

  const handleGoToOrderChat = () => {
    setActiveTab('chat');
    setTimeout(() => chatInputRef.current?.focus(), 100);
  };

  if (qrCheckLoading) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-6">
        <div className="text-sm font-semibold text-neutral-700">{t.loadingConcierge}</div>
      </div>
    );
  }

  if (qrExpiredMessage) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-6">
        <div className="card-surface max-w-md w-full p-8 text-center space-y-4">
          <div className="flex justify-end">
            <GuestLanguageSwitcher lang={uiLang} onChange={handleLangChange} />
          </div>
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#FBF5E6] border border-[#DFC484] flex items-center justify-center text-[#9A7018]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-[#111111]">{hotelName}</h1>
          <p className="text-sm text-neutral-600 leading-relaxed">{qrExpiredMessage}</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticatedForThisQr || !guestSession) {
    return (
      <div className="relative min-h-screen bg-transparent flex items-center justify-center p-4 overflow-hidden stage-3d">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-gradient-to-bl from-[#F5D061]/30 via-[#DFC484]/15 to-transparent blur-3xl animate-orb-drift"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-gradient-to-tr from-[#C89B3C]/20 via-[#FBF5E6]/50 to-transparent blur-3xl animate-orb-drift"
        />

        <Tilt3DCard
          maxTiltDeg={6}
          liftPx={6}
          className="relative z-10 card-surface max-w-md w-full p-7 md:p-8 border-t-4 border-t-[#C89B3C] animate-fade-up-3d"
        >
          <form onSubmit={(e) => void handleVerifySubmit(e)} className="space-y-5 preserve-3d">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="emblem-3d h-12 w-12 shrink-0 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
                  <Building2 className="h-6 w-6" />
                </div>
                <div className="depth-z-10 min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#9A7018]">
                    {t.keycardBadge}
                  </div>
                  <h1 className="font-serif text-xl font-bold text-[#111111] truncate">
                    {hotelName}
                  </h1>
                </div>
              </div>

              <GuestLanguageSwitcher lang={uiLang} onChange={handleLangChange} />
            </div>

            {qrRoomNumber && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-[#111111] px-3.5 py-1.5 text-xs font-bold text-[#F5D061]">
                <span>{t.roomLabel(qrRoomNumber)}</span>
              </div>
            )}

            <p className="text-sm text-neutral-700 leading-relaxed">
              {qrRoomNumber
                ? t.loginPromptRoomKnown(qrRoomNumber)
                : t.loginPromptRoomUnknown}
            </p>

            {verifyError && (
              <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-medium text-red-700 animate-pop-in-3d">
                {verifyError}
              </div>
            )}

            {!qrRoomNumber && (
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1.5">
                  {t.roomNumberLabel}
                </label>
                <input
                  type="text"
                  required
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  placeholder="e.g. 101"
                  className="input-field"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1.5">
                {t.lastNameLabel}
              </label>
              <input
                type="text"
                required
                autoFocus
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder={t.lastNamePlaceholder}
                className="input-field"
              />
            </div>

            <div className="rounded-xl border border-[#DFC484] bg-[#FBF5E6]/85 px-3.5 py-2.5 text-[11px] text-[#111111] leading-relaxed">
              <strong className="text-[#9A7018]">{t.belongingsReminderTitle} </strong>
              <span>{t.belongingsReminderBody}</span>
            </div>

            <button type="submit" disabled={verifying} className="btn-black w-full py-3">
              {verifying ? t.signingIn : t.enterPortal}
            </button>
          </form>
        </Tilt3DCard>
      </div>
    );
  }

  const openRequestsCount = requests.filter(
    (r) => r.status === 'pending' || r.status === 'in_progress'
  ).length;

  const lastMessage = messages[messages.length - 1];
  const isWaitingForOrderPermission =
    lastMessage?.sender === 'ai' &&
    lastMessage?.intent === 'order_confirmation_pending';

  const renderGuestSidebarContent = () => (
    <div className="flex flex-col justify-between h-full">
      <div className="space-y-6">
        <div className="group flex items-center gap-3 pb-4 border-b border-[#E2DACB]">
          <div className="emblem-3d h-11 w-11 shrink-0 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-serif text-base font-bold text-[#111111] truncate">
              {hotelName}
            </div>
            <div className="inline-flex items-center gap-1.5 mt-0.5">
              <span className="rounded bg-[#111111] px-2 py-0.5 text-[11px] font-bold text-[#F5D061]">
                {t.roomLabel(guestSession.roomNumber)}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="px-2 text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            {t.guestMenuTitle}
          </div>

          <nav className="flex flex-col items-start space-y-2">
            {GUEST_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileSidebarOpen(false);
                  }}
                  className={active ? 'btn-text-nav-active w-full' : 'btn-text-nav w-full'}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[#C89B3C]' : 'text-[#9A7018]'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="space-y-3 pt-5 border-t border-[#E2DACB]">
        <div className="flex items-center justify-between">
          <GuestLanguageSwitcher lang={uiLang} onChange={handleLangChange} />
        </div>

        <div className="rounded-xl bg-[#F9F6F0] border border-[#E2DACB] px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#111111] truncate">
              {guestSession.firstName} {guestSession.lastName}
            </span>
            <span
              className={`text-[10px] font-bold ${
                isConnected
                  ? 'text-emerald-700'
                  : isReconnecting
                  ? 'text-amber-700'
                  : 'text-neutral-500'
              }`}
            >
              {isConnected
                ? `● ${t.online}`
                : isReconnecting
                ? t.reconnecting
                : t.connecting}
            </span>
          </div>
          <div className="text-[11px] text-neutral-600 mt-0.5">
            {t.activeStayLine(guestSession.roomNumber)}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowWelcome3D(false);
            clearGuestAuth();
          }}
          className="btn-outline !px-0 !text-xs"
        >
          <LogOut className="h-4 w-4" />
          {t.signOut}
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-screen bg-transparent text-[#111111] flex flex-col md:flex-row overflow-hidden">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 h-screen bg-white/88 backdrop-blur-md border-r-2 border-[#E2DACB] p-5 shadow-sm">
        <div className="w-full">{renderGuestSidebarContent()}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white border-r-2 border-[#C89B3C] p-5 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="absolute top-4 right-4 btn-outline !p-1.5"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
            {renderGuestSidebarContent()}
          </aside>
        </div>
      )}

      {/* Right Content Area */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Top Header */}
        <header className="border-b border-[#E2DACB] bg-white/88 backdrop-blur-md px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="md:hidden btn-outline !p-2 shrink-0"
              aria-label="Open guest sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="md:hidden h-9 w-9 shrink-0 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C] shadow-sm">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-base sm:text-lg font-bold text-[#111111] truncate leading-tight">
                {hotelName}
              </h1>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[11px] font-semibold text-neutral-600 truncate">
                  {GUEST_NAV_ITEMS.find((n) => n.id === activeTab)?.label}
                </span>
                <span className="md:hidden rounded bg-[#111111] px-2 py-0.5 text-[10px] font-bold text-[#F5D061] shrink-0">
                  {t.roomLabel(guestSession.roomNumber)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isReconnecting && (
              <span
                role="status"
                className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 animate-pulse"
              >
                <WifiOff className="h-3 w-3" />
                {t.reconnecting}
              </span>
            )}

            <div className="md:hidden">
              <GuestLanguageSwitcher lang={uiLang} onChange={handleLangChange} />
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTab('chat');
                setShowRequestsDrawer((v) => !v);
              }}
              className="btn-outline !py-1.5 !px-3 !text-xs"
            >
              <ClipboardCheck className="h-4 w-4 text-[#C89B3C]" />
              <span className="hidden sm:inline">{t.myRequests}</span> ({requests.length})
              {openRequestsCount > 0 && (
                <span className="rounded-full bg-[#C89B3C] px-1.5 py-0.5 text-[10px] font-bold text-[#111111]">
                  {openRequestsCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Mobile Quick Nav Strip */}
        <div className="md:hidden border-b border-[#E2DACB] bg-white/88 backdrop-blur-md px-3 py-2 flex items-center gap-4 overflow-x-auto no-scrollbar shrink-0">
          {GUEST_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={
                  active
                    ? 'btn-text-tab-active !text-xs shrink-0'
                    : 'btn-text-tab !text-xs shrink-0'
                }
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#C89B3C]' : 'text-[#9A7018]'}`} />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Active View Content */}
        {activeTab === 'menu' && (
          <div className="flex-1 overflow-y-auto">
            <GuestMenuView
              menuImages={menuImages}
              loading={infoLoading}
              uiLang={uiLang}
              onGoToOrderChat={handleGoToOrderChat}
            />
          </div>
        )}

        {activeTab === 'timings' && (
          <div className="flex-1 overflow-y-auto">
            <GuestTimingsView
              timings={timings}
              loading={infoLoading}
              uiLang={uiLang}
            />
          </div>
        )}

        {activeTab === 'about' && (
          <div className="flex-1 overflow-y-auto">
            <GuestAboutHotelView
              hotel={hotelProfile}
              loading={infoLoading}
              uiLang={uiLang}
            />
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col overflow-hidden max-w-4xl w-full mx-auto">
            {showRequestsDrawer && (
              <div className="border-b border-[#E2DACB] bg-[#FBF5E6] px-4 py-3 max-h-72 overflow-y-auto space-y-2.5 shrink-0">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-[#111111]">
                    {t.requestsTitle(guestSession.roomNumber)}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRequestsDrawer(false)}
                    className="text-neutral-500 hover:text-[#111111]"
                    aria-label={t.closeBtn}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {requests.length === 0 ? (
                  <p className="text-xs text-neutral-600 py-1">{t.noRequestsYet}</p>
                ) : (
                  requests.map((req) => (
                    <div
                      key={req._id}
                      className="rounded-xl border border-[#DFC484] bg-white px-3.5 py-2.5 text-xs shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <DepartmentBadge department={req.department} />
                            <span className="text-[10px] font-medium text-neutral-500">
                              • {formatRelativeTime(req.createdAt, uiLang)}
                            </span>
                            {req.etaMinutes && req.status === 'in_progress' && (
                              <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                {t.etaBadge(req.etaMinutes)}
                              </span>
                            )}
                          </div>
                          <div className="text-[#111111] font-semibold">
                            {req.summaryText}
                          </div>
                          {req.staffNote && (
                            <div className="text-[11px] text-neutral-600 mt-0.5 italic">
                              “{req.staffNote}”
                            </div>
                          )}
                        </div>
                        <RequestStatusBadge status={req.status} />
                      </div>

                      <RequestProgressStepper status={req.status} uiLang={uiLang} />
                    </div>
                  ))
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 && (
                <div className="stage-3d my-4">
                  <Tilt3DCard
                    maxTiltDeg={6}
                    liftPx={5}
                    className="card-surface p-6 text-center space-y-3 border-t-4 border-t-[#C89B3C] animate-fade-up-3d"
                  >
                    <div className="mx-auto h-11 w-11 rounded-2xl bg-[#111111] border border-[#C89B3C] flex items-center justify-center text-[#F5D061] shadow-md animate-gentle-float">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <p className="font-serif text-lg font-bold text-[#111111] depth-z-10">
                      {t.welcomeRoomTitle(guestSession.roomNumber, guestSession.firstName)}
                    </p>
                    <p className="text-xs text-neutral-600 max-w-md mx-auto leading-relaxed">
                      {t.welcomeRoomBody}
                    </p>
                    <div className="pt-1 depth-z-10">
                      <button
                        type="button"
                        onClick={() => setActiveTab('menu')}
                        className="btn-outline !text-xs !text-[#9A7018]"
                      >
                        <UtensilsCrossed className="h-3.5 w-3.5" />
                        {t.browseMenuBtn}
                      </button>
                    </div>
                  </Tilt3DCard>
                </div>
              )}

              {messages.map((msg) => (
                <ChatMessageBubble key={msg._id} message={msg} />
              ))}

              {(aiTyping || sending) && (
                <div className="flex items-end gap-2.5 animate-chat-ai">
                  <div className="h-8 w-8 shrink-0 rounded-full flex items-center justify-center border bg-[#FBF5E6] border-[#DFC484] text-[#9A7018] shadow-sm">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div className="rounded-2xl rounded-bl-sm bg-white border border-[#E2DACB] px-4 py-3 shadow-sm flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                    </div>
                    <span className="text-xs font-medium text-neutral-500">
                      {t.conciergeReplying}
                    </span>
                  </div>
                </div>
              )}

              {chatError && (
                <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {chatError}
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            {/* Bottom Input, Permission Confirmation Bar & Quick Replies */}
            <div className="border-t border-[#E2DACB] bg-white/88 backdrop-blur-md p-3.5 space-y-2.5 shrink-0">
              {isWaitingForOrderPermission ? (
                <div className="rounded-xl border-2 border-[#C89B3C] bg-[#FBF5E6] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 animate-pop-in-3d animate-gold-pulse">
                  <span className="text-xs font-bold text-[#111111]">
                    {t.confirmOrderTitle}
                  </span>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void sendMessageText('Yes, please confirm and place my order.')}
                      className="btn-outline !text-xs !text-[#9A7018]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t.yesPlaceOrder}
                    </button>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void sendMessageText('No, please cancel the order.')}
                      className="btn-danger !text-xs"
                    >
                      {t.cancelBtn}
                    </button>
                  </div>
                </div>
              ) : (
                <QuickReplyBar
                  chips={quickReplies}
                  disabled={sending}
                  uiLang={uiLang}
                  onSelect={(prompt) => void sendMessageText(prompt)}
                />
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessageText(draftText, true);
                }}
                className="flex items-center gap-2"
              >
                <input
                  ref={chatInputRef}
                  type="text"
                  maxLength={1000}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder={t.chatPlaceholder}
                  className="input-field flex-1"
                />
                <button
                  type="submit"
                  disabled={sending || !draftText.trim()}
                  className="btn-gold !px-5 !py-2.5 shrink-0"
                >
                  <Send className="h-4 w-4" />
                  {t.sendBtn}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {showWelcome3D && (
        <GuestWelcome3DOverlay
          hotelName={hotelName}
          roomNumber={guestSession.roomNumber}
          guestFirstName={guestSession.firstName}
          guestLastName={guestSession.lastName}
          uiLang={uiLang}
          onComplete={() => setShowWelcome3D(false)}
        />
      )}
    </div>
  );
};
