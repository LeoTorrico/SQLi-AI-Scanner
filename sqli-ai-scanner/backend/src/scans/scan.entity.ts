import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { InterpretedFinding, ScanTarget } from '../engines/types';

export type ScanStatus = 'pending' | 'running' | 'completed' | 'failed';

@Entity('scans')
export class Scan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ nullable: true })
  name?: string;

  @Column()
  engine: string;

  @Column({ nullable: true })
  authHeader?: string;

  @Column({ type: 'simple-json' })
  targets: ScanTarget[];

  @Column({ default: 'pending' })
  status: ScanStatus;

  @Column({ type: 'simple-json', nullable: true })
  findings?: InterpretedFinding[];

  @Column({ type: 'simple-json', nullable: true })
  summary?: {
    totalFindings: number;
    vulnerable: number;
    falsePositives: number;
    bySeverity: Record<string, number>;
    interpretedBy: string;
  };

  @Column({ type: 'text', nullable: true })
  error?: string;
}
