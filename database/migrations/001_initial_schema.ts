import {SQLiteDatabase} from 'react-native-sqlite-storage';

export const up = async (db: SQLiteDatabase): Promise<void> => {
  await db.executeSql(`
    CREATE TABLE IF NOT EXISTS medications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      dosage_amount REAL NOT NULL,
      dosage_unit TEXT NOT NULL,
      schedule_type TEXT NOT NULL DEFAULT 'daily',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  await db.executeSql(`
    CREATE TABLE IF NOT EXISTS medication_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      medication_id INTEGER NOT NULL,
      time TEXT NOT NULL,
      notification_id TEXT,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (medication_id) REFERENCES medications (id) ON DELETE CASCADE
    );
  `);
};

export const down = async (db: SQLiteDatabase): Promise<void> => {
  await db.executeSql('DROP TABLE IF EXISTS medication_schedules;');
  await db.executeSql('DROP TABLE IF EXISTS medications;');
};
