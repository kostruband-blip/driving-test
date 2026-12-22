import { BookOpen, Info, Inbox, Star } from "lucide-react";
import { useState } from "react";

import { AnswerOption } from "~/components/learning/AnswerOption";
import { ExamTimer } from "~/components/learning/ExamTimer";
import { QuestionCard } from "~/components/learning/QuestionCard";
import { Accordion } from "~/components/ui/Accordion";
import { Badge, StatusBadge } from "~/components/ui/Badge";
import { Breadcrumbs } from "~/components/ui/Breadcrumbs";
import { Button, ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { Drawer, Modal } from "~/components/ui/Dialog";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { IconButton } from "~/components/ui/IconButton";
import { PageHeader } from "~/components/ui/PageHeader";
import { ProgressCard } from "~/components/ui/ProgressCard";
import { EmptyState, ErrorState, LoadingState } from "~/components/ui/States";
import { Tabs } from "~/components/ui/Tabs";
import { useToast } from "~/components/ui/Toast";
import { Tooltip } from "~/components/ui/Tooltip";
import styles from "./ui-kit.module.css";

/** A schematic of format D: two roads, two cars and their intended directions. */
function Crossroads() {
  return (
    <svg viewBox="0 0 320 240" role="img" aria-label="Схема: перехрестя, автомобілі А та Б" className={styles.scheme}>
      <rect width="320" height="240" fill="#e7ecf3" />
      <rect x="120" width="80" height="240" fill="#6b7280" />
      <rect y="80" width="320" height="80" fill="#6b7280" />
      <g stroke="#fff" strokeWidth="2" strokeDasharray="10 8">
        <path d="M160 0v76M160 164v76M0 120h116M204 120h116" />
      </g>
      <rect x="168" y="178" width="24" height="42" rx="6" fill="#2547d6" />
      <text x="180" y="205" fill="#fff" fontSize="16" fontWeight="700" textAnchor="middle">
        А
      </text>
      <rect x="240" y="88" width="42" height="24" rx="6" fill="#f2a900" />
      <text x="261" y="106" fill="#111827" fontSize="16" fontWeight="700" textAnchor="middle">
        Б
      </text>
      <g stroke="#2547d6" strokeWidth="4" fill="none" markerEnd="url(#arrow-a)">
        <path d="M180 172V134" />
      </g>
      <g stroke="#f2a900" strokeWidth="4" fill="none" markerEnd="url(#arrow-b)">
        <path d="M236 100H196" />
      </g>
      <defs>
        <marker id="arrow-a" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="#2547d6" />
        </marker>
        <marker id="arrow-b" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="#f2a900" />
        </marker>
      </defs>
    </svg>
  );
}

/**
 * Developer-only gallery of the design system, excluded from production builds.
 * Every value here is a placeholder that demonstrates a component, not content.
 */
export default function UiKit() {
  const toast = useToast();
  const [tab, setTab] = useState<"a" | "b">("a");
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [situation, setSituation] = useState<string | null>(null);

  return (
    <div className="stack">
      <PageHeader title="UI kit" lead="Бібліотека компонентів. Уся інформація на цій сторінці — приклади." />
      <Breadcrumbs items={[{ label: "Головна", to: "/uk" }, { label: "UI kit" }]} />

      <Card>
        <h2>Buttons</h2>
        <div className="actions">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button disabled>Disabled</Button>
          <IconButton label="Обране">
            <Star size={20} aria-hidden />
          </IconButton>
          <Tooltip text="Підказка з’являється при наведенні та фокусі">
            <Info size={20} aria-hidden />
          </Tooltip>
        </div>
      </Card>

      <Card>
        <h2>Badges</h2>
        <div className="actions">
          <StatusBadge status="ready" />
          <StatusBadge status="preparing" />
          <StatusBadge status="planned" />
          <Badge tone="info">Info</Badge>
        </div>
      </Card>

      <Tabs label="Приклад вкладок" panelId="kit-panel" active={tab} onChange={setTab} tabs={[{ id: "a", label: "Перша" }, { id: "b", label: "Друга" }]} />
      <div id="kit-panel" role="tabpanel" aria-labelledby={`kit-panel-tab-${tab}`}>
        <p className="muted">Вміст вкладки «{tab === "a" ? "Перша" : "Друга"}».</p>
      </div>

      <Accordion items={[{ title: "Заголовок секції", content: <p>Прихований текст.</p> }]} />

      <ul className="grid">
        <li>
          <FeatureCard icon={BookOpen} title="Картка функції" description="Опис функції." badge={<StatusBadge status="planned" />} to="." />
        </li>
        <li>
          <ProgressCard label="Приклад показника" value="3 з 10" ratio={0.3} hint="Приклад, не дані користувача." />
        </li>
      </ul>

      <section className="stack-s">
        <h2>Екран іспиту (макет)</h2>
        <ExamTimer remainingSec={1195} label="Залишок часу" />
        <ExamTimer remainingSec={45} label="Залишок часу: мало" />
        <QuestionCard
          counter="Питання 1 з 20 (приклад)"
          text="Текст питання для демонстрації компонента"
          optionsLabel="Варіанти відповіді"
          footer={<Button disabled={!answer}>Далі</Button>}
        >
          {["Варіант 1", "Варіант 2"].map((label) => (
            <AnswerOption key={label} name="demo" value={label} label={label} state={answer === label ? "selected" : "idle"} onSelect={setAnswer} />
          ))}
        </QuestionCard>
        <QuestionCard counter="Навчальний режим (приклад)" text="Так виглядає перевірена відповідь" optionsLabel="Варіанти відповіді">
          <AnswerOption name="graded" value="1" label="Вибраний варіант" state="incorrect" stateLabel="Неправильно" disabled />
          <AnswerOption name="graded-ok" value="2" label="Інший варіант" state="correct" stateLabel="Правильно" disabled />
        </QuestionCard>
      </section>

      <section className="stack-s" aria-labelledby="kit-results">
        <h2 id="kit-results">Екран результатів (макет)</h2>
        <Card>
          <Badge tone="warning">Тренувальний результат — не офіційний іспит</Badge>
          <dl className={styles.results}>
            {[
              ["Результат", "складено / не складено"],
              ["Правильних", "N з 20"],
              ["Неправильних", "N з 20"],
              ["Відсоток правильних", "N %"],
              ["Час проходження", "мм:сс"],
            ].map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Accordion
          items={[
            { title: "Помилка 1 (приклад): текст питання", content: <p>Ваша відповідь, правильна відповідь, пояснення з нормою.</p> },
            { title: "Помилка 2 (приклад): текст питання", content: <p>Ваша відповідь, правильна відповідь, пояснення з нормою.</p> },
          ]}
        />
        <p className="muted">Рекомендація: теми, в яких були помилки, для повторення.</p>
        <div className="actions">
          <ButtonLink to="/uk/ua/b/exam">Повторити іспит</ButtonLink>
          <ButtonLink variant="secondary" to="/uk/ua/b/errors">
            Розібрати помилки
          </ButtonLink>
          <ButtonLink variant="secondary" to="/uk/ua/b/learn">
            Продовжити навчання
          </ButtonLink>
          <ButtonLink variant="ghost" to="/uk/ua/b">
            На головну
          </ButtonLink>
        </div>
      </section>

      <section className="stack-s" aria-labelledby="kit-situation">
        <h2 id="kit-situation">Дорожня ситуація (макет)</h2>
        <Card>
          <Badge tone="info">Приклад компонування, не навчальний матеріал</Badge>
          <Crossroads />
        </Card>
        <QuestionCard counter="Ситуація (приклад)" text="Хто проїжджає перехрестя першим?" optionsLabel="Варіанти дій">
          {["Автомобіль А", "Автомобіль Б", "Одночасно"].map((label) => (
            <AnswerOption key={label} name="situation" value={label} label={label} state={situation === label ? "selected" : "idle"} onSelect={setSituation} />
          ))}
        </QuestionCard>
        <p className="muted">Після відповіді тут буде докладне пояснення з посиланням на пункт правил.</p>
      </section>

      <EmptyState icon={Inbox} title="Порожній стан" actions={<Button variant="secondary">Дія</Button>}>
        <p>Пояснення, чому тут порожньо.</p>
      </EmptyState>
      <ErrorState title="Стан помилки" />
      <LoadingState label="Завантаження…" />

      <div className="actions">
        <Button onClick={() => setModal(true)}>Modal</Button>
        <Button variant="secondary" onClick={() => setDrawer(true)}>
          Drawer
        </Button>
        <Button variant="ghost" onClick={() => toast("Приклад сповіщення")}>
          Toast
        </Button>
      </div>
      <Modal open={modal} onClose={() => setModal(false)} title="Вікно" actions={<Button onClick={() => setModal(false)}>Гаразд</Button>}>
        <p>Модальне вікно з фокусом усередині.</p>
      </Modal>
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Панель">
        <p>Нижня панель на телефоні, бічна — на ширших екранах.</p>
      </Drawer>
    </div>
  );
}
