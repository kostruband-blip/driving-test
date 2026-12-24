import type { Question } from "@/domain/content/schema";
import { useI18n } from "~/i18n/context";
import { pictureUrl } from "./pictures";
import { ZoomablePicture } from "./PictureViewer";
import styles from "./learning.module.css";

export function QuestionPictures({ question }: { question: Question }) {
  const { t } = useI18n();
  if (question.images.length === 0) return null;
  return (
    <div className={styles.pictures}>
      {question.images.map((image) => (
        <ZoomablePicture key={image.src} image={image}>
          <img src={pictureUrl(image)} width={image.width} height={image.height} alt={t.quiz.pictureAlt} loading="lazy" data-small={image.width < 200 || undefined} />
        </ZoomablePicture>
      ))}
    </div>
  );
}
