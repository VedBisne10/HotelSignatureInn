import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Building2,
  Check,
  ClipboardCheck,
  Clock,
  Info,
  LogOut,
  Menu,
  MessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
  UtensilsCrossed,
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

const GUEST_NAV_ITEMS: { id: GuestNavTab; label: string; icon: React.ElementType }[] = [
  { id: 'chat', label: 'Request (Chat)', icon: MessageSquare },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { id: 'timings', label: 'Timings', icon: Clock },
  { id: 'about', label: 'About the Hotel', icon: Info },
];

export const GuestPortalPage: React.FC = () => {
  const { qrToken = '' } = useParams<{ qrToken: string }>();
  const { guestToken, guestSession, setGuestAuth, clearGuestAuth } = useAuth();

  const isAuthenticatedForThisQr = Boolean(
    guestToken && guestSession && guestSession.qrToken === qrToken
  );

  const [qrCheckLoading, setQrCheckLoading] = useState(true);
  const [qrExpiredMessage, setQrExpiredMessage] = useState<string | null>(null);
  const [hotelName, setHotelName] = useState('Hotel Signature Inn');

  // Verification form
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

  const { socket, isConnected } = useRealtimeSocket(
    isAuthenticatedForThisQr ? guestToken : null
  );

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

  // 1. Inspect QR token validity
  useEffect(() => {
    if (!qrToken) {
      setQrExpiredMessage('Missing QR code. Please scan your room QR card again.');
      setQrCheckLoading(false);
      return;
    }

    setQrCheckLoading(true);
    publicApi
      .get<ApiSuccessResponse<{ valid: boolean; hotelName: string }>>(
        `/auth/guest/qr/${encodeURIComponent(qrToken)}`
      )
      .then((res) => {
        setHotelName(res.data.data.hotelName || 'Hotel Signature Inn');
        setQrExpiredMessage(null);
      })
      .catch((err) => {
        if (guestSession?.qrToken === qrToken) {
          clearGuestAuth();
        }
        setQrExpiredMessage(
          extractErrorMessage(
            err,
            'This QR pass is no longer active or your stay has been checked out.'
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

  // 3. Real-time Socket.IO events (including live Admin updates to Menu Images & Timings)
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
      const res = await publicApi.post<
        ApiSuccessResponse<{ token: string; session: GuestSessionInfo }>
      >('/auth/guest/verify', {
        qrToken,
        roomNumber: roomNumber.trim(),
        lastName: lastName.trim(),
      });
      setShowWelcome3D(true);
      setGuestAuth(res.data.data.token, res.data.data.session);
    } catch (err) {
      setVerifyError(
        extractErrorMessage(err, 'Please check your Room Number and Last Name.')
      );
    } finally {
      setVerifying(false);
    }
  };

  const sendMessageText = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setChatError(null);
    setDraftText('');

    try {
      const res = await guestApi.post<
        ApiSuccessResponse<{
          guestMessage: ChatMessage;
          aiMessage: ChatMessage;
          serviceRequest: ServiceRequest | null;
        }>
      >('/chat/message', { text: trimmed });

      appendUniqueMessage(res.data.data.guestMessage);
      appendUniqueMessage(res.data.data.aiMessage);
      if (res.data.data.serviceRequest) {
        upsertRequest(res.data.data.serviceRequest);
      }
    } catch (err) {
      setChatError(extractErrorMessage(err, 'Failed to send message'));
      setDraftText(trimmed);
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
        <div className="text-sm font-semibold text-neutral-700">
          Loading Hotel Concierge...
        </div>
      </div>
    );
  }

  if (qrExpiredMessage) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-6">
        <div className="card-surface max-w-md w-full p-8 text-center space-y-4">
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
            <div className="flex items-center gap-3">
              <div className="emblem-3d h-12 w-12 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
                <Building2 className="h-6 w-6" />
              </div>
              <div className="depth-z-10">
                <div className="text-xs font-bold uppercase tracking-wider text-[#9A7018]">
                  24/7 Digital Room Keycard
                </div>
                <h1 className="font-serif text-xl font-bold text-[#111111]">{hotelName}</h1>
              </div>
            </div>

            <p className="text-sm text-neutral-700 leading-relaxed">
              Enter your <strong>Room Number</strong> and <strong>Last Name</strong> to browse our
              Menu, Hotel Timings, Wi-Fi details, and chat with the AI Concierge.
            </p>

            {verifyError && (
              <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-medium text-red-700 animate-pop-in-3d">
                {verifyError}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1.5">
                Room Number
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

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1.5">
                Last Name
              </label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Winston"
                className="input-field"
              />
            </div>

            <button type="submit" disabled={verifying} className="btn-black w-full py-3">
              {verifying ? 'Signing In...' : 'Enter Guest Portal'}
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
                Room {guestSession.roomNumber}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="px-2 text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            Guest Menu
          </div>

          <nav className="space-y-2">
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
                  className={`w-full flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold transition-all duration-200 text-left ${
                    active
                      ? 'bg-[#111111] text-white border-2 border-[#111111] shadow-[0_6px_16px_-4px_rgba(17,17,17,0.45),0_3px_0_#C89B3C] -translate-y-0.5'
                      : 'bg-[#F9F6F0] text-[#111111] border-[1.5px] border-[#DFC484] hover:bg-[#FBF5E6] hover:border-[#C89B3C] hover:translate-x-1'
                  }`}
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
        <div className="rounded-xl bg-[#F9F6F0] border border-[#E2DACB] px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#111111] truncate">
              {guestSession.firstName} {guestSession.lastName}
            </span>
            <span
              className={`text-[10px] font-bold ${
                isConnected ? 'text-emerald-700' : 'text-neutral-500'
              }`}
            >
              {isConnected ? '● Online' : 'Syncing'}
            </span>
          </div>
          <div className="text-[11px] text-neutral-600 mt-0.5">
            Active Room {guestSession.roomNumber} Stay
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowWelcome3D(false);
            clearGuestAuth();
          }}
          className="btn-outline w-full !py-2.5 !text-xs"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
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
                  Room {guestSession.roomNumber}
                </span>
              </div>
            </div>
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
            My Requests ({requests.length})
            {openRequestsCount > 0 && (
              <span className="rounded-full bg-[#C89B3C] px-1.5 py-0.5 text-[10px] font-bold text-[#111111]">
                {openRequestsCount}
              </span>
            )}
          </button>
        </header>

        {/* Mobile Quick Nav Strip so phone QR users see all 4 sections immediately */}
        <div className="md:hidden border-b border-[#E2DACB] bg-white px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {GUEST_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#F9F6F0] text-[#111111] border border-[#DFC484]'
                }`}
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
              onGoToOrderChat={handleGoToOrderChat}
            />
          </div>
        )}

        {activeTab === 'timings' && (
          <div className="flex-1 overflow-y-auto">
            <GuestTimingsView
              timings={timings}
              loading={infoLoading}
            />
          </div>
        )}

        {activeTab === 'about' && (
          <div className="flex-1 overflow-y-auto">
            <GuestAboutHotelView
              hotel={hotelProfile}
              loading={infoLoading}
            />
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col overflow-hidden max-w-4xl w-full mx-auto">
            {showRequestsDrawer && (
              <div className="border-b border-[#E2DACB] bg-[#FBF5E6] px-4 py-3 max-h-56 overflow-y-auto space-y-2 shrink-0">
                <div className="text-xs font-bold text-[#111111]">
                  Room {guestSession.roomNumber} Active & Past Requests
                </div>
                {requests.length === 0 ? (
                  <p className="text-xs text-neutral-600 py-1">No requests placed yet.</p>
                ) : (
                  requests.map((req) => (
                    <div
                      key={req._id}
                      className="rounded-xl border border-[#DFC484] bg-white px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="mb-0.5">
                          <DepartmentBadge department={req.department} />
                        </div>
                        <div className="text-[#111111] font-semibold truncate">
                          {req.summaryText}
                        </div>
                      </div>
                      <RequestStatusBadge status={req.status} />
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
                      Welcome to Room {guestSession.roomNumber}, {guestSession.firstName}!
                    </p>
                    <p className="text-xs text-neutral-600 max-w-md mx-auto leading-relaxed">
                      Browse our <strong>Menu</strong>, <strong>Timings</strong>, and{' '}
                      <strong>About the Hotel</strong> in the sidebar—then message here in any
                      language to order food or request room service.
                    </p>
                    <div className="pt-1 depth-z-10">
                      <button
                        type="button"
                        onClick={() => setActiveTab('menu')}
                        className="btn-gold !py-2 !px-4 !text-xs"
                      >
                        <UtensilsCrossed className="h-3.5 w-3.5" />
                        Browse Dining Menu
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
                      Concierge is replying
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
                    Confirm placing this menu order?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void sendMessageText('Yes, please confirm and place my order.')}
                      className="btn-gold !py-1.5 !px-3.5 !text-xs"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Yes, Place Order
                    </button>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void sendMessageText('No, please cancel the order.')}
                      className="btn-outline !py-1.5 !px-3 !text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <QuickReplyBar
                  chips={quickReplies}
                  disabled={sending}
                  onSelect={(prompt) => void sendMessageText(prompt)}
                />
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessageText(draftText);
                }}
                className="flex items-center gap-2"
              >
                <input
                  ref={chatInputRef}
                  type="text"
                  maxLength={1000}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder="Tell the AI what to order or request for your room..."
                  className="input-field flex-1"
                />
                <button
                  type="submit"
                  disabled={sending || !draftText.trim()}
                  className="btn-gold !px-5 !py-2.5 shrink-0"
                >
                  <Send className="h-4 w-4" />
                  Send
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
          onComplete={() => setShowWelcome3D(false)}
        />
      )}
    </div>
  );
};
