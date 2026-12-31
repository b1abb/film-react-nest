DO $$
BEGIN
  IF to_regclass('films') IS NULL OR to_regclass('schedules') IS NULL
      OR to_regclass('bookings') IS NULL THEN
    RAISE EXCEPTION 'Сначала запустите бэкенд для применения миграций TypeORM';
  END IF;
END
$$;
