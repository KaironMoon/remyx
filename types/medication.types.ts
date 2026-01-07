export type DosageUnit = '정' | '캡슐' | '포' | '방울' | 'ml' | '스푼' | '패치' | '앰플';

export type ScheduleType = 'daily' | 'interval' | 'weekly' | 'cyclic';

export interface Medication {
  id: number;
  name: string;
  dosageAmount: number;
  dosageUnit: DosageUnit;
  scheduleType: ScheduleType;
  inventoryCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MedicationSchedule {
  id: number;
  medicationId: number;
  time: string; // HH:mm format
  notificationId: string | null;
  isEnabled: boolean;
}

export interface MedicationWithSchedules extends Medication {
  schedules: MedicationSchedule[];
}

export interface CreateMedicationDTO {
  name: string;
  dosageAmount: number;
  dosageUnit: DosageUnit;
  scheduleType: 'daily';
  inventoryCount: number;
  times: string[]; // Array of HH:mm strings
}

export interface UpdateMedicationDTO extends Partial<Omit<CreateMedicationDTO, 'scheduleType'>> {
  id: number;
  scheduleType?: 'daily';
  inventoryCount?: number;
}

export type IntakeStatus = 'taken' | 'skipped' | 'pending';

export interface MedicationIntakeLog {
  id: number;
  medicationId: number;
  scheduleId: number;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  actualTime: string | null; // ISO 8601 datetime
  status: IntakeStatus;
  photoPath?: string | null;
  skipReason?: string | null;
  telegramMessageId?: string | null;
  telegramSent?: boolean;
  telegramRetryCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface DailyIntakeRecord {
  date: string; // YYYY-MM-DD
  dayOfWeek: string; // 월, 화, 수...
  totalScheduled: number;
  totalTaken: number;
  intakes: IntakeWithMedication[];
}

export interface IntakeWithMedication extends MedicationIntakeLog {
  medicationName: string;
  dosageAmount: number;
  dosageUnit: DosageUnit;
}

export interface TelegramConfig {
  botToken: string;
  chatId: string;
}

export interface TelegramQueueItem {
  id: number;
  intakeLogId: number;
  messageType: 'photo' | 'text';
  photoPath?: string;
  messageText?: string;
  retryCount: number;
  lastAttemptAt?: string;
  errorMessage?: string;
  createdAt: string;
}
