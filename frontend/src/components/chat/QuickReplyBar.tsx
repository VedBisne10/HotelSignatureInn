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
          className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-champagne-200 bg-champagne-50/80 px-3.5 py-1.5 text-xs font-medium text-stone-800 hover:bg-champagne-100 hover:border-champagne-500/50 disabled:opacity-50 transition"
        >
          <Sparkles className="h-3 w-3 text-champagne-600" />
          {chip.label}
        </button>
      ))}
    </div>
  );
};
