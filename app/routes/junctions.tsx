import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { staticContent } from "@/data/static-content";
import type { JunctionScene, Vehicle } from "@/domain/content/junction";
import { type Wait, letterOf, mayGo, turnOf, waitsFor } from "@/domain/learning/junction";
import { JunctionScheme, vehicleColor } from "~/components/learning/JunctionScheme";
import { KeysHint } from "~/components/learning/KeysHint";
import { Button, ButtonLink } from "~/components/ui/Button";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScope, useScopeLinks } from "~/state/scope-context";
import { useAnswerKeys } from "~/state/use-answer-keys";
import { useHydrated } from "~/state/use-hydrated";
import type { Route } from "./+types/junctions";
import styles from "./junctions.module.css";

/** Runs while the site is built. */
export async function loader({ params }: Route.LoaderArgs) {
  return { scenes: await staticContent.getJunctions(params.jurisdiction) };
}

/** Schemes of junctions: the learner says who goes, the vehicles drive off in that order, each step with its rule. */
export default function Junctions({ loaderData: { scenes } }: Route.ComponentProps) {
  const { locale, t } = useI18n();
  const { content } = useScope();
  const { to, home } = useScopeLinks();
  const hydrated = useHydrated();
  const [params, setParams] = useSearchParams();
  const [solved, setSolved] = useState<ReadonlySet<string>>(new Set());
  const stage = useRef<HTMLDivElement>(null);
  const named = hydrated ? scenes.findIndex((scene) => scene.id === params.get("scene")) : -1;
  const index = Math.max(0, named);
  const scene = scenes[index];
  const open = (id: string) => {
    setParams({ scene: id }, { replace: true, preventScrollReset: true });
    stage.current?.scrollIntoView();
    stage.current?.focus({ preventScroll: true });
  };

  return (
    <div className="stack">
      <PageHeader
        title={t.junctions.title}
        lead={t.junctions.lead}
        crumbs={[home, { label: t.scenarios.title, to: to("scenarios") }, { label: t.junctions.title }]}
      />
      {!scene ? <EmptyState title={t.scenarios.emptyTitle}><p>{t.learn.emptyText}</p></EmptyState> : (
        <>
          <div ref={stage} tabIndex={-1} className={styles.anchor}>
            <Stage
              key={scene.id}
              scene={scene}
              counter={t.junctions.counter(index + 1, scenes.length)}
              rules={content.sources.find((source) => source.id === "ua:src:pdr-1306")?.url}
              onSolved={() => setSolved((current) => new Set(current).add(scene.id))}
              onNext={index < scenes.length - 1 ? () => open(scenes[index + 1]!.id) : undefined}
            />
          </div>
          <section aria-labelledby="scenes-title" className="stack-s">
            <h2 id="scenes-title">{t.junctions.all}</h2>
            <ol className={styles.scenes}>
              {scenes.map((item, number) => (
                <li key={item.id}>
                  <button type="button" aria-current={item.id === scene.id ? "true" : undefined} onClick={() => open(item.id)}>
                    <span>{number + 1}.</span>
                    <span>{item.title[locale]}</span>
                    {solved.has(item.id) ? <><Check size={18} aria-hidden /><span className="visually-hidden">{t.junctions.solved}</span></> : null}
                  </button>
                </li>
              ))}
            </ol>
          </section>
          <p className="muted small">{t.junctions.note}</p>
          <div className="actions"><ButtonLink variant="secondary" to={to("practice/topics/pdr-16")}>{t.junctions.practice}</ButtonLink></div>
        </>
      )}
    </div>
  );
}

interface Line {
  key: string;
  text: string;
  points: string[];
}

