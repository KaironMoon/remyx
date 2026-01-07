import DatabaseService from '../database/DatabaseService';
import {
  MedicationIntakeLog,
  DailyIntakeRecord,
  IntakeWithMedication,
  IntakeStatus,
} from '../types/medication.types';

class IntakeLogService {
  // Record medication intake
  async recordIntake(
    medicationId: number,
    scheduleId: number,
    scheduledDate: string,
    scheduledTime: string,
    status: IntakeStatus,
    actualTime?: string,
    photoPath?: string,
    skipReason?: string,
  ): Promise<MedicationIntakeLog> {
    const db = await DatabaseService.getDatabase();
    const now = new Date().toISOString();
    const actual = actualTime || (status === 'taken' ? now : null);

    // Check if record already exists
    const [existing] = await db.executeSql(
      `SELECT * FROM medication_intake_log
       WHERE medication_id = ? AND schedule_id = ? AND scheduled_date = ? AND scheduled_time = ?`,
      [medicationId, scheduleId, scheduledDate, scheduledTime],
    );

    let logId: number;

    if (existing.rows.length > 0) {
      // Update existing record
      const existingLog = existing.rows.item(0);
      await db.executeSql(
        `UPDATE medication_intake_log
         SET status = ?, actual_time = ?, photo_path = ?, skip_reason = ?, updated_at = ?
         WHERE id = ?`,
        [status, actual, photoPath || null, skipReason || null, now, existingLog.id],
      );
      logId = existingLog.id;
    } else {
      // Create new record
      const [result] = await db.executeSql(
        `INSERT INTO medication_intake_log
         (medication_id, schedule_id, scheduled_date, scheduled_time, actual_time, status, photo_path, skip_reason, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [medicationId, scheduleId, scheduledDate, scheduledTime, actual, status, photoPath || null, skipReason || null, now, now],
      );
      logId = result.insertId || 0;
    }

    // Retrieve the log
    const [log] = await db.executeSql(
      'SELECT * FROM medication_intake_log WHERE id = ?',
      [logId],
    );

    return this.mapRowToIntakeLog(log.rows.item(0));
  }

  // Get daily intake records for a date range
  async getDailyIntakeRecords(
    startDate: string,
    endDate: string,
  ): Promise<DailyIntakeRecord[]> {
    const db = await DatabaseService.getDatabase();

    // Get all active medications and their schedules
    const [medicationsResult] = await db.executeSql(
      'SELECT * FROM medications WHERE is_active = 1',
    );

    const [schedulesResult] = await db.executeSql(
      'SELECT * FROM medication_schedules WHERE is_enabled = 1',
    );

    // Get all intake logs in date range
    const [logsResult] = await db.executeSql(
      `SELECT l.*, m.name as medication_name, m.dosage_amount, m.dosage_unit
       FROM medication_intake_log l
       JOIN medications m ON l.medication_id = m.id
       WHERE l.scheduled_date >= ? AND l.scheduled_date <= ?
       ORDER BY l.scheduled_date DESC, l.scheduled_time ASC`,
      [startDate, endDate],
    );

    // Build medication map
    const medicationMap = new Map<number, any>();
    for (let i = 0; i < medicationsResult.rows.length; i++) {
      const med = medicationsResult.rows.item(i);
      medicationMap.set(med.id, med);
    }

    // Build schedule map (medicationId -> schedules)
    const scheduleMap = new Map<number, any[]>();
    for (let i = 0; i < schedulesResult.rows.length; i++) {
      const schedule = schedulesResult.rows.item(i);
      if (!scheduleMap.has(schedule.medication_id)) {
        scheduleMap.set(schedule.medication_id, []);
      }
      scheduleMap.get(schedule.medication_id)!.push(schedule);
    }

    // Build intake log map (date-medId-schedId -> log)
    const logMap = new Map<string, any>();
    for (let i = 0; i < logsResult.rows.length; i++) {
      const log = logsResult.rows.item(i);
      const key = `${log.scheduled_date}-${log.medication_id}-${log.schedule_id}`;
      logMap.set(key, log);
    }

    // Calculate dose counters for each medication (for inventory management)
    const doseCounters = new Map<number, number>();
    const maxDoses = new Map<number, number>();

    for (let i = 0; i < medicationsResult.rows.length; i++) {
      const med = medicationsResult.rows.item(i);
      doseCounters.set(med.id, 0);

      // Calculate max available doses from inventory
      if (med.inventory_count > 0 && med.dosage_amount > 0) {
        const max = Math.floor(med.inventory_count / med.dosage_amount);
        maxDoses.set(med.id, max);
      } else {
        maxDoses.set(med.id, Infinity); // No limit if inventory is 0 or not set
      }
    }

    // Generate all dates in range
    const dates = this.getDateRange(startDate, endDate);
    const dateRecords: DailyIntakeRecord[] = [];

    for (const date of dates) {
      const dayOfWeek = this.getDayOfWeek(date);
      const intakes: IntakeWithMedication[] = [];
      let totalScheduled = 0;
      let totalTaken = 0;

      // For each medication
      for (let i = 0; i < medicationsResult.rows.length; i++) {
        const med = medicationsResult.rows.item(i);
        const schedules = scheduleMap.get(med.id) || [];

        // Check if date is on or after medication creation date
        const medCreatedDate = med.created_at.split('T')[0]; // Extract YYYY-MM-DD
        if (date < medCreatedDate) {
          continue; // Skip dates before medication was created
        }

        // For each schedule time
        for (const schedule of schedules) {
          const logKey = `${date}-${med.id}-${schedule.id}`;
          const log = logMap.get(logKey);

          if (log) {
            // Has intake log - always include and count toward limit
            totalScheduled++;
            if (log.status === 'taken') {
              const currentCount = doseCounters.get(med.id) || 0;
              doseCounters.set(med.id, currentCount + 1);
              totalTaken++;
            }

            intakes.push({
              id: log.id,
              medicationId: log.medication_id,
              scheduleId: log.schedule_id,
              scheduledDate: log.scheduled_date,
              scheduledTime: log.scheduled_time,
              actualTime: log.actual_time,
              status: log.status as IntakeStatus,
              createdAt: log.created_at,
              updatedAt: log.updated_at,
              medicationName: log.medication_name,
              dosageAmount: log.dosage_amount,
              dosageUnit: log.dosage_unit,
            });
          } else {
            // No log yet - check if we can create pending entry
            const currentDoseCount = doseCounters.get(med.id) || 0;
            const maxDoseCount = maxDoses.get(med.id) || Infinity;

            if (currentDoseCount < maxDoseCount) {
              // Still have doses available - create pending entry
              totalScheduled++;
              const newCount = doseCounters.get(med.id) || 0;
              doseCounters.set(med.id, newCount + 1);

              intakes.push({
                id: 0, // No ID yet
                medicationId: med.id,
                scheduleId: schedule.id,
                scheduledDate: date,
                scheduledTime: schedule.time,
                actualTime: null,
                status: 'pending',
                createdAt: '',
                updatedAt: '',
                medicationName: med.name,
                dosageAmount: med.dosage_amount,
                dosageUnit: med.dosage_unit,
              });
            }
            // If no doses available, don't create pending entry
          }
        }
      }

      // Sort intakes by time
      intakes.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

      dateRecords.push({
        date,
        dayOfWeek,
        totalScheduled,
        totalTaken,
        intakes,
      });
    }

    return dateRecords;
  }

  // Calculate adherence rate for a date range
  async getAdherenceRate(startDate: string, endDate: string): Promise<{
    totalScheduled: number;
    totalTaken: number;
    rate: number;
  }> {
    const db = await DatabaseService.getDatabase();

    // Get total scheduled (medications * schedules * days)
    const [medicationsResult] = await db.executeSql(
      'SELECT * FROM medications WHERE is_active = 1',
    );

    const [schedulesResult] = await db.executeSql(
      'SELECT * FROM medication_schedules WHERE is_enabled = 1',
    );

    // Calculate schedules per medication
    const schedulesPerMed = new Map<number, number>();
    for (let i = 0; i < schedulesResult.rows.length; i++) {
      const schedule = schedulesResult.rows.item(i);
      const count = schedulesPerMed.get(schedule.medication_id) || 0;
      schedulesPerMed.set(schedule.medication_id, count + 1);
    }

    // Calculate max doses for each medication
    const maxDoses = new Map<number, number>();
    for (let i = 0; i < medicationsResult.rows.length; i++) {
      const med = medicationsResult.rows.item(i);
      if (med.inventory_count > 0 && med.dosage_amount > 0) {
        const max = Math.floor(med.inventory_count / med.dosage_amount);
        maxDoses.set(med.id, max);
      } else {
        maxDoses.set(med.id, Infinity);
      }
    }

    // Calculate total scheduled considering creation dates and inventory limits
    const dates = this.getDateRange(startDate, endDate);
    let totalScheduled = 0;
    const doseCounters = new Map<number, number>();

    for (const date of dates) {
      for (let i = 0; i < medicationsResult.rows.length; i++) {
        const med = medicationsResult.rows.item(i);
        const medCreatedDate = med.created_at.split('T')[0];

        // Skip dates before medication was created
        if (date < medCreatedDate) {
          continue;
        }

        const schedulesCount = schedulesPerMed.get(med.id) || 0;
        const currentCount = doseCounters.get(med.id) || 0;
        const maxCount = maxDoses.get(med.id) || Infinity;
        const availableDoses = Math.min(schedulesCount, maxCount - currentCount);

        if (availableDoses > 0) {
          totalScheduled += availableDoses;
          doseCounters.set(med.id, currentCount + availableDoses);
        }
      }
    }

    // Get total taken from logs
    const [logsResult] = await db.executeSql(
      `SELECT COUNT(*) as total_taken
       FROM medication_intake_log
       WHERE scheduled_date >= ? AND scheduled_date <= ? AND status = 'taken'`,
      [startDate, endDate],
    );

    const totalTaken = logsResult.rows.item(0).total_taken || 0;
    const rate = totalScheduled > 0 ? (totalTaken / totalScheduled) * 100 : 0;

    return {
      totalScheduled,
      totalTaken,
      rate: Math.round(rate),
    };
  }

  // Helper: Generate date range
  private getDateRange(startDate: string, endDate: string): string[] {
    const dates: string[] = [];
    const current = new Date(startDate);
    const end = new Date(endDate);

    while (current <= end) {
      dates.push(current.toISOString().split('T')[0]);
      current.setDate(current.getDate() + 1);
    }

    return dates;
  }

  // Helper: Get day of week in Korean
  private getDayOfWeek(date: string): string {
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    const d = new Date(date);
    return days[d.getDay()];
  }

  // Helper: Map database row to IntakeLog
  private mapRowToIntakeLog(row: any): MedicationIntakeLog {
    return {
      id: row.id,
      medicationId: row.medication_id,
      scheduleId: row.schedule_id,
      scheduledDate: row.scheduled_date,
      scheduledTime: row.scheduled_time,
      actualTime: row.actual_time,
      status: row.status as IntakeStatus,
      photoPath: row.photo_path,
      skipReason: row.skip_reason,
      telegramMessageId: row.telegram_message_id,
      telegramSent: row.telegram_sent === 1,
      telegramRetryCount: row.telegram_retry_count || 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

export default new IntakeLogService();
