import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";

import { useI18n } from "~/i18n/context";
import { IconButton } from "./IconButton";
import styles from "./Dialog.module.css";

/**
 * Built on the native <dialog>: focus is trapped, the page behind is inert and
 * Escape closes it, without any library.
 */
function NativeDialog({
  open,
  onClose,
  className,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  className: string | undefined;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { t } = useI18n();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={titleId}
      onClose={() => {
        if (open) onClose();
      }}
      onClick={(event) => {
        // A click on the backdrop targets the dialog element itself.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open ? (
        <div className={styles.panel}>
          <div className={styles.head}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            <IconButton label={t.common.close} onClick={onClose}>
              <X size={20} aria-hidden />
            </IconButton>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}

export function Modal(props: { open: boolean; onClose: () => void; title: string; children: ReactNode; actions?: ReactNode }) {
  const { actions, children, ...rest } = props;
  return (
    <NativeDialog {...rest} className={styles.modal}>
      <div className={styles.body}>{children}</div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </NativeDialog>
  );
}

/** A plain dialog whose content fills it; `full` takes the whole screen. */
export function Dialog({ size, children, ...rest }: { open: boolean; onClose: () => void; title: string; size: "full"; children: ReactNode }) {
  return <NativeDialog {...rest} className={styles[size]}>{children}</NativeDialog>;
}

export function Drawer(props: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { children, ...rest } = props;
  return (
    <NativeDialog {...rest} className={styles.drawer}>
      <div className={styles.body}>{children}</div>
    </NativeDialog>
  );
}
