import {SQLiteDatabase} from 'react-native-sqlite-storage';
import * as migration001 from './migrations/001_initial_schema';
import * as migration002 from './migrations/002_add_indexes';

interface Migration {
  version: number;
  up: (db: SQLiteDatabase) => Promise<void>;
  down: (db: SQLiteDatabase) => Promise<void>;
}

const migrations: Migration[] = [
  {version: 1, ...migration001},
  {version: 2, ...migration002},
];

export const runMigrations = async (db: SQLiteDatabase): Promise<void> => {
  try {
    const [result] = await db.executeSql('PRAGMA user_version;');
    const currentVersion = result.rows.item(0).user_version;

    console.log(`Current database version: ${currentVersion}`);

    for (const migration of migrations) {
      if (migration.version > currentVersion) {
        console.log(`Running migration ${migration.version}...`);
        await db.transaction(async tx => {
          await migration.up(tx as any);
          await tx.executeSql(`PRAGMA user_version = ${migration.version};`);
        });
        console.log(`Migration ${migration.version} completed`);
      }
    }

    console.log('All migrations completed successfully');
  } catch (error) {
    console.error('Migration error:', error);
    throw error;
  }
};

export const rollbackMigration = async (
  db: SQLiteDatabase,
  targetVersion: number,
): Promise<void> => {
  const [result] = await db.executeSql('PRAGMA user_version;');
  const currentVersion = result.rows.item(0).user_version;

  for (let i = migrations.length - 1; i >= 0; i--) {
    const migration = migrations[i];
    if (migration.version <= currentVersion && migration.version > targetVersion) {
      console.log(`Rolling back migration ${migration.version}...`);
      await db.transaction(async tx => {
        await migration.down(tx as any);
        await tx.executeSql(`PRAGMA user_version = ${migration.version - 1};`);
      });
      console.log(`Migration ${migration.version} rolled back`);
    }
  }
};
