import type { Question } from "@/domain/content/schema";
import { useI18n } from "~/i18n/context";
import styles from "./learning.module.css";

export const pictureUrl = (image: Question["images"][number]) => `${import.meta.env.BASE_URL}${image.src}`;

export function QuestionPictures({ question }: { question: Question }) {
  const { t } = useI18n();
  if (question.images.length === 0) return null;
  return (
    <div className={styles.pictures}>
      {question.images.map((image) => (
        <img key={image.src} src={pictureUrl(image)} width={image.width} height={image.height} alt={t.quiz.pictureAlt} loading="lazy" />
      ))}
    </div>
  );
}
