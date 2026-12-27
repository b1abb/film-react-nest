# FILM!

## Установка

### PostgreSQL

Запустите PostgreSQL и создайте пустую базу `practicum`.

### Бэкенд

Для запуска бэкенда нужен Node.js 20 или новее.

```bash
cd backend
npm ci
cp .env.example .env
```

Укажите в `.env` настройки подключения:

- `DATABASE_DRIVER` - `postgres`.
- `DATABASE_URL` - адрес базы, например `postgresql://127.0.0.1:5432/practicum`.
- `DATABASE_USERNAME` и `DATABASE_PASSWORD` — имя и пароль пользователя PostgreSQL.
- `PORT` — порт бэкенда, по умолчанию `3000`.

Команда, чтобы TypeORM создал таблицы:

```bash
npm run start:debug
```

Загрузите тестовый каталог в другом терминале из папки `backend`. Подставьте адрес и пользователя из `.env`:

```bash
psql "postgresql://practicum@127.0.0.1:5432/practicum" -v ON_ERROR_STOP=1 -f test/postgres_initial_stub.sql
```

## Проверка API

Запустите backend и тестовую базу, затем в отдельной папке выполните:

```bash
git clone --branch sprint-15-mongo --depth 1 https://git.sourcecraft.dev/practicum/tests-back-to-the-film.git
cd tests-back-to-the-film
BASE_URL=http://localhost:3000/api/afisha/ bash api/run.sh
```

Нужен Node.js 18 или новее. Проверки изменяют данные: используйте отдельную тестовую базу. Результаты выводятся в консоль и `api/test-results/results.json`.

Команда `api/run.sh` из этой ветки проверяет API по HTTP и работает с бэкендом на PostgreSQL. Проверка расписания принимает строковый `hall`, как в [OpenAPI](film.yml). В ветке `main` тестов проверка `Number.isInteger` для `hall` приводит к падению этого сценария.

Локальные e2e-тесты используют тот же SQL-каталог и создают отдельную временную схему. Запустить их из папки `backend`, указав URL тестовой базы с данными для подключения:

```bash
TEST_DATABASE_URL=postgresql://user:password@127.0.0.1:5432/practicum_test npm run test:e2e -- --runInBand
```
