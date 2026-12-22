import { CircleCheck, X } from "lucide-react";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";

import styles from "./Toast.module.css";

const ToastContext = createContext<(message: string) => void>(() => undefined);

export const useToast = () => useContext(ToastContext);

/** One polite, self-dismissing confirmation of something the user just did. */
export function ToastProvider({ children, closeLabel }: { children: ReactNode; closeLabel: string }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const show = useCallback((message: string) => setToast({ id: Date.now(), message }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {toast ? (
          <div key={toast.id} className={styles.toast}>
            <CircleCheck size={18} aria-hidden />
            <span>{toast.message}</span>
            <button type="button" className={styles.close} aria-label={closeLabel} onClick={() => setToast(null)}>
              <X size={16} aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
    </ToastContext>
  );
}
