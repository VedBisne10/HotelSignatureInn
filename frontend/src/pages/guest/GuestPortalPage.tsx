import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Building2,
  ClipboardCheck,
  LogOut,
  Send,
  ShieldAlert,
  Sparkles,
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

  const [roomNumber, setRoomNumber] = useState('');
  const [lastName, setLastName] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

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
      return exists
        ? prev.map((r) => (r._id === incoming._id ? incoming : r))
        : [incoming, ...prev];
    });
  }, []);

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

  useEffect(() => {
    if (!socket) return;

    const onNewMessage = (msg: ChatMessage) => appendUniqueMessage(msg);
    const onTyping = (payload: { isTyping: boolean }) => setAiTyping(Boolean(payload.isTyping));
    const onReqChange = (req: ServiceRequest) => upsertRequest(req);
    const onCheckedOut = () => {
      clearGuestAuth();
      setQrExpiredMessage(
        'Your stay has been checked out. Thank you for staying at Hotel Signature Inn!'
      );
    };

    const onChatCleared = () => setMessages([]);
    const onReqDeleted = (payload: { requestId: string }) =>
      setRequests((prev) => prev.filter((r) => r._id !== payload.requestId));

    socket.on(SOCKET_EVENTS.CHAT_NEW_MESSAGE, onNewMessage);
    socket.on(SOCKET_EVENTS.CHAT_AI_TYPING, onTyping);
    socket.on(SOCKET_EVENTS.CHAT_CLEARED, onChatCleared);
    socket.on(SOCKET_EVENTS.REQUEST_CREATED, onReqChange);
    socket.on(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, onReqChange);
    socket.on(SOCKET_EVENTS.REQUEST_COMPLETED, onReqChange);
    socket.on(SOCKET_EVENTS.REQUEST_DELETED, onReqDeleted);
    socket.on(SOCKET_EVENTS.STAY_CHECKED_OUT, onCheckedOut);

    return () => {
      socket.off(SOCKET_EVENTS.CHAT_NEW_MESSAGE, onNewMessage);
      socket.off(SOCKET_EVENTS.CHAT_AI_TYPING, onTyping);
      socket.off(SOCKET_EVENTS.CHAT_CLEARED, onChatCleared);
      socket.off(SOCKET_EVENTS.REQUEST_CREATED, onReqChange);
      socket.off(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, onReqChange);
      socket.off(SOCKET_EVENTS.REQUEST_COMPLETED, onReqChange);
      socket.off(SOCKET_EVENTS.REQUEST_DELETED, onReqDeleted);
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

  if (qrCheckLoading) {
    return (
      <div className="min-h-screen bg-[#F9F6F0] flex items-center justify-center p-6">
        <div className="text-sm font-semibold text-neutral-700">
          Loading Hotel Concierge...
        </div>
      </div>
    );
  }

  if (qrExpiredMessage) {
    return (
      <div className="min-h-screen bg-[#F9F6F0] flex items-center justify-center p-6">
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
      <div className="min-h-screen bg-[#F9F6F0] flex items-center justify-center p-4">
        <form
          onSubmit={(e) => void handleVerifySubmit(e)}
          className="card-surface max-w-md w-full p-7 md:p-8 space-y-5 border-t-4 border-t-[#C89B3C]"
        >
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#9A7018]">
                24/7 Guest Concierge
              </div>
              <h1 className="font-serif text-xl font-bold text-[#111111]">{hotelName}</h1>
            </div>
          </div>

          <p className="text-sm text-neutral-700 leading-relaxed">
            Enter your <strong>Room Number</strong> and <strong>Last Name</strong> to chat with our
            AI Concierge or order room service in any language.
          </p>

          {verifyError && (
            <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-medium text-red-700">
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
            {verifying ? 'Entering Chat...' : 'Start Chatting'}
          </button>
        </form>
      </div>
    );
  }

  const openRequestsCount = requests.filter(
    (r) => r.status === 'pending' || r.status === 'in_progress'
  ).length;

  return (
    <div className="h-screen bg-[#F9F6F0] flex flex-col max-w-3xl mx-auto border-x border-[#E2DACB]">
      {/* Header */}
      <header className="border-b border-[#E2DACB] bg-white px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif text-base font-bold text-[#111111]">{hotelName}</span>
              <span className="rounded-md bg-[#111111] px-2 py-0.5 text-xs font-bold text-[#F5D061]">
                Room {guestSession.roomNumber}
              </span>
            </div>
            <div className="text-xs text-neutral-600">
              {guestSession.firstName} {guestSession.lastName} •{' '}
              <span className={isConnected ? 'text-emerald-700 font-semibold' : 'text-neutral-500'}>
                {isConnected ? 'Online' : 'Connecting...'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRequestsDrawer((v) => !v)}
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

          <button
            type="button"
            title="Exit"
            onClick={clearGuestAuth}
            className="btn-outline !p-2"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Collapsible Requests List */}
      {showRequestsDrawer && (
        <div className="border-b border-[#E2DACB] bg-[#FBF5E6] px-4 py-3 max-h-56 overflow-y-auto space-y-2">
          <div className="text-xs font-bold text-[#111111]">
            Room {guestSession.roomNumber} Requests
          </div>
          {requests.length === 0 ? (
            <p className="text-xs text-neutral-600 py-1">No requests yet.</p>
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
                  <div className="text-[#111111] font-semibold truncate">{req.summaryText}</div>
                </div>
                <RequestStatusBadge status={req.status} />
              </div>
            ))
          )}
        </div>
      )}

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="card-surface p-6 text-center space-y-2 my-4">
            <div className="mx-auto h-10 w-10 rounded-full bg-[#FBF5E6] border border-[#DFC484] flex items-center justify-center text-[#9A7018]">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="font-serif text-lg font-bold text-[#111111]">
              Welcome, {guestSession.firstName}!
            </p>
            <p className="text-xs text-neutral-600 max-w-md mx-auto leading-relaxed">
              Ask about our menu, Wi-Fi, or timings—or simply text what you need in Room{' '}
              {guestSession.roomNumber} (towels, food, cleaning, etc.) in any language.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <ChatMessageBubble key={msg._id} message={msg} />
        ))}

        {(aiTyping || sending) && (
          <div className="text-xs font-medium text-neutral-600 italic pl-11">
            Concierge is replying...
          </div>
        )}

        {chatError && (
          <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {chatError}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Bottom Input & Quick Buttons */}
      <div className="border-t border-[#E2DACB] bg-white p-3.5 space-y-2.5">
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
            placeholder="Type your message or room request here..."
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
  );
};
