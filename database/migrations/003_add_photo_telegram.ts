import {SQLiteDatabase} from 'react-native-sqlite-storage';

export const up = async (db: SQLiteDatabase): Promise<void> => {
  // Add new columns to medication_intake_log table
  try {
    await db.executeSql(`
      ALTER TABLE medication_intake_log ADD COLUMN photo_path TEXT;
    `);
  } catch (error: any) {
    if (!error.message || !error.message.includes('duplicate column')) {
      console.error('[Migration 003] Error adding photo_path column:', error);
    }
  }

  try {
    await db.executeSql(`
      ALTER TABLE medication_intake_log ADD COLUMN skip_reason TEXT;
    `);
  } catch (error: any) {
    if (!error.message || !error.message.includes('duplicate column')) {
      console.error('[Migration 003] Error adding skip_reason column:', error);
    }
  }

  try {
    await db.executeSql(`
      ALTER TABLE medication_intake_log ADD COLUMN telegram_message_id TEXT;
    `);
  } catch (error: any) {
    if (!error.message || !error.message.includes('duplicate column')) {
      console.error('[Migration 003] Error adding telegram_message_id column:', error);
    }
  }

  try {
    await db.executeSql(`
      ALTER TABLE medication_intake_log ADD COLUMN telegram_sent INTEGER DEFAULT 0;
    `);
  } catch (error: any) {
    if (!error.message || !error.message.includes('duplicate column')) {
      console.error('[Migration 003] Error adding telegram_sent column:', error);
    }
  }

  try {
    await db.executeSql(`
      ALTER TABLE medication_intake_log ADD COLUMN telegram_retry_count INTEGER DEFAULT 0;
    `);
  } catch (error: any) {
    if (!error.message || !error.message.includes('duplicate column')) {
      console.error('[Migration 003] Error adding telegram_retry_count column:', error);
    }
  }

  // Create telegram_queue table
  await db.executeSql(`
    CREATE TABLE IF NOT EXISTS telegram_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      intake_log_id INTEGER NOT NULL,
      message_type TEXT NOT NULL,
      photo_path TEXT,
      message_text TEXT,
      retry_count INTEGER DEFAULT 0,
      last_attempt_at TEXT,
      error_message TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (intake_log_id) REFERENCES medication_intake_log (id) ON DELETE CASCADE
    );
  `);

  // Create index for efficient queue processing
  await db.executeSql(`
    CREATE INDEX IF NOT EXISTS idx_telegram_queue_retry
    ON telegram_queue(retry_count, created_at);
  `);

  console.log('[Migration 003] Successfully added photo and Telegram support');
};

export const down = async (db: SQLiteDatabase): Promise<void> => {
  // Drop telegram_queue table
  await db.executeSql('DROP TABLE IF EXISTS telegram_queue;');

  // Note: SQLite doesn't support DROP COLUMN easily
  // In a real rollback scenario, you would need to:
  // 1. Create new table without the columns
  // 2. Copy data from old table to new table
  // 3. Drop old table
  // 4. Rename new table to old table name

  console.log('[Migration 003] Rolled back photo and Telegram support');
};
