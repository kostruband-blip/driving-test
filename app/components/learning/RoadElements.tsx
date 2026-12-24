import type { RoadElement } from "@/domain/content/road-element";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { useI18n } from "~/i18n/context";
import { MarkingScheme } from "./MarkingScheme";
import { pictureUrl } from "./QuestionPictures";
import styles from "./RoadElements.module.css";

export function RoadElementPicture({ element, alt = "" }: { element: RoadElement; alt?: string }) {
  if (element.picture) {
    return <img src={pictureUrl(element.picture)} width={element.picture.width} height={element.picture.height} alt={alt} loading="lazy" />;
  }
  return element.drawing ? <MarkingScheme drawing={element.drawing} /> : null;
}

/** Signs or markings with their number, name and meaning. */
export function RoadElements({ elements, heading: Heading = "h2" }: { elements: readonly RoadElement[]; heading?: "h2" | "h3" }) {
  const { locale, t } = useI18n();
  return (
    <ul className={styles.list}>
      {elements.map((element) => (
        <li key={element.id} className={styles.item}>
          <div className={styles.picture}><RoadElementPicture element={element} /></div>
          <div className="stack-s">
            <Heading className={styles.title}><span className={styles.code}>{element.code}</span> {element.title[locale]}</Heading>
            <p>{element.meaning[locale]}</p>
            <p className="small">
              <ExternalLink href={element.officialRef.url}>{t.signs.norm(element.officialRef.point)}</ExternalLink>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
