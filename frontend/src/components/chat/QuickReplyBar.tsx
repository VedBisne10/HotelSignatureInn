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
    <div className="flex items-center gap-4 overflow-x-auto pb-1 pt-0.5 no-scrollbar">
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(chip.prompt)}
          className="btn-outline shrink-0 !text-xs !px-1 !py-1"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#C89B3C]" />
          {chip.label}
        </button>
      ))}
    </div>
  );
};
