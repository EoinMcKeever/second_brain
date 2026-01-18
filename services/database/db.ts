/**
 * Database connection singleton and migration runner
 */
import * as SQLite from 'expo-sqlite';
import { migrations, CURRENT_VERSION } from './migrations';

class Database {
  private db: SQLite.SQLiteDatabase | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  /**
   * Initialize the database and run migrations
   */
  async init(): Promise<void> {
    if (this.initialized) return;

    // Prevent multiple simultaneous init calls
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this._doInit();
    return this.initPromise;
  }

  private async _doInit(): Promise<void> {
    try {
      this.db = await SQLite.openDatabaseAsync('second_brain.db');
      await this.runMigrations();
      this.initialized = true;
      console.log('Database initialized successfully');
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw new Error('Database initialization failed');
    }
  }

  /**
   * Get the database instance (throws if not initialized)
   */
  getDb(): SQLite.SQLiteDatabase {
    if (!this.db) {
      throw new Error('Database not initialized. Call init() first.');
    }
    return this.db;
  }

  /**
   * Run database migrations
   */
  private async runMigrations(): Promise<void> {
    const db = this.getDb();

    // Get current version
    let currentVersion = 0;
    try {
      const result = await db.getFirstAsync<{ user_version: number }>(
        'PRAGMA user_version'
      );
      currentVersion = result?.user_version || 0;
    } catch (error) {
      console.error('Failed to get database version:', error);
    }

    console.log(`Current database version: ${currentVersion}, target: ${CURRENT_VERSION}`);

    // Run migrations if needed
    if (currentVersion < CURRENT_VERSION) {
      for (let version = currentVersion + 1; version <= CURRENT_VERSION; version++) {
        const migration = migrations[version];
        if (migration) {
          console.log(`Running migration ${version}...`);
          await this.executeMigration(migration);
          console.log(`Migration ${version} complete`);
        }
      }
      // Update version
      await db.execAsync(`PRAGMA user_version = ${CURRENT_VERSION}`);
      console.log(`Database migrated to version ${CURRENT_VERSION}`);
    }
  }

  /**
   * Execute a migration, handling special __SAFE_ALTER__ markers
   * that allow ALTER TABLE statements to fail gracefully if column already exists
   */
  private async executeMigration(migration: string): Promise<void> {
    const db = this.getDb();

    // Check for __SAFE_ALTER__ markers
    const safeAlterPattern = /-- __SAFE_ALTER__ (\w+) ADD COLUMN (.+);/g;
    const safeAlters: { table: string; columnDef: string }[] = [];
    let match;

    while ((match = safeAlterPattern.exec(migration)) !== null) {
      safeAlters.push({ table: match[1], columnDef: match[2] });
    }

    // Execute safe ALTER TABLE statements individually with error handling
    for (const { table, columnDef } of safeAlters) {
      const alterSql = `ALTER TABLE ${table} ADD COLUMN ${columnDef}`;
      try {
        await db.execAsync(alterSql);
        console.log(`  Added column: ${table}.${columnDef.split(' ')[0]}`);
      } catch (error: any) {
        // Ignore "duplicate column" errors - column already exists
        if (error?.message?.includes('duplicate column')) {
          console.log(`  Column already exists: ${table}.${columnDef.split(' ')[0]}`);
        } else {
          throw error;
        }
      }
    }

    // Remove __SAFE_ALTER__ lines and execute remaining SQL
    const remainingSql = migration
      .split('\n')
      .filter(line => !line.trim().startsWith('-- __SAFE_ALTER__'))
      .join('\n')
      .trim();

    if (remainingSql) {
      await db.execAsync(remainingSql);
    }
  }

  /**
   * Reset the database (development only)
   */
  async resetDatabase(): Promise<void> {
    const db = this.getDb();

    console.log('Resetting database...');

    // Reset version to 0
    await db.execAsync('PRAGMA user_version = 0');

    // Run all migrations from scratch
    for (let version = 1; version <= CURRENT_VERSION; version++) {
      const migration = migrations[version];
      if (migration) {
        console.log(`Running migration ${version}`);
        await db.execAsync(migration);
      }
    }

    // Update version
    await db.execAsync(`PRAGMA user_version = ${CURRENT_VERSION}`);
    console.log('Database reset complete');
  }

  // ==================== QUERY HELPERS ====================

  /**
   * Execute a SELECT query and return all rows
   */
  async query<T>(sql: string, params: any[] = []): Promise<T[]> {
    const db = this.getDb();
    try {
      return await db.getAllAsync<T>(sql, params);
    } catch (error) {
      console.error('Query failed:', error, sql, params);
      throw error;
    }
  }

  /**
   * Execute a SELECT query and return the first row
   */
  async queryFirst<T>(sql: string, params: any[] = []): Promise<T | null> {
    const db = this.getDb();
    try {
      return await db.getFirstAsync<T>(sql, params);
    } catch (error) {
      console.error('Query failed:', error, sql, params);
      throw error;
    }
  }

  /**
   * Execute a non-SELECT statement (INSERT, UPDATE, DELETE)
   */
  async execute(sql: string, params: any[] = []): Promise<SQLite.SQLiteRunResult> {
    const db = this.getDb();
    try {
      return await db.runAsync(sql, params);
    } catch (error) {
      console.error('Execute failed:', error, sql, params);
      throw error;
    }
  }

  /**
   * Execute multiple statements in a batch
   */
  async execBatch(sql: string): Promise<void> {
    const db = this.getDb();
    try {
      await db.execAsync(sql);
    } catch (error) {
      console.error('Batch execute failed:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const db = new Database();

// Export helper to get current ISO timestamp
export function nowISO(): string {
  return new Date().toISOString();
}
