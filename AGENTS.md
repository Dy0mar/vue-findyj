# Findyj — Vacancy Dashboard

## Overview

Vue 3 SPA + Hono (Supabase Edge Function) для скрапінгу вакансій
Зберігає в PostgreSQL (Supabase), показує список із фільтрацією по статусу/категорії/пошуку,
стоп-словами для автобана, та статусами вакансій.

GitHub: https://github.com/Dy0mar/vue-findyj

## Tech Stack

- **Frontend:** Vue 3 (Composition API, `<script setup>`), TypeScript, Vite, vue-router, PrimeVue, TanStack Query (vue-query), Axios, Tailwind CSS, mitt, Supabase JS, Vitest. Версії: [frontend/package.json](frontend/package.json).
- **Backend:** Deno (Supabase Edge Functions), Hono, Supabase PostgreSQL 17, `@supabase/supabase-js`, deno-dom. Версії: [api/deno.json](backend-hono/supabase/functions/api/deno.json).

## Project Structure

```
vue-findyj/
├── frontend/                    # Vue 3 SPA
│   └── src/
│       ├── api/
│       │   ├── client/          # Axios API клієнти
│       │   │   ├── base.ts      # BaseAPIClient, BasePath, axios instance
│       │   │   ├── vacancy.ts   # /vacancies CRUD
│       │   │   ├── crawler.ts   # /crawler/run-parse
│       │   │   ├── category.ts  # /categories
│       │   │   ├── stop-words-*.ts
│       │   │   └── supabase.ts  # Supabase client
│       │   └── query/           # TanStack Query hooks
│       ├── components/          # UI компоненти
│       │   └── settings/        # Стоп-слова (діалоги)
│       ├── hooks/               # useBus, useMessage, useRequest
│       ├── layout/              # AppLayout, AppHeader, AppFooter
│       ├── router/              # Vue Router (routes, guards, names)
│       ├── types/models/        # TypeScript типи
│       ├── views/               # Сторінки
│       │   ├── auth/            # Login
│       │   └── vacancy/         # VacancyView, VacancyList, VacancyCard
│       └── constants.ts         # VacancyStatus, DEFAULT_PAGE_SIZE
├── backend-hono/
│   └── supabase/functions/api/  # Hono Edge Function
│       ├── index.ts             # Route definitions
│       ├── client.ts            # DB helpers (CRUD, loadVacancies)
│       ├── parser.ts            # Скрапінг (fetchVacancies, extractJobDescription)
│       ├── middleware.ts        # Supabase auth middleware
│       ├── constants.ts         # VacancyStatus, SITE_URL
│       ├── types.ts             # Category, ParsedVacancy, Vacancy, StopWord
│       ├── database.types.ts    # Supabase DB types (generated)
│       ├── utils/
│       │   ├── search.ts        # findWordsInString
│       │   └── time.ts          # sleep()
│       └── tests/               # Deno tests
└── AGENTS.md
```

## Database Schema

Джерело правди: `backend-hono/supabase/migrations/`. Таблиць `test_*` у міграціях немає.

**vacancies** / **test_vacancies**

| Column | Type | Notes |
|---|---|---|
| id | bigint (PK) | Identity |
| v_id | bigint, not null | External vacancy ID, без unique |
| title | varchar | |
| description | varchar | Короткий опис зі списку |
| full_description | text, not null | HTML повного опису, default `''` |
| badges | text[], not null | default `{}` |
| link | varchar | URL |
| date | varchar | |
| company | varchar | |
| salary | varchar | |
| cities | varchar | |
| status | varchar, not null | default `new`; у БД не обмежено, значення у `VacancyStatus`: new, interesting, not_interesting, not_suitable, banned, inactive, english, applied |
| read | boolean, not null | default `false` |
| category_id | bigint (FK → categories.id) | nullable |
| created_at | timestamptz, not null | default `now()` |

**categories** / **test_categories**: id, name

**titlestopword** / **test_titlestopword**: id, word (unique)

