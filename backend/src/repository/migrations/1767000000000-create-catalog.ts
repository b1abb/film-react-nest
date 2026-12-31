import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCatalog1767000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE films (
        id uuid PRIMARY KEY,
        rating double precision NOT NULL,
        director text NOT NULL,
        tags text[] NOT NULL,
        title text NOT NULL,
        about text NOT NULL,
        description text NOT NULL,
        image text NOT NULL,
        cover text NOT NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE schedules (
        id uuid PRIMARY KEY,
        film_id uuid NOT NULL,
        daytime text NOT NULL,
        hall text NOT NULL,
        rows integer NOT NULL,
        seats integer NOT NULL,
        price double precision NOT NULL,
        taken text[] NOT NULL DEFAULT '{}',
        bookings jsonb NOT NULL DEFAULT '[]',
        CONSTRAINT schedules_film_id_fkey
          FOREIGN KEY (film_id) REFERENCES films(id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX schedules_film_id_idx ON schedules (film_id)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE schedules');
    await queryRunner.query('DROP TABLE films');
  }
}
