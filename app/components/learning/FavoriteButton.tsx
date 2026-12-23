import { Star } from "lucide-react";

import { IconButton } from "~/components/ui/IconButton";
import { useToast } from "~/components/ui/Toast";
import { useI18n } from "~/i18n/context";
import { useAppState, useFavorites } from "~/state/app-state";
import { useScope } from "~/state/scope-context";
import styles from "./learning.module.css";

/** The star of one question. The label says what a press will do, so no pressed state is needed. */
export function FavoriteButton({ questionId, topicId }: { questionId: string; topicId: string }) {
  const { t } = useI18n();
  const { scope } = useScope();
  const { toggleFavorite } = useAppState();
  const favorites = useFavorites(scope);
  const toast = useToast();
  const starred = favorites !== null && questionId in favorites.questions;
  return (
    <IconButton
      label={starred ? t.favorites.remove : t.favorites.add}
      className={starred ? styles.starred : undefined}
      disabled={favorites === null}
      onClick={() => {
        toggleFavorite(scope, questionId, topicId).then(
          () => toast(starred ? t.favorites.removed : t.favorites.added),
          () => toast(t.storage.notSaved, "error"),
        );
      }}
    >
      <Star size={22} aria-hidden />
    </IconButton>
  );
}