function Stage({ scene, counter, rules, onSolved, onNext }: {
  scene: JunctionScene;
  counter: string;
  /** Address of the traffic rules. */
  rules: string | undefined;
  onSolved: () => void;
  onNext: (() => void) | undefined;
}) {
  const { locale, t } = useI18n();
  /** Vehicles in the order in which they left. */
  const [gone, setGone] = useState<string[]>([]);
  const [moving, setMoving] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [said, setSaid] = useState<{ right: boolean; title: string; lines: Line[] } | null>(null);
  const done = gone.length === scene.vehicles.length;
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (done) next.current?.focus({ preventScroll: true }); }, [done]);

  const nameOf = (vehicle: Vehicle) => t.junctions.who(vehicle.you ? "you" : vehicle.kind, letterOf(scene, vehicle));
  const lineOf = (vehicle: Vehicle, other: Vehicle, wait: Wait): Line => ({
    key: `${vehicle.id}-${other.id}`,
    text: wait.reason === "red" ? t.junctions.red(nameOf(vehicle)) : t.junctions.yields(nameOf(vehicle), nameOf(other), t.junctions.reasons[wait.reason]),
    points: wait.points,
  });

  const pick = (id: string) => {
    const vehicle = scene.vehicles.find((item) => item.id === id)!;
    if (moving !== null || gone.includes(id)) return;
    const left = scene.vehicles.filter((item) => !gone.includes(item.id));
    const blockers = waitsFor(scene, vehicle, left);
    if (blockers.length > 0) {
      setMistakes((count) => count + 1);
      setSaid({ right: false, title: t.junctions.wrong, lines: blockers.map(({ other, wait }) => lineOf(vehicle, other, wait)) });
      return;
    }
    const rest = left.filter((item) => item !== vehicle);
    const lines = rest.flatMap((item) => waitsFor(scene, item, [vehicle]).map(({ other, wait }) => lineOf(item, other, wait)));
    const together = mayGo(scene, left).filter((item) => item !== vehicle);
    if (together.length > 0) lines.push({ key: "together", text: t.junctions.together(together.map((item) => nameOf(item).name).join(", ")), points: [] });
    const waitedForGreen = typeof scene.lights === "object" && !scene.lights.green.includes(vehicle.from);
    if (waitedForGreen) lines.push({ key: "green", text: t.junctions.green, points: [] });
    else if (rest.length === 0) lines.push({ key: "free", text: t.junctions.free, points: [] });
    setSaid({ right: true, title: t.junctions.goes(nameOf(vehicle)), lines });
    setMoving(id);
  };
  const leave = (id: string) => {
    setMoving(null);
    setGone((current) => [...current, id]);
    if (gone.length + 1 === scene.vehicles.length) onSolved();
  };
  const restart = () => {
    setGone([]);
    setMoving(null);
    setMistakes(0);
    setSaid(null);
  };
  const keys = useAnswerKeys({
    onNumber: (number) => { const vehicle = scene.vehicles[number - 1]; if (vehicle) pick(vehicle.id); },
    onEnter: done ? onNext : undefined,
  });

  return (
    <article className={styles.stage}>
      <div className={styles.picture}>
        <JunctionScheme
          scene={scene}
          gone={gone}
          moving={moving}
          marks={t.junctions.marks}
          label={`${scene.intro[locale]} ${scene.vehicles.map((vehicle) => t.junctions.describe(nameOf(vehicle).name, t.junctions.arms[vehicle.from], t.junctions.turns[turnOf(vehicle)])).join(" ")}`}
          onGone={leave}
          onPick={pick}
        />
      </div>
      <div className={styles.task}>
        <p className="muted small">{counter}</p>
        <h2>{scene.title[locale]}</h2>
        <p>{scene.intro[locale]}</p>
        <p className={styles.question}>{done ? t.junctions.done(mistakes) : gone.length === 0 && moving === null ? t.junctions.first : t.junctions.next}</p>
        <ul className={styles.vehicles}>
          {scene.vehicles.map((vehicle) => {
            const place = moving === vehicle.id ? gone.length + 1 : gone.indexOf(vehicle.id) + 1;
            return (
              <li key={vehicle.id}>
                <button type="button" data-answer aria-disabled={place > 0 || moving !== null || undefined} className={place > 0 ? styles.gone : undefined} onClick={() => pick(vehicle.id)}>
                  <span className={styles.mark} style={{ background: vehicleColor(scene, vehicle) }} aria-hidden>
                    {vehicle.you ? t.junctions.marks.you : vehicle.kind === "tram" ? t.junctions.marks.tram : vehicle.kind === "siren" ? "+" : letterOf(scene, vehicle)}
                  </span>
                  <span>{t.junctions.option(vehicle.you ? t.junctions.marks.youLong : t.junctions.kinds[vehicle.kind](letterOf(scene, vehicle)), t.junctions.turns[turnOf(vehicle)])}</span>
                  {place > 0 ? <span className={styles.place}>{t.junctions.place(place)}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
        <div role="status" className={said ? `${styles.said} ${said.right ? styles.right : styles.wrong}` : undefined}>
          {said ? (
            <>
              <p><strong>{said.title}</strong></p>
              <ul>
                {said.lines.map(({ key, text, points }) => (
                  <li key={key}>
                    {text}{" "}
                    {points.length > 0 && rules ? <ExternalLink href={rules}>{t.junctions.point(points.join(", "))}</ExternalLink> : null}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
        <div className="actions">
          {done && onNext ? <Button ref={next} onClick={onNext}>{t.junctions.nextScene}<ArrowRight size={18} aria-hidden /></Button> : null}
          {gone.length > 0 || mistakes > 0 ? <Button variant="secondary" icon={<RotateCcw size={18} aria-hidden />} onClick={restart}>{t.junctions.again}</Button> : null}
        </div>
        {keys ? <KeysHint>{t.junctions.keysHint}</KeysHint> : null}
      </div>
    </article>
  );
}
