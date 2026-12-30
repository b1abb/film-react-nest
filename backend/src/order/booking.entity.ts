import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
} from 'typeorm';
import { Schedule } from '../films/schedule.entity';

@Entity('bookings')
@Unique('bookings_seat_key', ['scheduleId', 'row', 'seat'])
export class BookingEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Index('bookings_order_id_idx')
  @Column('uuid', { name: 'order_id' })
  orderId: string;

  @Column('uuid', { name: 'schedule_id' })
  scheduleId: string;

  @ManyToOne(() => Schedule, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'schedule_id',
    foreignKeyConstraintName: 'bookings_schedule_id_fkey',
  })
  schedule: Schedule;

  @Column('integer', { name: 'row_number' })
  row: number;

  @Column('integer')
  seat: number;

  @Column('text')
  daytime: string;

  @Column('double precision')
  price: number;

  @Index('bookings_email_idx')
  @Column('text', { select: false })
  email: string;

  @Column('text', { select: false })
  phone: string;
}
