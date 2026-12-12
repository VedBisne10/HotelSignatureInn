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
    <div className="flex items-center gap-2 overflow-x-auto pb-1.5 pt-0.5 no-scrollbar">
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(chip.prompt)}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-full border-2 border-[#DFC484] bg-gradient-to-b from-[#FFFDF7] to-[#FBF5E6] px-3.5 py-1.5 text-xs font-bold text-[#111111] shadow-[0_3px_0_#DFC484] hover:bg-[#C89B3C] hover:from-[#D9AE4E] hover:to-[#C89B3C] hover:-translate-y-0.5 hover:shadow-[0_4px_0_#9A7018] active:translate-y-0.5 active:shadow-[0_1px_0_#9A7018] disabled:opacity-50 transition-all duration-150"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#9A7018]" />
          {chip.label}
        </button>
      ))}
    </div>
  );
};
