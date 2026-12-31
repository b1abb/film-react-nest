import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBookings1767000001000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // Keep old writers out between the backfill and removal of the JSON column.
    await queryRunner.query('LOCK TABLE schedules IN ACCESS EXCLUSIVE MODE');
    await queryRunner.query(`
      CREATE TABLE bookings (
        id uuid PRIMARY KEY,
        order_id uuid NOT NULL,
        schedule_id uuid NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
        row_number integer NOT NULL,
        seat integer NOT NULL,
        daytime text NOT NULL,
        price double precision NOT NULL,
        email text NOT NULL,
        phone text NOT NULL,
        CONSTRAINT bookings_seat_key UNIQUE (schedule_id, row_number, seat)
      )
    `);
    // Legacy orders were grouped per session and had no shared order ID.
    await queryRunner.query(`
      INSERT INTO bookings (
        id, order_id, schedule_id, row_number, seat, daytime, price, email, phone
      )
      SELECT (ticket->>'id')::uuid, (booking->'tickets'->0->>'id')::uuid,
             s.id, (ticket->>'row')::integer, (ticket->>'seat')::integer,
             ticket->>'daytime', (ticket->>'price')::double precision,
             booking->>'email', booking->>'phone'
      FROM schedules s
      CROSS JOIN LATERAL jsonb_array_elements(s.bookings) AS booking
      LEFT JOIN LATERAL jsonb_array_elements(booking->'tickets') AS ticket ON true
    `);
    await queryRunner.query(
      'CREATE INDEX bookings_email_idx ON bookings (email)',
    );
    await queryRunner.query(
      'CREATE INDEX bookings_order_id_idx ON bookings (order_id)',
    );
    await queryRunner.query('ALTER TABLE schedules DROP COLUMN bookings');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE schedules ADD COLUMN bookings jsonb NOT NULL DEFAULT '[]'
    `);
    await queryRunner.query(`
      WITH orders AS (
        SELECT b.schedule_id, b.order_id, b.email, b.phone,
               jsonb_agg(jsonb_build_object(
                 'id', b.id, 'film', s.film_id, 'session', b.schedule_id,
                 'row', b.row_number, 'seat', b.seat,
                 'daytime', b.daytime, 'price', b.price
               ) ORDER BY b.row_number, b.seat) AS tickets
        FROM bookings b
        JOIN schedules s ON s.id = b.schedule_id
        GROUP BY b.schedule_id, b.order_id, b.email, b.phone
      )
      UPDATE schedules s SET bookings = grouped.items
      FROM (
        SELECT schedule_id, jsonb_agg(jsonb_build_object(
          'email', email, 'phone', phone, 'tickets', tickets
        ) ORDER BY order_id) AS items
        FROM orders
        GROUP BY schedule_id
      ) grouped
      WHERE grouped.schedule_id = s.id
    `);
    await queryRunner.query('DROP TABLE bookings');
  }
}
