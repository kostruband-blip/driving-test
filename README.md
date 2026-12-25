# driving-test

**MegaCatalog** — простой тренажёр для подготовки к теоретическому экзамену по ПДД, прежде всего на телефоне: карточки, тренировка, экзамен. Приложение предназначено только для Украины, категория B.

Статус: интерфейс на украинском и русском; 1762 официальных вопроса ГСЦ МВД для категории B с картинками и ответами, с объяснениями и русским переводом по кнопке. Есть конспекты тем, справочник знаков и разметки, ежедневные занятия, практика, карточки, разбор перекрёстков, поиск, пробный экзамен, прогресс и работа без интернета. Ответы хранятся только в браузере. Объяснения, конспекты, схемы перекрёстков и перевод специалист ещё не проверял.

## Запуск

Нужен Node ≥ 22.22.

```bash
npm ci
npm run dev        # разработка: http://localhost:5173, библиотека компонентов — /uk/ui-kit
npm run build      # статический сайт в build/client
npm run preview    # собранный сайт: http://localhost:4173
npm run build:drafts && npm run preview:drafts  # закрытая сборка с непроверенными объяснениями, порт 4174; не публиковать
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

- [Простое приложение: экраны и правила](docs/MOBILE-APP.md)
- Отчёты: [этап A](docs/STAGE-A-REPORT.md) · [этап B](docs/STAGE-B-REPORT.md)
- Вопросы: [импорт официального банка](docs/BANK-IMPORT.md) · [прежний план этапа C](docs/STAGE-C-PLAN.md) · [проекты обращений в ГСЦ МВД](docs/requests/README.md)
- [Требования](docs/PRODUCT-REQUIREMENTS.md) · [Архитектура](docs/ARCHITECTURE.md) · [Модель данных](docs/DATA-MODEL.md) · [UI/UX](docs/UI-UX-ARCHITECTURE-AUDIT.md)
- [Политика качества контента](docs/CONTENT-QUALITY-POLICY.md) · [Дорожная карта](docs/ROADMAP.md) · [План реализации](docs/IMPLEMENTATION-PLAN.md)
- [Система изображений](docs/IMAGE-PIPELINE-AUDIT.md)
