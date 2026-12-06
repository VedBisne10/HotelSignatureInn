import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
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
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    staffApi
      .get<ApiSuccessResponse<{ stayId: string; messages: ChatMessage[] }>>(`/chat/stay/${stayId}`)
      .then((res) => setMessages(res.data.data.messages))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load chat transcript')))
      .finally(() => setLoading(false));
  }, [stayId]);

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-ivory-100 border border-stone-200 rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-luxury-lg">
        <div className="flex items-center justify-between border-b border-stone-200 bg-white rounded-t-3xl px-6 py-4">
          <div>
            <h3 className="font-serif text-lg font-semibold text-stone-900">
              Room {roomNumber} — Guest Concierge Chat Log
            </h3>
            <p className="text-xs text-stone-500">Live conversation history for Front Desk assistance</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-stone-200 bg-ivory-100 p-2 text-stone-500 hover:text-stone-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-3.5">
          {loading ? (
            <p className="text-xs text-stone-500 text-center py-8">Loading transcript...</p>
          ) : error ? (
            <p className="text-xs text-rose-600 text-center py-8">{error}</p>
          ) : messages.length === 0 ? (
            <p className="text-xs text-stone-500 text-center py-8">No messages recorded yet.</p>
          ) : (
            messages.map((m) => (
              <div
                key={m._id}
                className={`flex flex-col ${m.sender === 'guest' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-sm ${
                    m.sender === 'guest'
                      ? 'bg-espresso-900 text-white'
                      : 'bg-white text-stone-800 border border-stone-200'
                  }`}
                >
                  {m.guestName && m.sender === 'guest' && (
                    <div className="text-[10px] text-champagne-200 font-semibold mb-0.5">
                      {m.guestName}
                    </div>
                  )}
                  <div>{m.text}</div>
                </div>
                <span className="text-[10px] text-stone-400 mt-1 px-1">
                  {m.sender.toUpperCase()} •{' '}
                  {new Date(m.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
