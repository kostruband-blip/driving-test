# Модель данных

Версия 0.2, 22.12.2026. Исходники — JSON-файлы, схемы — Zod; структура переносима в реляционную БД без изменения смысла. Сущности с пометкой «этап C/D» ещё не реализованы; для остальных источник истины — код в `src/domain/`.

## 1. Соглашения

- ID начинаются с юрисдикции: `ua:t:pdr-16` (тема), `ua:q:33-206` (вопрос официального банка: раздел и номер), `ua:q:own-0001` (собственный), `ua:src:mvs-515` (источник). ID никогда не переиспользуется.
- Даты — ISO 8601 (`2026-12-22`).
- Изменение смысла контента = новая `version`; старая версия остаётся в истории git.
- Названия тем, направлений и групп — `Localized { uk, ru }`; тексты вопросов — только на языке материалов.

## 2. Контент

### Реализовано (этап B)

```ts
type Localized = { uk: string; ru: string };

interface Jurisdiction { id: "ua"; countryCode: "UA"; type: "national" | "state" | "region";
  countryName: Localized; regionName: Localized /* «Вся країна» */; contentLanguage: "uk";
  drivingSide: "right" | "left"; status: "active" | "planned"; order: number;
  categories: { code: "B"; name: Localized; status: "active" | "planned" }[] }

interface Source { id: string; jurisdictionId: string;
  type: "law" | "official_body" | "official_guide" | "official_clarification" | "independent";
  title: string; url: string /* https */; publisher: string; publishedAt?: string; edition?: string;
  retrievedAt: string; reliability: "verified" | "unverified" }

type OfficialRef = { sourceId: string; point: string; url: string };

interface Topic { id: string; jurisdictionId: string; categoryIds: string[] /* "ua:B" */;
  kind: "rules_chapter" | "exam_block"; number?: number; examGroup?: ExamGroup;
  title: Localized; order: number; officialRef?: OfficialRef }

/** Группировка тем по навыкам («перекрёстки», «обгон»); это наша методика, а не часть ПДР. */
interface Direction { id: string; jurisdictionId: string; order: number; title: Localized;
  icon: string; topicIds: string[]; section?: "signs" | "markings" }

/** Группы знаков и разметки из ПДР. */
interface ElementGroup { id: string; jurisdictionId: string; kind: "sign" | "marking"; code: string;
  title: Localized; order: number; officialRef: OfficialRef }
```

### Реализовано: вопросы официального банка

```ts
/** content/ua/questions/<тема>.json, пишет tools/ua-bank/import_bank.py. */
interface QuestionSet { jurisdictionId: string; categoryId: "ua:B"; topicId: string; sourceId: string;
  questions: { id: string; section: string /* "16.1" */; number: number; text: string;
    images: { src: string; width: number; height: number }[];
    options: string[] /* 2–5, порядок не меняется */; answer: number /* с 1 */ }[] }
```

Статус проверки, версионные коррекции и языковые варианты хранятся в отдельных реестрах; исходные файлы банка не изменяются. Реализованный контракт и правила публикации описаны в [QUESTION-REVIEW-LAYERS.md](QUESTION-REVIEW-LAYERS.md). Импорт не означает экспертного одобрения или разрешения на повторное использование ([BANK-IMPORT.md](BANK-IMPORT.md)).

### Проект для этапов C–G

```ts
type Status = "draft" | "research_pending" | "fact_check_pending" | "human_review_pending"
  | "approved" | "published" | "outdated" | "suspended" | "rejected";

// У источников появятся licenseInfo и notes, когда будут использоваться их тексты.

interface Rule { id: string; jurisdictionId: string; sourceId: string; point: string /* "16.11" */;
  excerpt?: string; validFrom?: string; validUntil?: string; version: number; status: Status }
type RuleRef = { sourceId: string; point: string };

interface Question {
  id: string; jurisdictionId: string; categoryIds: string[]; topicId: string;
  type: "single";                    // позже "multiple"
  language: "uk";
  origin: "official_bank" | "own";
  bankRef?: { section: string; number: number; order: string /* "ГСЦ № 225 від 29.10.2025" */ };
  examGroup: ExamGroup;              // "rules" | "safety" | "vehicle" | "firstAid"
  text: string;
  options: { id: string; text: string; isCorrect: boolean; explanation?: string }[];
  shuffleOptions: boolean;
  explanation: string;               // почему правильный ответ правильный
  mediaIds: string[];
  ruleRefs: RuleRef[]; sourceIds: string[];
  difficulty?: 1 | 2 | 3;
  validFrom?: string; validUntil?: string;
  verifiedAt?: string; reviewedBy?: string;
  version: number; status: Status;
}

interface Sign { id: string; jurisdictionId: string; code: string /* "2.1" */; group: string;
  name: string; meaning: string; limits?: string; plates?: string[]; examples?: string[];
  mediaId: string; ruleRefs: RuleRef[]; validFrom?: string; validUntil?: string; status: Status; version: number }

interface ContentVersion { id: string; entityType: string; entityId: string; version: number;
  validFrom?: string; validUntil?: string; changeReason: string; reviewedBy?: string; status: Status }
```

Поля `Media` — в [IMAGE-DATA-MODEL.md](IMAGE-DATA-MODEL.md).

