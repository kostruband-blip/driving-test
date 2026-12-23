import { Button } from "~/components/ui/Button";
import { ErrorState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";

/** The page could not load its questions: say so and let the learner try again. */
export function BankError({ title, onRetry }: { title: string; onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <ErrorState title={title} actions={<Button onClick={onRetry}>{t.bank.retry}</Button>}>
      <p>{t.bank.failed}</p>
    </ErrorState>
  );
}