**descriptionstopword** / **test_descriptionstopword**: id, word (unique)

## API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | /categories | Yes | List categories |
| GET | /crawler/run-parse?category= | Yes | Scrape vacancies |
| GET | /vacancies?status=&category=&search=&offset=&limit= | Yes | List vacancies (paginated) |
| PATCH | /vacancies/:v_id | Yes | Update vacancy (status, read) |
| GET | /stop-words/title | Yes | List title stop words |
| POST | /stop-words/title | Yes | Add title stop word |
| DELETE | /stop-words/title/:id | Yes | Delete title stop word |
| GET | /stop-words/title/apply | Yes | Auto-ban by title |
| GET | /stop-words/description | Yes | List description stop words |
| POST | /stop-words/description | Yes | Add description stop word |
| DELETE | /stop-words/description/:id | Yes | Delete description stop word |
| GET | /stop-words/description/apply?category= | Yes | Fetch descriptions & auto-ban |

All paths prefixed with `/v1/api/` on frontend (via `BasePath`).

## Frontend Conventions

- **Composition API** + `<script setup lang="ts">`
- **No comments** in code unless absolutely necessary
- **Absolute imports** with `src/` alias
- **Named exports** for components, `export default` only for Vue SFCs
- **TanStack Query** for server state (caching, optimistic updates, infinite scroll)
- **Axios** with Supabase auth interceptor (Bearer token)
- **PrimeVue** components (Drawer, Button, etc.)
- **Tailwind CSS** for styling (no scoped CSS)
- **mitt** event bus for cross-component communication (refetch triggers, settings)
- **Route query params** for filters: `?status=new&category=python&search=...`
- **VacancyStatus** enum (duplicated in frontend and backend)

## Common Tasks

### Run frontend dev server
```bash
cd frontend && pnpm dev
```

### Run backend locally
```bash
cd backend-hono && npx supabase functions serve api --env-file supabase/functions/.env
```

### Run all checks (frontend)
```bash
cd frontend && pnpm lint:oxlint && pnpm lint:eslint && pnpm prettier:check && pnpm type-check && pnpm test:coverage
```

### Add new API client
1. Create client file in `frontend/src/api/client/`
2. Extend `BaseAPIClient` + create `Path` extending `BasePath`
3. Create query hooks in `frontend/src/api/query/`

### Add new backend endpoint
1. Define handler in `backend-hono/supabase/functions/api/index.ts`
2. Use `c.get('supabase')` for DB access
3. Add types if needed in `types.ts`
4. Write tests in `backend-hono/supabase/functions/api/tests/`

## Testing

- **Frontend:** Vitest + Vue Test Utils + jsdom
  - Run: `cd frontend && pnpm test:coverage`
  - Coverage in `frontend/coverage/`
- **Backend:** Deno built-in test runner
  - Run: `cd backend-hono/supabase/functions/api && deno test`
  - Uses `test_` prefixed tables in test mode
  - Test factories in `tests/test-utils/`

### Правила тестів

Кожен новий або переписаний тест має їм відповідати.

