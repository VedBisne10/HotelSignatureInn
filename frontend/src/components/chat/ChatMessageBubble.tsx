import React from 'react';
import { Sparkles, User } from 'lucide-react';
import { ChatMessage } from '../../types';

export const ChatMessageBubble: React.FC<{ message: ChatMessage }> = ({ message }) => {
  const isGuest = message.sender === 'guest';

  return (
    <div className={`flex items-end gap-2.5 ${isGuest ? 'flex-row-reverse' : 'flex-row'}`}>
      <div
        className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center border ${
          isGuest
            ? 'bg-[#111111] border-[#111111] text-[#C89B3C]'
            : 'bg-[#FBF5E6] border-[#DFC484] text-[#9A7018]'
        }`}
      >
        {isGuest ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
      </div>

      <div className={`max-w-[82%] flex flex-col ${isGuest ? 'items-end' : 'items-start'}`}>
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
            isGuest
              ? 'bg-[#111111] text-white rounded-br-sm'
              : 'bg-white border border-[#E2DACB] text-[#111111] rounded-bl-sm'
          }`}
        >
          {isGuest && message.guestName && (
            <div className="text-[11px] font-semibold text-[#F5D061] mb-0.5">
              {message.guestName}
            </div>
          )}
          <div>{message.text}</div>
        </div>
        <span className="text-[11px] text-neutral-500 mt-1 px-1">
          {new Date(message.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      </div>
    </div>
  );
};
