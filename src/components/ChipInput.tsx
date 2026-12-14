import { useRef, useState, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface ChipInputProps {
  id: string;
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  suggestions?: string[];
  placeholder?: string;
  variant?: 'category' | 'tag';
}

export function ChipInput({
  id,
  label,
  values,
  onChange,
  suggestions = [],
  placeholder = 'Add item…',
  variant = 'tag',
}: ChipInputProps) {
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const addValue = (raw: string) => {
    const cleaned = raw.trim().replace(/^,+|,+$/g, '');
    if (!cleaned) return;
    const exists = values.some((v) => v.toLowerCase() === cleaned.toLowerCase());
    if (!exists) {
      onChange([...values, cleaned]);
    }
    setDraft('');
  };

  const removeAt = (index: number) => {
    onChange(values.filter((_, i) => i !== index));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (draft.trim()) addValue(draft);
    } else if (e.key === 'Backspace' && !draft && values.length > 0) {
      removeAt(values.length - 1);
    }
  };

  const remainingSuggestions = suggestions
    .filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()))
    .slice(0, 6);

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div
        onClick={() => inputRef.current?.focus()}
        className="flex min-h-8 w-full cursor-text flex-wrap items-center gap-1 rounded-md border border-input bg-card px-2 py-1 shadow-xs transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25"
      >
        {values.map((val, idx) => (
          <Badge
            key={`${val}-${idx}`}
            variant={variant === 'category' ? 'default' : 'secondary'}
            className="gap-1 py-0.5 pl-2 pr-1 text-[11px] font-medium"
          >
            <span>{val}</span>
            <button
              type="button"
              aria-label={`Remove ${val}`}
              onClick={(e) => {
                e.stopPropagation();
                removeAt(idx);
              }}
              className="grid h-3.5 w-3.5 place-items-center rounded-full opacity-75 hover:bg-black/15 hover:opacity-100 dark:hover:bg-white/20"
            >
              <X className="h-2.5 w-2.5" aria-hidden="true" />
            </button>
          </Badge>
        ))}
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addValue(draft);
          }}
          placeholder={values.length === 0 ? placeholder : 'Add…'}
          aria-describedby={`${id}-hint`}
          className="min-w-[84px] flex-1 bg-transparent py-0.5 text-[12.5px] text-foreground outline-none placeholder:text-muted-foreground/80"
        />
      </div>
      <span id={`${id}-hint`} className="visually-hidden">
        Press Enter or comma to add a {variant}. Press Backspace on an empty input to remove the last item.
      </span>
      {remainingSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] text-muted-foreground">Quick add:</span>
          {remainingSuggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => addValue(s)}
              className={cn(
                'rounded border border-border bg-card px-1.5 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-ring hover:bg-accent hover:text-foreground',
              )}
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
