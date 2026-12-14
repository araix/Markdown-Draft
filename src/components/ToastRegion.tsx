import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { ToastItem } from '@/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface ToastRegionProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const timerRef = useRef<number | null>(null);
  const pausedRef = useRef(false);

  const startTimer = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (!pausedRef.current) onDismiss(toast.id);
    }, toast.actionLabel ? 6500 : 3800);
  };

  useEffect(() => {
    startTimer();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast.id]);

  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
        startTimer();
      }}
      onFocus={() => {
        pausedRef.current = true;
      }}
      onBlur={() => {
        pausedRef.current = false;
        startTimer();
      }}
      className={cn(
        'pointer-events-auto flex items-center gap-2 rounded-md border border-border border-l-2 bg-card px-3 py-2 text-xs text-card-foreground shadow-lg',
        toast.tone === 'success' && 'border-l-success',
        toast.tone === 'error' && 'border-l-destructive',
        toast.tone === 'info' && 'border-l-primary',
      )}
    >
      <span className="min-w-0 flex-1 leading-snug">{toast.message}</span>
      {toast.actionLabel && toast.onAction && (
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => {
            toast.onAction?.();
            onDismiss(toast.id);
          }}
        >
          {toast.actionLabel}
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
    </div>
  );
}

export function ToastRegion({ toasts, onDismiss }: ToastRegionProps) {
  return (
    <div
      role="region"
      aria-label="Notifications"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-[min(360px,calc(100vw-24px))] flex-col-reverse gap-2"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
