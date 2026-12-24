import { Minus, Plus, ZoomIn } from "lucide-react";
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from "react";

import type { Question } from "@/domain/content/schema";
import { Dialog } from "~/components/ui/Dialog";
import { IconButton } from "~/components/ui/IconButton";
import { useI18n } from "~/i18n/context";
import { pictureUrl } from "./pictures";
import styles from "./PictureViewer.module.css";

type Picture = Question["images"][number];
const SCALES = [1, 1.5, 2, 3, 4] as const;

/** A picture that opens in a window of the size of the screen. `children` is the picture in the page. */
export function ZoomablePicture({ image, children, style }: { image: Picture; children: ReactNode; style?: CSSProperties }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={styles.trigger} style={style} onClick={() => setOpen(true)} aria-haspopup="dialog">
        {children}
        <span className={styles.badge} aria-hidden><ZoomIn size={18} /></span>
        <span className="visually-hidden">{t.quiz.zoom.open}</span>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t.quiz.zoom.title} size="full">
        <Viewer image={image} />
      </Dialog>
    </>
  );
}

function Viewer({ image }: { image: Picture }) {
  const { t } = useI18n();
  const stage = useRef<HTMLDivElement>(null);
  const [level, setLevel] = useState(0);
  const scale = SCALES[level]!;

  // On a phone the whole picture is no larger than on the page, so it opens closer.
  useLayoutEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) setLevel(2);
  }, []);
  // Each step keeps the middle of the picture in the middle of the window.
  useLayoutEffect(() => {
    const box = stage.current;
    if (!box) return;
    box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
    box.scrollTop = (box.scrollHeight - box.clientHeight) / 2;
  }, [level]);

  return (
    <>
      {/* Focusable, so that the arrow keys can scroll it. */}
      <div ref={stage} className={styles.stage} tabIndex={0} role="group" aria-label={t.quiz.zoom.title}>
        <img
          src={pictureUrl(image)}
          alt={t.quiz.pictureAlt}
          width={image.width}
          height={image.height}
          className={styles.large}
          style={{ "--scale": scale, "--ratio": image.width / image.height } as CSSProperties}
        />
      </div>
      <div className={styles.controls}>
        <IconButton label={t.quiz.zoom.out} disabled={level === 0} onClick={() => setLevel(level - 1)}><Minus size={22} aria-hidden /></IconButton>
        <span role="status">{Math.round(scale * 100)}%</span>
        <IconButton label={t.quiz.zoom.in} disabled={level === SCALES.length - 1} onClick={() => setLevel(level + 1)}><Plus size={22} aria-hidden /></IconButton>
      </div>
    </>
  );
}
