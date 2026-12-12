import React from 'react';
import { Sparkles, User } from 'lucide-react';
import { ChatMessage } from '../../types';

export const ChatMessageBubble: React.FC<{ message: ChatMessage }> = ({ message }) => {
  const isGuest = message.sender === 'guest';

  return (
    <div
      className={`flex items-end gap-2.5 ${
        isGuest ? 'flex-row-reverse animate-chat-guest' : 'flex-row animate-chat-ai'
      }`}
    >
      <div
        className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center border shadow-sm transition-transform duration-200 hover:scale-110 ${
          isGuest
            ? 'bg-[#111111] border-[#111111] text-[#C89B3C]'
            : 'bg-[#FBF5E6] border-[#DFC484] text-[#9A7018]'
        }`}
      >
        {isGuest ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
      </div>

      <div className={`max-w-[82%] flex flex-col ${isGuest ? 'items-end' : 'items-start'}`}>
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap transition-transform duration-200 hover:-translate-y-0.5 ${
            isGuest
              ? 'bg-gradient-to-b from-[#222222] to-[#111111] text-white rounded-br-sm shadow-[0_8px_20px_-6px_rgba(17,17,17,0.42),0_2px_0_#C89B3C]'
              : 'bg-white border border-[#E2DACB] text-[#111111] rounded-bl-sm shadow-[0_8px_20px_-8px_rgba(17,17,17,0.12),0_2px_0_#E2DACB]'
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
