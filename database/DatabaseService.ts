import SQLite, {SQLiteDatabase} from 'react-native-sqlite-storage';
import {runMigrations} from './migrations';

SQLite.enablePromise(true);
SQLite.DEBUG(false);

class DatabaseService {
  private db: SQLiteDatabase | null = null;
  private readonly databaseName = 'remyx.db';
  private readonly databaseLocation = 'default';

  async init(): Promise<SQLiteDatabase> {
    if (this.db) {
      return this.db;
    }

    try {
      console.log('[DatabaseService] Opening database...');
      this.db = await SQLite.openDatabase({
        name: this.databaseName,
        location: this.databaseLocation,
      });

      console.log('[DatabaseService] Database opened successfully');

      await this.enableForeignKeys();

      console.log('[DatabaseService] Creating tables directly...');
      await this.createTablesDirectly();

      console.log('[DatabaseService] Initialization complete');
      return this.db;
    } catch (error) {
      console.error('[DatabaseService] Initialization error:', error);
      console.error('[DatabaseService] Error details:', JSON.stringify(error));
      throw new Error(`Failed to initialize database: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async enableForeignKeys(): Promise<void> {
    if (this.db) {
      await this.db.executeSql('PRAGMA foreign_keys = ON;');
      console.log('Foreign keys enabled');
    }
  }

  private async createTablesDirectly(): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    try {
      // Create medications table
      await this.db.executeSql(`
        CREATE TABLE IF NOT EXISTS medications (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          dosage_amount REAL NOT NULL,
          dosage_unit TEXT NOT NULL,
          schedule_type TEXT NOT NULL DEFAULT 'daily',
          inventory_count REAL NOT NULL DEFAULT 0,
          is_active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      console.log('[DatabaseService] Created medications table');

      // Add inventory_count column if it doesn't exist (for existing databases)
      try {
        await this.db.executeSql(`
          ALTER TABLE medications ADD COLUMN inventory_count REAL NOT NULL DEFAULT 0;
        `);
        console.log('[DatabaseService] Added inventory_count column');
      } catch (error: any) {
        // Column already exists or other error - check if it's the "duplicate column" error
        if (error.message && error.message.includes('duplicate column')) {
          console.log('[DatabaseService] inventory_count column already exists');
        } else {
          console.log('[DatabaseService] ALTER TABLE error (may be expected):', error.message);
        }
      }

      // Create medication_schedules table
      await this.db.executeSql(`
        CREATE TABLE IF NOT EXISTS medication_schedules (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          medication_id INTEGER NOT NULL,
          time TEXT NOT NULL,
          notification_id TEXT,
          is_enabled INTEGER NOT NULL DEFAULT 1,
          FOREIGN KEY (medication_id) REFERENCES medications (id) ON DELETE CASCADE
        );
      `);
      console.log('[DatabaseService] Created medication_schedules table');

      // Create medication_intake_log table
      await this.db.executeSql(`
        CREATE TABLE IF NOT EXISTS medication_intake_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          medication_id INTEGER NOT NULL,
          schedule_id INTEGER NOT NULL,
          scheduled_date TEXT NOT NULL,
          scheduled_time TEXT NOT NULL,
          actual_time TEXT,
          status TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (medication_id) REFERENCES medications (id) ON DELETE CASCADE,
          FOREIGN KEY (schedule_id) REFERENCES medication_schedules (id) ON DELETE CASCADE
        );
      `);
      console.log('[DatabaseService] Created medication_intake_log table');

      // Add photo and telegram columns to medication_intake_log (for existing databases)
      const columnsToAdd = [
        {name: 'photo_path', type: 'TEXT'},
        {name: 'skip_reason', type: 'TEXT'},
        {name: 'telegram_message_id', type: 'TEXT'},
        {name: 'telegram_sent', type: 'INTEGER DEFAULT 0'},
        {name: 'telegram_retry_count', type: 'INTEGER DEFAULT 0'},
      ];

      for (const column of columnsToAdd) {
        try {
          await this.db.executeSql(`
            ALTER TABLE medication_intake_log ADD COLUMN ${column.name} ${column.type};
          `);
          console.log(`[DatabaseService] Added ${column.name} column`);
        } catch (error: any) {
          if (error.message && error.message.includes('duplicate column')) {
            console.log(`[DatabaseService] ${column.name} column already exists`);
          } else {
            console.log(`[DatabaseService] ALTER TABLE error for ${column.name} (may be expected):`, error.message);
          }
        }
      }

      // Create telegram_queue table
      await this.db.executeSql(`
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
      console.log('[DatabaseService] Created telegram_queue table');

      // Create indexes
      await this.db.executeSql(`
        CREATE INDEX IF NOT EXISTS idx_medications_active ON medications(is_active);
      `);
      await this.db.executeSql(`
        CREATE INDEX IF NOT EXISTS idx_schedules_medication ON medication_schedules(medication_id);
      `);
      await this.db.executeSql(`
        CREATE INDEX IF NOT EXISTS idx_intake_log_date ON medication_intake_log(scheduled_date);
      `);
      await this.db.executeSql(`
        CREATE INDEX IF NOT EXISTS idx_intake_log_medication ON medication_intake_log(medication_id);
      `);
      await this.db.executeSql(`
        CREATE INDEX IF NOT EXISTS idx_telegram_queue_retry ON telegram_queue(retry_count, created_at);
      `);
      console.log('[DatabaseService] Created indexes');
    } catch (error) {
      console.error('[DatabaseService] Failed to create tables:', error);
      throw error;
    }
  }

  async getDatabase(): Promise<SQLiteDatabase> {
    if (!this.db) {
      return await this.init();
    }
    return this.db;
  }

  async close(): Promise<void> {
    if (this.db) {
      await this.db.close();
      console.log('Database closed');
      this.db = null;
    }
  }

  async resetDatabase(): Promise<void> {
    try {
      await this.close();
      await SQLite.deleteDatabase({name: this.databaseName});
      console.log('Database deleted');
      await this.init();
      console.log('Database reset complete');
    } catch (error) {
      console.error('Database reset error:', error);
      throw error;
    }
  }
}

export default new DatabaseService();
