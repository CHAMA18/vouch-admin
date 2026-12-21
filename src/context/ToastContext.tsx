import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

type ToastTone = 'success' | 'error' | 'info';

interface ToastInput {
  title: string;
  message?: string;
  tone?: ToastTone;
}

interface ToastItem extends ToastInput {
  id: number;
  tone: ToastTone;
}

interface ToastContextValue {
  toast: (input: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_STYLES: Record<ToastTone, { icon: typeof CheckCircle2; ring: string; iconColor: string }> = {
  success: { icon: CheckCircle2, ring: 'rgba(200, 241, 105, 0.32)', iconColor: '#C8F169' },
  error: { icon: AlertTriangle, ring: 'rgba(255, 122, 89, 0.34)', iconColor: '#FF8B6E' },
  info: { icon: Info, ring: 'rgba(143, 199, 255, 0.3)', iconColor: '#8FC7FF' },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((input: ToastInput) => {
    const id = nextId.current++;
    const item: ToastItem = { ...input, id, tone: input.tone ?? 'success' };
    setToasts((current) => [...current.slice(-3), item]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((entry) => entry.id !== id));
    }, 5000);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2.5 sm:bottom-6 sm:right-6">
        <AnimatePresence initial={false}>
          {toasts.map((item) => {
            const style = TONE_STYLES[item.tone];
            const Icon = style.icon;
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto relative overflow-hidden rounded-[10px] border border-strong bg-raised p-3.5 pr-10 shadow-[var(--shadow-lift)]"
                style={{ borderColor: style.ring }}
                role="status"
              >
                <div className="flex items-start gap-3">
                  <span
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{ background: 'var(--hover)', color: style.iconColor }}
                  >
                    <Icon size={15} strokeWidth={2.4} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-extrabold leading-snug text-fg">{item.title}</p>
                    {item.message ? <p className="mt-0.5 text-[12px] font-medium leading-relaxed text-muted">{item.message}</p> : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  className="absolute right-2.5 top-3 flex h-6 w-6 items-center justify-center rounded-full text-faint transition hover:bg-[var(--hover)] hover:text-fg"
                  aria-label="Dismiss notification"
                >
                  <X size={13} strokeWidth={2.4} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
