import React from 'react';
import { Sparkles, User } from 'lucide-react';
import { ChatMessage } from '../../types';

export const ChatMessageBubble: React.FC<{ message: ChatMessage }> = ({ message }) => {
  const isGuest = message.sender === 'guest';

  return (
    <div className={`flex items-end gap-2.5 ${isGuest ? 'flex-row-reverse' : 'flex-row'}`}>
      <div
        className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center border shadow-sm ${
          isGuest
            ? 'bg-espresso-900 border-espresso-800 text-champagne-200'
            : 'bg-champagne-50 border-champagne-200 text-champagne-600'
        }`}
      >
        {isGuest ? <User className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
      </div>

      <div className={`max-w-[80%] flex flex-col ${isGuest ? 'items-end' : 'items-start'}`}>
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
            isGuest
              ? 'bg-espresso-900 text-white rounded-br-sm'
              : 'bg-white border border-stone-200/90 text-stone-800 rounded-bl-sm'
          }`}
        >
          {isGuest && message.guestName && (
            <div className="text-[10px] font-semibold text-champagne-200 mb-0.5">
              {message.guestName}
            </div>
          )}
          <div>{message.text}</div>
        </div>
        <span className="text-[10px] text-stone-400 mt-1 px-1">
          {new Date(message.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
          {message.detectedLanguage && message.detectedLanguage !== 'en'
            ? ` • ${message.detectedLanguage.toUpperCase()}`
            : ''}
        </span>
      </div>
    </div>
  );
};