1. **Тестувати поведінку, а не реалізацію.** Не звертатися до `wrapper.vm.*` і не використовувати `@ts-expect-error` для доступу до приватного стану. Не викликати `vm.$emit` дочірнього компонента замість дії користувача.
2. **Шукати елементи так, як їх бачить користувач.** Порядок пріоритету за [Testing Library](https://testing-library.com/docs/queries/about/#priority): role з accessible name (текст або `aria-label`), label, placeholder, видимий текст, alt, title, і лише в крайньому разі `data-testid`. Не за `id`, позицією (`findAll("p")[0]`), CSS-класом чи структурою розмітки. Бібліотеку `@testing-library/vue` не підключати: пошук робити через власні хелпери в `test/utils/selector.ts` (наприклад, `getButtonByText`), а якщо потрібного немає, додати його туди.
3. **Очікування задаються конкретними значеннями.** Не обчислювати expected з даних компонента або з того самого коду, що тестується.
4. **Без слабких заперечень.** Не використовувати `not.toHaveBeenCalledOnce()`, `not.toHaveBeenCalledExactlyOnceWith()`. Замість них `not.toHaveBeenCalled()` або позитивна перевірка точних викликів.
5. **Без тестів, які нічого не перевіряють:** `exists()` після mount, `toBeDefined()` на результаті, перевірки конфігурації бібліотек (`staleTime`, `enabled`).
6. **AAA (Arrange, Act, Assert).** Рівно один Act у тесті. Частини розділені порожнім рядком, без коментарів. Підготовка під конкретний тест пишеться в самому тесті. Виняток: тест-історія, що перевіряє зміну стану в часі (наприклад, реакцію на `setProps`): допускається послідовність Act → Assert → Act → Assert, кожен крок відділений порожнім рядком, а назва тесту описує перехід.
   - **Що є Act у компонентному тесті.** Якщо тест перевіряє лише результат рендеру, Act — це `render()`/`mount()`: підготовка (фабрика, `server.use`, `router.setQuery`, `vi.stubGlobal`) відділяється від нього порожнім рядком, а пошук елемента (`findComponent`, `getBy…`) іде разом з `expect` у частині Assert. Якщо після рендеру є дія користувача або зміна вхідних даних (click, `setValue`, `setProps`, `$emit`), то `render()` належить до Arrange, а Act — ця дія.
   - До Act належить і очікування її наслідків одразу після неї (`await flushPromises()`, `await nextTick()`, `await vi.runAllTimersAsync()`).
   - `expect` перед Act (перевірка початкового стану) — це не AAA. Такий тест розбивається на два: окремий тест на початковий стан і окремий на зміну.
7. **Ізоляція.** `beforeAll` лише для незмінної базової підготовки. Перевизначення MSW через `server.use` усередині тесту. Глобальні значення через `vi.stubGlobal`, а не `Object.defineProperty`. Тест не повинен залежати від порядку виконання.
8. **Детерміновані дані.** Поля, від яких залежить результат тесту, задаються явно у фабриці, а не лишаються випадковими.
9. **Покриття не є метою.** Тест, який не впаде при зламаному коді, гірший за відсутність тесту.
10. **Без циклів і умов у тестах** (Conditional Test Logic, Meszaros, «xUnit Test Patterns»). Ніяких `for`, `forEach`, `if` у тілі тесту: вони ховають, скільки перевірок реально виконалось, і цикл може тихо відпрацювати нуль разів. Кілька кейсів оформлювати через `it.each`, щоб кожен кейс був окремим тестом із власним Act.

## Спільні ресурси

Кілька агентів і worktree працюють на одній машині й ділять:

- **Порт 3000:** dev-сервер фронтенду. Локальний бекенд приймає запити лише з дозволеного origin, тому інший порт дасть помилку CORS.
- **Порти 54321–54323:** локальний Supabase (API, база, Studio).
- **Базу даних:** одна на всі worktree. Бекенд-тести очищають таблиці `test_*`, тому лише один прогін за раз.

Якщо порт зайнятий, не зупиняй чужий процес і не змінюй порт у конфізі: скажи користувачу.

### Env-файли в новому worktree

- `frontend/.env.local` копіюється автоматично через `.worktreeinclude`, якщо worktree створює Claude Code.
- Після ручного `git worktree add` скопіюй його з основної копії репозиторію сам.
- `frontend/.env` не копіювати: він вказує на віддалений Supabase.

## Key Architectural Decisions

1. **Single Hono Edge Function** — все API endpoints в одному файлі `index.ts`
2. **Test mode** — `TEST_MODE` env var перемикає на `test_` таблиці
3. **proxy-based Table** — `Table.vacancies` автоматично додає `test_` префікс для тестів
4. **Polite scraping** — 500ms `sleep()` між запитами
5. **No reactive mobile check** — `isMobile()` викликається один раз при завантаженні (навмисно)
