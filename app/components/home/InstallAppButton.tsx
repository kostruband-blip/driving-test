import { Download } from "lucide-react";
import { useEffect, useState } from "react";

import { useI18n } from "~/i18n/context";
import { Button } from "~/components/ui/Button";
import { Modal } from "~/components/ui/Dialog";
import styles from "./InstallAppButton.module.css";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type NavigatorWithStandalone = Navigator & { standalone?: boolean };

/** Offers the browser's install prompt, or explains how to install on iOS. */
export function InstallAppButton({ className }: { className?: string }) {
  const { t } = useI18n();
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [instructions, setInstructions] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as NavigatorWithStandalone).standalone === true;
    if (standalone) setInstalled(true);

    const beforeInstall = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const appInstalled = () => {
      setInstalled(true);
      setPrompt(null);
      setInstructions(false);
    };
    window.addEventListener("beforeinstallprompt", beforeInstall);
    window.addEventListener("appinstalled", appInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", beforeInstall);
      window.removeEventListener("appinstalled", appInstalled);
    };
  }, []);

  if (installed) return null;

  const install = async () => {
    if (!prompt) {
      setInstructions(true);
      return;
    }
    const current = prompt;
    setPrompt(null);
    try {
      // Keep this call in the click gesture: browsers require it for the native prompt.
      await current.prompt();
      await current.userChoice;
    } catch {
      setInstructions(true);
    }
  };

  return (
    <>
      <Button
        variant="secondary"
        className={className}
        icon={<Download size={20} aria-hidden />}
        onClick={install}
        aria-label={t.home.installLabel}
        title={t.home.installLabel}
        aria-haspopup={prompt ? undefined : "dialog"}
      >
        <span>{t.home.install}</span>
      </Button>
      <Modal
        open={instructions}
        onClose={() => setInstructions(false)}
        title={t.home.installLabel}
        actions={
          <Button variant="secondary" onClick={() => setInstructions(false)}>
            {t.common.close}
          </Button>
        }
      >
        <p className={styles.instructions}>{t.home.installInstructions}</p>
      </Modal>
    </>
  );
}
