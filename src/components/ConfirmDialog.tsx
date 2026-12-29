import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Loader2, LogOut, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'gold' | 'neutral';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, loading, onCancel]);

  if (!open) return null;

  const isDanger = tone === 'danger';
  const isGold = tone === 'gold';

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div
        aria-hidden="true"
        onClick={() => !loading && onCancel()}
        className="anim-fade-in fixed inset-0 bg-[#111111]/65 backdrop-blur-[3px]"
      />
      <div className="anim-scale-in relative z-10 w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl border border-[#EAEAEA] bg-[#FFFFFF] p-5 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
              isDanger
                ? 'border-[#DC3545]/25 bg-[#DC3545]/8 text-[#DC3545]'
                : isGold
                  ? 'border-[#C9A227]/35 bg-[#C9A227]/12 text-[#8C6D11]'
                  : 'border-[#EAEAEA] bg-[#F8F8F6] text-[#111111]'
            }`}
          >
            {tone === 'gold' ? <LogOut className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Close dialog"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#777777] hover:bg-[#F8F8F6] hover:text-[#111111] disabled:opacity-40 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2
          id="confirm-dialog-title"
          className="mt-4 text-lg font-extrabold tracking-tight text-[#111111]"
        >
          {title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#777777]">{description}</p>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="w-full sm:w-auto rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#111111] hover:bg-[#F8F8F6] disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold disabled:opacity-60 cursor-pointer ${
              isDanger
                ? 'bg-[#DC3545] text-white hover:bg-[#b82534]'
                : isGold
                  ? 'bg-[#C9A227] text-[#111111] hover:bg-[#E4C76B]'
                  : 'bg-[#111111] text-white hover:bg-[#252525]'
            }`}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
