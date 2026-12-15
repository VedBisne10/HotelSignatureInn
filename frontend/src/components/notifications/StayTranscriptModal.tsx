import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage, staffApi } from '../../services/api';
import { ApiSuccessResponse, ChatMessage } from '../../types';

interface StayTranscriptModalProps {
  stayId: string;
  roomNumber: string;
  onClose: () => void;
}

export const StayTranscriptModal: React.FC<StayTranscriptModalProps> = ({
  stayId,
  roomNumber,
  onClose,
}) => {
  const { staffUser } = useAuth();
  const isAdmin = staffUser?.role === 'admin';

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    staffApi
      .get<ApiSuccessResponse<{ stayId: string; messages: ChatMessage[] }>>(`/chat/stay/${stayId}`)
      .then((res) => setMessages(res.data.data.messages))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load chat transcript')))
      .finally(() => setLoading(false));
  }, [stayId]);

  const handleDeleteSingleMessage = async (messageId: string) => {
    setDeletingMsgId(messageId);
    setError(null);
    try {
      await staffApi.delete(`/chat/message/${messageId}`);
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete chat message'));
    } finally {
      setDeletingMsgId(null);
    }
  };

  const handleClearChat = async () => {
    if (
      !window.confirm(
        `Clear all chat messages for Room ${roomNumber}? This action cannot be undone.`
      )
    ) {
      return;
    }

    setClearing(true);
    setError(null);
    try {
      await staffApi.delete(`/chat/stay/${stayId}`);
      setMessages([]);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete chat history'));
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#F9F6F0] border-2 border-[#C89B3C] rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl animate-pop-in-3d">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DACB] bg-white rounded-t-3xl px-6 py-4">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#111111]">
              Room {roomNumber} — Chat History
            </h3>
            {isAdmin && messages.length > 0 && (
              <p className="text-[11px] text-neutral-500">
                Click the trash icon beside any message to delete a single chat, or Clear All.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && messages.length > 0 && (
              <button
                type="button"
                disabled={clearing}
                onClick={() => void handleClearChat()}
                className="btn-danger !py-1.5 !px-3 !text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {clearing ? 'Clearing...' : 'Clear All'}
              </button>
            )}
            <button type="button" onClick={onClose} className="btn-outline !p-2">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-6 mt-3 rounded-xl bg-red-50 border border-red-300 px-3.5 py-2 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {loading ? (
            <p className="text-xs text-neutral-600 text-center py-8">Loading chat...</p>
          ) : messages.length === 0 ? (
            <p className="text-xs text-neutral-600 text-center py-8">No messages in this chat.</p>
          ) : (
            messages.map((m) => {
              const isGuest = m.sender === 'guest';
              return (
                <div
                  key={m._id}
                  className={`flex items-center gap-2 ${
                    isGuest ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {isAdmin && isGuest && (
                    <button
                      type="button"
                      disabled={deletingMsgId === m._id}
                      onClick={() => void handleDeleteSingleMessage(m._id)}
                      title="Delete this single chat message"
                      aria-label="Delete single chat message"
                      className="btn-danger !p-1.5 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <div
                    className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-sm ${
                      isGuest
                        ? 'bg-[#111111] text-white'
                        : 'bg-white text-[#111111] border border-[#E2DACB]'
                    }`}
                  >
                    {m.guestName && isGuest && (
                      <div className="text-[10px] text-[#F5D061] font-bold mb-0.5">
                        {m.guestName}
                      </div>
                    )}
                    <div className="whitespace-pre-wrap">{m.text}</div>
                  </div>

                  {isAdmin && !isGuest && (
                    <button
                      type="button"
                      disabled={deletingMsgId === m._id}
                      onClick={() => void handleDeleteSingleMessage(m._id)}
                      title="Delete this single chat message"
                      aria-label="Delete single chat message"
                      className="btn-danger !p-1.5 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
