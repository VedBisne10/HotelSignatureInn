import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Building2,
  ClipboardCheck,
  Globe2,
  KeyRound,
  LogOut,
  Send,
  ShieldAlert,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { ChatMessageBubble } from '../../components/chat/ChatMessageBubble';
import { QuickReplyBar } from '../../components/chat/QuickReplyBar';
import {
  DepartmentBadge,
  RequestStatusBadge,
} from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { SOCKET_EVENTS, useRealtimeSocket } from '../../hooks/useRealtimeSocket';
import { extractErrorMessage, guestApi, publicApi } from '../../services/api';
import {
  ApiSuccessResponse,
  ChatMessage,
  GuestSessionInfo,
  QuickReplyChip,
  ServiceRequest,
} from '../../types';

export const GuestPortalPage: React.FC = () => {
  const { qrToken = '' } = useParams<{ qrToken: string }>();
  const { guestToken, guestSession, setGuestAuth, clearGuestAuth } = useAuth();

  const isAuthenticatedForThisQr = Boolean(
    guestToken && guestSession && guestSession.qrToken === qrToken
  );

  const [qrCheckLoading, setQrCheckLoading] = useState(true);
  const [qrExpiredMessage, setQrExpiredMessage] = useState<string | null>(null);
  const [hotelName, setHotelName] = useState('Hotel Signature Inn');

  // Verification form state
  const [roomNumber, setRoomNumber] = useState('');
  const [lastName, setLastName] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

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
      if (exists) {
        return prev.map((r) => (r._id === incoming._id ? incoming : r));
      }
      return [incoming, ...prev];
    });
  }, []);

  // 1. Inspect QR validity on mount
  useEffect(() => {
    if (!qrToken) {
      setQrExpiredMessage('Missing QR token. Please scan your room QR card again.');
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

  // 2. Load chat history & active stay requests once verified
  useEffect(() => {
    if (!isAuthenticatedForThisQr) return;

    guestApi
      .get<
        ApiSuccessResponse<{
          messages: ChatMessage[];
          requests: ServiceRequest[];
          quickReplies: QuickReplyChip[];
        }>
      >('/chat/history')
      .then((res) => {
        setMessages(res.data.data.messages);
        setRequests(res.data.data.requests);
        setQuickReplies(res.data.data.quickReplies);
      })
      .catch((err) => {
        setChatError(extractErrorMessage(err, 'Failed to load chat history'));
      });
  }, [isAuthenticatedForThisQr]);

  // 3. Subscribe to live Socket.IO events
  useEffect(() => {
    if (!socket) return;

    const onNewMessage = (msg: ChatMessage) => appendUniqueMessage(msg);
    const onTyping = (payload: { isTyping: boolean }) => setAiTyping(Boolean(payload.isTyping));
    const onReqChange = (req: ServiceRequest) => upsertRequest(req);
    const onCheckedOut = () => {
      clearGuestAuth();
      setQrExpiredMessage(
        'Your stay has been checked out. It was a pleasure hosting you at Hotel Signature Inn!'
      );
    };

    socket.on(SOCKET_EVENTS.CHAT_NEW_MESSAGE, onNewMessage);
    socket.on(SOCKET_EVENTS.CHAT_AI_TYPING, onTyping);
    socket.on(SOCKET_EVENTS.REQUEST_CREATED, onReqChange);
    socket.on(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, onReqChange);
    socket.on(SOCKET_EVENTS.REQUEST_COMPLETED, onReqChange);
    socket.on(SOCKET_EVENTS.STAY_CHECKED_OUT, onCheckedOut);

    return () => {
      socket.off(SOCKET_EVENTS.CHAT_NEW_MESSAGE, onNewMessage);
      socket.off(SOCKET_EVENTS.CHAT_AI_TYPING, onTyping);
      socket.off(SOCKET_EVENTS.REQUEST_CREATED, onReqChange);
      socket.off(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, onReqChange);
      socket.off(SOCKET_EVENTS.REQUEST_COMPLETED, onReqChange);
      socket.off(SOCKET_EVENTS.STAY_CHECKED_OUT, onCheckedOut);
    };
  }, [socket, appendUniqueMessage, upsertRequest, clearGuestAuth]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiTyping]);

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
      setGuestAuth(res.data.data.token, res.data.data.session);
    } catch (err) {
      setVerifyError(
        extractErrorMessage(err, 'Verification failed. Please check Room Number and Last Name.')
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

  if (qrCheckLoading) {
    return (
      <div className="min-h-screen bg-ivory-100 text-stone-700 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-stone-500 animate-pulse">
          Preparing your Hotel Signature Inn Concierge Suite...
        </div>
      </div>
    );
  }

  if (qrExpiredMessage) {
    return (
      <div className="min-h-screen bg-ivory-100 text-stone-800 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-stone-200 bg-white p-8 shadow-luxury-lg text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-stone-900">{hotelName}</h1>
          <p className="text-sm text-stone-600 leading-relaxed">{qrExpiredMessage}</p>
        </div>
      </div>
    );
  }

  // Verification Screen (Room Number + Last Name)
  if (!isAuthenticatedForThisQr || !guestSession) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-ivory-50 via-ivory-100 to-ivory-200/70 text-stone-800 flex items-center justify-center p-4">
        <form
          onSubmit={(e) => void handleVerifySubmit(e)}
          className="max-w-md w-full rounded-3xl border border-stone-200/90 bg-white p-7 md:p-8 shadow-luxury-lg space-y-5 relative overflow-hidden"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-champagne-200 via-champagne-500 to-champagne-200" />

          <div className="flex items-center gap-3.5 pt-1">
            <div className="h-12 w-12 rounded-2xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600 shadow-sm">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-champagne-600">
                Private Guest Concierge
              </div>
              <h1 className="font-serif text-xl font-semibold text-stone-900">{hotelName}</h1>
            </div>
          </div>

          <div className="rounded-2xl bg-ivory-100 border border-stone-200/80 p-4 text-xs text-stone-600 leading-relaxed">
            Warmest welcome. Please confirm your <strong className="text-stone-800">Room Number</strong> and{' '}
            <strong className="text-stone-800">Registered Last Name</strong> to connect with your
            personal 24/7 AI Concierge & In-Room Dining service.
          </div>

          {verifyError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
              {verifyError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Room / Suite Number
            </label>
            <input
              type="text"
              required
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="e.g. 101"
              className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Registered Last Name
            </label>
            <input
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="e.g. Winston"
              className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={verifying}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-espresso-900 py-3.5 text-sm font-semibold text-white hover:bg-espresso-800 disabled:opacity-50 shadow-sm transition"
          >
            <KeyRound className="h-4 w-4 text-champagne-200" />
            {verifying ? 'Verifying Your Stay...' : 'Access Guest Concierge'}
          </button>

          <p className="text-[11px] text-center text-stone-500 flex items-center justify-center gap-1.5 pt-1">
            <Globe2 className="h-3.5 w-3.5 text-champagne-600" />
            Converse in English, Español, हिन्दी, Français, العربية, or any language
          </p>
        </form>
      </div>
    );
  }

  const openRequestsCount = requests.filter(
    (r) => r.status === 'pending' || r.status === 'in_progress'
  ).length;

  return (
    <div className="h-screen bg-ivory-100 text-stone-800 flex flex-col max-w-3xl mx-auto border-x border-stone-200/90 shadow-luxury">
      {/* Top Bar */}
      <header className="border-b border-stone-200 bg-white/95 backdrop-blur px-4 py-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif text-base font-semibold text-stone-900">{hotelName}</span>
              <span className="rounded-md bg-champagne-50 border border-champagne-200 px-2 py-0.5 text-[11px] font-bold text-champagne-700">
                Room {guestSession.roomNumber}
              </span>
            </div>
            <div className="text-[11px] text-stone-500 flex items-center gap-1.5">
              <span>
                {guestSession.firstName} {guestSession.lastName}
              </span>
              <span>•</span>
              <span
                className={
                  isConnected
                    ? 'text-emerald-700 font-medium inline-flex items-center gap-1'
                    : 'text-stone-400'
                }
              >
                <Wifi className="h-3 w-3" />
                {isConnected ? 'Concierge Online' : 'Syncing'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRequestsDrawer((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-ivory-100 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-champagne-500/50 transition"
          >
            <ClipboardCheck className="h-3.5 w-3.5 text-champagne-600" />
            Requests ({requests.length})
            {openRequestsCount > 0 && (
              <span className="rounded-full bg-espresso-900 px-1.5 py-0.2 text-[10px] font-bold text-white">
                {openRequestsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            title="Switch Guest"
            onClick={clearGuestAuth}
            className="rounded-xl border border-stone-200 bg-white p-2 text-stone-500 hover:text-rose-600 hover:border-rose-200 transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Collapsible Live Room Requests Tracker */}
      {showRequestsDrawer && (
        <div className="border-b border-stone-200 bg-ivory-50 px-4 py-3.5 max-h-60 overflow-y-auto space-y-2">
          <div className="text-xs font-semibold text-stone-700 mb-1">
            Room {guestSession.roomNumber} — Live Service Requests
          </div>
          {requests.length === 0 ? (
            <p className="text-xs text-stone-500 py-2">
              No active requests yet. Simply send a message below whenever we may assist you.
            </p>
          ) : (
            requests.map((req) => (
              <div
                key={req._id}
                className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs shadow-sm"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <DepartmentBadge department={req.department} />
                    <span className="font-mono text-[10px] text-stone-400">
                      {req.ticketNumber}
                    </span>
                  </div>
                  <div className="text-stone-800 font-medium truncate">{req.summaryText}</div>
                </div>
                <RequestStatusBadge status={req.status} />
              </div>
            ))
          )}
        </div>
      )}

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
        {messages.length === 0 && (
          <div className="rounded-2xl border border-champagne-200/80 bg-white p-6 text-center space-y-2 my-4 shadow-luxury">
            <div className="mx-auto h-9 w-9 rounded-full bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600">
              <Sparkles className="h-4 w-4" />
            </div>
            <p className="font-serif text-lg font-semibold text-stone-900">
              Welcome to Room {guestSession.roomNumber}, {guestSession.firstName}
            </p>
            <p className="text-xs text-stone-500 leading-relaxed max-w-md mx-auto">
              Ask about dining menus, Wi-Fi, or hotel amenities—or simply request fresh towels,
              in-room dining, or assistance in your preferred language.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <ChatMessageBubble key={msg._id} message={msg} />
        ))}

        {(aiTyping || sending) && (
          <div className="text-xs text-stone-500 italic pl-11 animate-pulse">
            Concierge is preparing a response...
          </div>
        )}

        {chatError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
            {chatError}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Bottom Composer + Quick Replies */}
      <div className="border-t border-stone-200 bg-white p-3.5 space-y-2.5">
        <QuickReplyBar
          chips={quickReplies}
          disabled={sending}
          onSelect={(prompt) => void sendMessageText(prompt)}
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessageText(draftText);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            maxLength={1000}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="Write a message or room request in any language..."
            className="flex-1 rounded-xl border border-stone-300 bg-ivory-50 px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-champagne-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !draftText.trim()}
            className="inline-flex items-center justify-center rounded-xl bg-espresso-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-espresso-800 disabled:opacity-40 shadow-sm transition"
          >
            <Send className="h-4 w-4 text-champagne-200" />
          </button>
        </form>
      </div>
    </div>
  );
};
