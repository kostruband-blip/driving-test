import { ArrowRight, RotateCcw, Signpost } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { staticContent } from "@/data/static-content";
import type { RoadElement } from "@/domain/content/road-element";
import { type SignRound, signRounds } from "@/domain/learning/sign-quiz";
import { AnswerOption, type AnswerState } from "~/components/learning/AnswerOption";
import { QuestionCard } from "~/components/learning/QuestionCard";
import { RoadElementPicture } from "~/components/learning/RoadElements";
import elementStyles from "~/components/learning/RoadElements.module.css";
import styles from "~/components/learning/study.module.css";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScope, useScopeLinks } from "~/state/scope-context";
import type { Route } from "./+types/sign-trainer";

/** Runs while the site is built. */
export async function loader({ params }: Route.LoaderArgs) {
  return { signs: (await staticContent.getRoadElements(params.jurisdiction)).filter((element) => element.id.includes(":sign:")) };
}

/** "What is this sign": ten pictures, four names each. Nothing is saved: it is a warm-up, not a statistic. */
export default function SignTrainer({ loaderData: { signs } }: Route.ComponentProps) {
  const { locale, t } = useI18n();
  const { content } = useScope();
  const { to, home } = useScopeLinks();
  const [groupId, setGroupId] = useState("");
  const [sitting, setSitting] = useState<{ id: number; rounds: SignRound[] } | null>(null);
  const select = useId();
  const start = () => setSitting({ id: Date.now(), rounds: signRounds(signs, groupId || null) });

  return (
    <div className="stack">
      <PageHeader
        title={t.signTrainer.title}
        lead={t.signTrainer.lead}
        crumbs={[home, { label: t.learn.title, to: to("learn") }, { label: t.signs.title, to: to("learn/signs") }, { label: t.signTrainer.title }]}
      />
      {signs.length === 0 ? (
        <EmptyState icon={Signpost} title={t.learn.emptyTitle}><p>{t.learn.emptyText}</p></EmptyState>
      ) : sitting ? (
        <Sitting key={sitting.id} rounds={sitting.rounds} onAgain={start} onEnd={() => setSitting(null)} />
      ) : (
        <Card>
          <form className={styles.form} onSubmit={(event) => { event.preventDefault(); start(); }}>
            <div>
              <label htmlFor={select} className={styles.label}>{t.signTrainer.group}</label>
              <select id={select} className={styles.select} value={groupId} onChange={(event) => setGroupId(event.target.value)}>
                <option value="">{t.signTrainer.allGroups}</option>
                {content.signGroups.filter((group) => signs.some((sign) => sign.groupId === group.id)).map((group) => (
                  <option key={group.id} value={group.id}>{group.title[locale]}</option>
                ))}
              </select>
            </div>
            <div className="actions"><Button type="submit" size="lg">{t.signTrainer.start}</Button></div>
          </form>
        </Card>
      )}
    </div>
  );
}

function Sitting({ rounds, onAgain, onEnd }: { rounds: SignRound[]; onAgain: () => void; onEnd: () => void }) {
  const { locale, t } = useI18n();
  const [position, setPosition] = useState(0);
  const [chosen, setChosen] = useState<RoadElement | null>(null);
  const [missed, setMissed] = useState<RoadElement[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: position === 0 }), [position]);

  const round = rounds[position];
  if (!round) {
    return (
      <Card className="stack-s">
        <h2 ref={heading} tabIndex={-1}>{t.signTrainer.done(rounds.length - missed.length, rounds.length)}</h2>
        {missed.length > 0 ? (
          <>
            <p>{t.signTrainer.missed}</p>
            <ul>{missed.map((sign) => <li key={sign.id}>{sign.code} {sign.title[locale]}</li>)}</ul>
          </>
        ) : null}
        <div className="actions">
          <Button icon={<RotateCcw size={18} aria-hidden />} onClick={onAgain}>{t.signTrainer.again}</Button>
          <Button variant="secondary" onClick={onEnd}>{t.signTrainer.another}</Button>
        </div>
      </Card>
    );
  }

  const { sign, options } = round;
  const stateOf = (option: RoadElement): AnswerState => {
    if (!chosen) return "idle";
    if (option.id === sign.id) return "correct";
    return option.id === chosen.id ? "incorrect" : "idle";
  };
  const labelOf = (option: RoadElement) => {
    if (!chosen) return undefined;
    if (option.id === sign.id) return option.id === chosen.id ? t.quiz.yourRight : t.quiz.rightAnswer;
    return option.id === chosen.id ? t.quiz.yourWrong : undefined;
  };
  return (
    <div className="stack-s">
      <QuestionCard
        counter={t.signTrainer.counter(position + 1, rounds.length)}
        text={t.signTrainer.question}
        textRef={heading}
        optionsLabel={t.quiz.options}
        media={<div className={elementStyles.shown}><RoadElementPicture element={sign} alt={t.signTrainer.pictureAlt} /></div>}
        after={chosen ? <p><strong>{sign.code} {sign.title[locale]}.</strong> {sign.meaning[locale]}</p> : null}
        footer={
          <Button
            variant={chosen ? "primary" : "secondary"}
            disabled={!chosen}
            onClick={() => {
              setChosen(null);
              setPosition(position + 1);
            }}
          >
            {position === rounds.length - 1 ? t.signTrainer.finish : t.quiz.next}
            <ArrowRight size={18} aria-hidden />
          </Button>
        }
      >
        {options.map((option, index) => (
          <AnswerOption
            key={option.id}
            number={index + 1}
            label={option.title[locale]}
            state={stateOf(option)}
            stateLabel={labelOf(option)}
            locked={chosen !== null}
            onSelect={() => {
              setChosen(option);
              if (option.id !== sign.id) setMissed((current) => [...current, sign]);
            }}
          />
        ))}
      </QuestionCard>
      <p role="status" className="visually-hidden">{chosen ? (chosen.id === sign.id ? t.quiz.announceRight : t.quiz.announceWrong(options.indexOf(sign) + 1)) : ""}</p>
      <div className="actions"><Button variant="ghost" onClick={onEnd}>{t.signTrainer.stop}</Button></div>
    </div>
  );
}
