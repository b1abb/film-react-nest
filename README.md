# FILM!

[Открыть сайт](https://film-b1abb.nomorepartiessite.ru/) · [Каталог фильмов в API](https://api.film-b1abb.nomorepartiessite.ru/api/afisha/films)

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

## Запуск в Docker

Из корня репозитория:

```bash
cp .env.example .env
docker compose up -d --build
docker compose ps -a
```

Nginx отдаёт сайт на [localhost](http://localhost) и передаёт запросы
`/api/` и `/content/` в NestJS. Сервис `frontend` копирует сборку
в общий том и завершает работу с кодом 0. PostgreSQL и pgAdmin хранят
данные в отдельных томах.

При старте бэкенд создаёт таблицы миграциями TypeORM. Дождитесь статуса
`healthy` у бэкенда и загрузите тестовый каталог из корня репозитория.

```bash
cat backend/test/prac.init.sql backend/test/prac.films.sql backend/test/prac.schedules.sql | \
  docker compose exec -T database sh -c 'psql -v ON_ERROR_STOP=1 -1 -f - -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

В [pgAdmin](http://localhost:8080) войдите с учётными данными из `.env`.
Для подключения к PostgreSQL укажите хост `database`, порт `5432` и
значения `DATABASE_NAME`, `DATABASE_USERNAME` и `DATABASE_PASSWORD`.
Для ручной загрузки в Query Tool по очереди выполните файлы из `backend/test`.
`prac.init.sql` проверяет готовность таблиц после миграций, `prac.films.sql`
добавляет фильмы, `prac.schedules.sql` добавляет сеансы. Повторный запуск
сохраняет существующие записи и занятые места.

Формат логов задаётся через `LOG_FORMAT`. Доступны `dev`, `json`
и `tskv`. Docker Compose по умолчанию использует JSON.

## Развёртывание из GHCR

При обновлении `main` GitHub Actions собирает образы `backend`,
`frontend` и `nginx` и публикует их с тегами `latest` и SHA коммита.
Для ветки `review-2-deploy` используются теги `review-2-deploy` и SHA
коммита. Чтобы запустить эту версию, задайте `IMAGE_TAG` в `.env`.

На сервер с Docker Compose скопируйте `docker-compose.yml`, `.env.example`
и три файла `backend/test/prac.*.sql`, сохранив структуру каталогов.
Создайте `.env` по примеру и задайте собственные пароли. При необходимости
укажите нужный префикс образов в `IMAGE_PREFIX` и SHA релиза в `IMAGE_TAG`.
Для приватных пакетов предварительно авторизуйтесь в GHCR с доступом на чтение.
Для прямого доступа к Nginx по публичному IP задайте `HTTP_HOST=0.0.0.0`
и откройте TCP-порт `HTTP_PORT` в группе безопасности сервера.

```bash
docker compose pull
docker compose up -d --no-build --pull never
docker compose ps -a
```

При первом запуске загрузите каталог той же командой, что и при локальном
запуске. Для доступа к pgAdmin на сервере используйте SSH-туннель
`ssh -L 8080:127.0.0.1:8080 user@server`. PostgreSQL доступен внутри
сети Compose.

### HTTPS на учебном сервере

Для доменов FILM! на сервере также нужны `docker-compose.https.yml`
и `nginx/https.conf`. У обоих доменов должна быть A-запись с публичным
IP сервера. Откройте TCP-порты 80 и 443. После запуска HTTP-версии
выпустите сертификат через Certbot на хосте. Команда рассчитана на имя
Compose-проекта `film`.

```bash
sudo certbot certonly --webroot \
  -w "$(sudo docker volume inspect film_frontend-files --format '{{.Mountpoint}}')" \
  -d film-b1abb.nomorepartiessite.ru -d api.film-b1abb.nomorepartiessite.ru
```

Добавьте в серверный `.env` строку
`COMPOSE_FILE=docker-compose.yml:docker-compose.https.yml` и выполните
`docker compose up -d --no-deps --no-build nginx`. Для продления сертификата
на сервере включён `certbot.timer`. После продления хук Certbot проверяет
конфигурацию и перезагружает Nginx. Ключи хранятся на сервере в `/etc/letsencrypt`.
