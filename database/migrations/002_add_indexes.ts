import {SQLiteDatabase} from 'react-native-sqlite-storage';

export const up = async (db: SQLiteDatabase): Promise<void> => {
  await db.executeSql(`
    CREATE INDEX IF NOT EXISTS idx_medications_active
    ON medications(is_active);
  `);

  await db.executeSql(`
    CREATE INDEX IF NOT EXISTS idx_schedules_medication
    ON medication_schedules(medication_id);
  `);

  await db.executeSql(`
    CREATE INDEX IF NOT EXISTS idx_schedules_time
    ON medication_schedules(time);
  `);
};

export const down = async (db: SQLiteDatabase): Promise<void> => {
  await db.executeSql('DROP INDEX IF EXISTS idx_medications_active;');
  await db.executeSql('DROP INDEX IF EXISTS idx_schedules_medication;');
  await db.executeSql('DROP INDEX IF EXISTS idx_schedules_time;');
};
