# driving-test

**Global Driving Test** (рабочее название) — тренажёр для подготовки к теоретическому экзамену по ПДД. Первый рынок — Украина, категория B.

Статус: выполнен этап B — интерфейс приложения на украинском и русском. Вопросов, тренировок и экзамена ещё нет: это этапы C и D.

## Запуск

Нужен Node ≥ 22.22.

```bash
npm ci
npm run dev        # разработка: http://localhost:5173, библиотека компонентов — /uk/ui-kit
npm run build      # статический сайт в build/client
npm run preview    # собранный сайт: http://localhost:4173
```

Проверки:

```bash
npm run typecheck
npm test
npx playwright install chromium   # один раз
npm run e2e                       # после npm run build
```

Для GitHub Pages в подпапке репозитория: `BASE_PATH=/driving-test/ npm run build`.

## Документы

- Отчёты: [этап A](docs/STAGE-A-REPORT.md) · [этап B](docs/STAGE-B-REPORT.md)
- Этап C (на согласовании): [план](docs/STAGE-C-PLAN.md) · [проекты обращений в ГСЦ МВД](docs/requests/README.md)
- [Требования](docs/PRODUCT-REQUIREMENTS.md) · [Архитектура](docs/ARCHITECTURE.md) · [Модель данных](docs/DATA-MODEL.md) · [UI/UX](docs/UI-UX-ARCHITECTURE-AUDIT.md)
- [Политика качества контента](docs/CONTENT-QUALITY-POLICY.md) · [Дорожная карта](docs/ROADMAP.md) · [План реализации](docs/IMPLEMENTATION-PLAN.md)
- [Система изображений](docs/IMAGE-PIPELINE-AUDIT.md)
