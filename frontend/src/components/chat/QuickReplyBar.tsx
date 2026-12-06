import React from 'react';
import { Sparkles } from 'lucide-react';
import { QuickReplyChip } from '../../types';

interface QuickReplyBarProps {
  chips: QuickReplyChip[];
  disabled?: boolean;
  onSelect: (prompt: string) => void;
}

export const QuickReplyBar: React.FC<QuickReplyBarProps> = ({
  chips,
  disabled,
  onSelect,
}) => {
  if (chips.length === 0) return null;

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(chip.prompt)}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-full border-2 border-[#DFC484] bg-[#FBF5E6] px-3.5 py-1.5 text-xs font-bold text-[#111111] hover:bg-[#C89B3C] disabled:opacity-50 transition"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#9A7018]" />
          {chip.label}
        </button>
      ))}
    </div>
  );
};
