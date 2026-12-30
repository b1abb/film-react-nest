\set ON_ERROR_STOP on
BEGIN;
\ir prac.init.sql
\ir prac.films.sql
\ir prac.schedules.sql
COMMIT;