## 3. Профиль экзамена

Отдельная сущность с версиями и собственной проверкой — параметры не зашиваются в код.

```json
{
  "id": "ua:exam:B", "version": 1, "jurisdictionId": "ua", "categoryId": "ua:B",
  "questionCount": 20, "timeLimitSec": 1200,
  "pass": { "kind": "maxMistakes", "max": 2, "unansweredAtTimeout": "fail" },
  "composition": { "groups": [
      { "group": "rules", "count": 10 }, { "group": "safety", "count": 4 },
      { "group": "vehicle", "count": 4 }, { "group": "firstAid", "count": 2 } ],
    "mappingStatus": "unverified" },
  "options": { "min": 2, "max": 5, "correct": 1, "shuffle": true },
  "retakeAfterDays": 10,
  "sourceIds": ["ua:src:mvs-515", "ua:src:hsc-2025-09-12", "ua:src:kmu-2023-01-29"],
  "verifiedAt": "2026-12-22", "status": "human_review_pending"
}
```

Поведение реального экзамена (показ ответов, досрочное завершение после третьей ошибки) пока не подтверждено, поэтому в профиле его нет — добавим на этапе D.

Бразилия (черновик в документах, не в контенте): 30 вопросов, ≥ 1 часа, `{"kind":"minCorrect","min":20}`, 4 варианта — [Resolução CONTRAN 1.020/2025](https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-contran/resolucoes/Resolucao10202025.pdf/@@display-file/file), перепроверить на этапе H.

## 4. Пользовательские данные (локально)

Реализовано (этап B):

```ts
interface Preferences { locale?: "uk" | "ru"; jurisdictionId?: string; categoryCode?: string }
interface Activity { openedTopics: Record<string /* topicId */, string /* ISO-время */> }
/** Пока только для предупреждения при смене страны; движок (этап D) расширит. */
interface ExamSession { id: string; jurisdictionId: string; categoryCode: string;
  startedAt: string; deadlineAt: string; finishedAt?: string }
interface Envelope<T> { schema: number; updatedAt: string; data: T }
```

Проект для этапов C–E:

```ts
interface QuestionProgress { questionId: string; questionVersion: number;
  attempts: number; correct: number; incorrect: number; correctStreak: number;
  lastAnsweredAt: string; lastCorrect: boolean;
  nextReviewAt?: string /* на будущее */ }
interface Favorite { itemType: "question" | "sign"; itemId: string; createdAt: string }
interface TrainingSession { id: string; scope: Scope; questionIds: string[]; position: number;
  answers: Record<string, string>; createdAt: string; updatedAt: string }
interface ExamSession { id: string; scope: Scope; profileId: string; profileVersion: number;
  startedAt: string; deadlineAt: string; finishedAt?: string;
  items: { questionId: string; questionVersion: number; optionOrder: string[];
           chosenOptionId?: string; correct?: boolean; flagged: boolean }[];
  result?: { passed: boolean; reason: "ok" | "mistakes" | "time"; correct: number; wrong: number; unanswered: number } }
```

- **Ошибки:** вопрос в списке, пока на него не ответили верно 2 раза подряд после последней ошибки (продуктовое решение, можно изменить).
- **Старые результаты неизменны:** сессия хранит версии вопросов и оценку на момент прохождения; изменение закона их не переписывает.
- Если у вопроса сменилась версия, его «освоенность» сбрасывается с пометкой «правило изменилось».
- Будущие `User` и `Profile` (email, имя, `preferred_language`, …) — только интерфейсы.

## 5. Переходы статусов

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> research_pending --> fact_check_pending --> human_review_pending
  human_review_pending --> approved --> published
  human_review_pending --> rejected
  fact_check_pending --> rejected
  published --> suspended
  published --> outdated
  outdated --> research_pending
  suspended --> fact_check_pending
```

`approved` и `published` может выставить только человек. В продакшен попадают только `published` в пределах дат действия.

## 6. Инварианты

Проверяются при сборке (`src/domain/content/validate.ts` и схемы Zod). Пункты 1, 2 и сумма блоков профиля уже действуют; остальные появятся вместе с вопросами (этап C).

1. ID уникальны и начинаются с юрисдикции своей папки.
2. Все ссылки разрешаются внутри той же юрисдикции.
3. У `single` ровно один `isCorrect`; 2–5 вариантов; тексты вариантов не дублируются.
4. Для `published`: есть объяснение, объяснение каждого неверного варианта, `ruleRefs` или `sourceIds` с `reliability: verified`, `reviewedBy`, `verifiedAt`.
5. Медиа опубликованного вопроса само имеет статус `approved`.
6. `validFrom ≤ validUntil`.
7. Вопрос со ссылками «відповіді N» имеет `shuffleOptions: false`.
8. Профиль экзамена можно собрать: в каждом блоке достаточно опубликованных вопросов (иначе симулятор этого блока честно отключён).

## 7. Отличия от модели в концепции (§15)

- Ответы вложены в вопрос и версионируются вместе с ним.
- `rule_id` → список `ruleRefs` (вопрос может опираться на несколько пунктов).
- Добавлены `ExamProfile`, `origin`, `bankRef`, `examGroup`, `shuffleOptions`, `drivingSide`.
- `UserProgress` без `user_id` до появления аккаунтов.
