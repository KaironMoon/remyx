import DatabaseService from '../database/DatabaseService';
import {NotificationService} from './NotificationService';
import {
  Medication,
  MedicationSchedule,
  MedicationWithSchedules,
  CreateMedicationDTO,
  UpdateMedicationDTO,
} from '../types/medication.types';

class MedicationService {
  async getAllMedications(): Promise<MedicationWithSchedules[]> {
    const db = await DatabaseService.getDatabase();

    const [medicationsResult] = await db.executeSql(
      'SELECT * FROM medications WHERE is_active = 1 ORDER BY created_at DESC',
    );

    const medications: MedicationWithSchedules[] = [];

    for (let i = 0; i < medicationsResult.rows.length; i++) {
      const row = medicationsResult.rows.item(i);
      const medication = this.mapRowToMedication(row);

      const schedules = await this.getSchedulesForMedication(medication.id);

      medications.push({
        ...medication,
        schedules,
      });
    }

    return medications;
  }

  async getMedicationById(id: number): Promise<MedicationWithSchedules | null> {
    const db = await DatabaseService.getDatabase();

    console.log('[MedicationService] Getting medication by ID:', id);
    const [result] = await db.executeSql(
      'SELECT * FROM medications WHERE id = ?',
      [id],
    );

    console.log('[MedicationService] Query result rows:', result.rows.length);
    if (result.rows.length === 0) {
      console.log('[MedicationService] No medication found with ID:', id);
      return null;
    }

    const medication = this.mapRowToMedication(result.rows.item(0));
    console.log('[MedicationService] Mapped medication:', medication);

    const schedules = await this.getSchedulesForMedication(medication.id);
    console.log('[MedicationService] Found schedules:', schedules.length);

    return {
      ...medication,
      schedules,
    };
  }

  async createMedication(
    data: CreateMedicationDTO,
  ): Promise<MedicationWithSchedules> {
    const db = await DatabaseService.getDatabase();
    const now = new Date().toISOString();

    let medicationId: number = 0;

    try {
      // Insert medication first
      const [medResult] = await db.executeSql(
        `INSERT INTO medications (name, dosage_amount, dosage_unit, schedule_type, inventory_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [data.name, data.dosageAmount, data.dosageUnit, data.scheduleType, data.inventoryCount, now, now],
      );

      medicationId = medResult.insertId || 0;
      console.log('[MedicationService] Medication inserted with ID:', medicationId);

      if (!medicationId || medicationId === 0) {
        throw new Error(`Invalid medication ID: ${medicationId}`);
      }

      // Insert schedules separately
      console.log('[MedicationService] Inserting schedules for times:', data.times);
      for (let i = 0; i < data.times.length; i++) {
        const time = data.times[i];
        console.log('[MedicationService] Inserting schedule', i + 1, ':', {medicationId, time});

        try {
          const [schedResult] = await db.executeSql(
            `INSERT INTO medication_schedules (medication_id, time, is_enabled)
             VALUES (?, ?, 1)`,
            [medicationId, time],
          );
          console.log('[MedicationService] Schedule', i + 1, 'inserted with ID:', schedResult.insertId);

          if (!schedResult.insertId) {
            throw new Error(`Schedule ${i + 1} insert returned no ID`);
          }
        } catch (schedError) {
          const schedErrMsg = schedError instanceof Error ? schedError.message : String(schedError);
          console.error('[MedicationService] Schedule insert error:', schedErrMsg);
          throw new Error(`Failed to insert schedule ${i + 1} (${time}): ${schedErrMsg}`);
        }
      }
      console.log('[MedicationService] All', data.times.length, 'schedules inserted successfully');
    } catch (error) {
      console.error('[MedicationService] Insert failed:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to save: ${errorMessage}`);
    }

    console.log('[MedicationService] Retrieving created medication:', medicationId);

    // Debug: Check what's actually in the database
    const [debugResult] = await db.executeSql('SELECT * FROM medications ORDER BY id DESC LIMIT 1');
    console.log('[MedicationService] Last medication in DB:', debugResult.rows.length > 0 ? debugResult.rows.item(0) : 'none');

    const [schedDebugResult] = await db.executeSql('SELECT * FROM medication_schedules WHERE medication_id = ?', [medicationId]);
    console.log('[MedicationService] Schedules in DB for medicationId', medicationId, ':', schedDebugResult.rows.length);
    for (let i = 0; i < schedDebugResult.rows.length; i++) {
      console.log('[MedicationService] Schedule:', schedDebugResult.rows.item(i));
    }

    const medication = await this.getMedicationById(medicationId);
    if (!medication) {
      console.error('[MedicationService] Could not retrieve medication:', medicationId);
      console.error('[MedicationService] But DB shows last medication exists');
      throw new Error(`Failed to retrieve medication with ID ${medicationId}. Last medication in DB has ID ${debugResult.rows.length > 0 ? debugResult.rows.item(0).id : 'none'}`);
    }
    console.log('[MedicationService] Retrieved medication:', medication);

    // Schedule notifications for each time
    console.log('[MedicationService] Skipping notifications temporarily for debugging');
    // try {
    //   for (const schedule of medication.schedules) {
    //     const notificationId = await NotificationService.scheduleNotification({
    //       id: `med-${medication.id}-sch-${schedule.id}`,
    //       title: '약 복용 시간',
    //       body: `${medication.name} ${medication.dosageAmount}${medication.dosageUnit}을(를) 복용하세요`,
    //       time: schedule.time,
    //     });

    //     await this.updateScheduleNotificationId(schedule.id, notificationId);
    //   }
    // } catch (error) {
    //   console.error('[MedicationService] Failed to schedule notifications:', error);
    //   // Continue even if notification scheduling fails
    // }

    // Return updated medication with notification IDs
    const updatedMedication = await this.getMedicationById(medicationId);
    if (!updatedMedication) {
      throw new Error('Failed to retrieve created medication');
    }

    return updatedMedication;
  }

  async updateMedication(
    data: UpdateMedicationDTO,
  ): Promise<MedicationWithSchedules> {
    const db = await DatabaseService.getDatabase();
    const now = new Date().toISOString();

    // Get existing medication to cancel old notifications
    const existingMedication = await this.getMedicationById(data.id);
    if (!existingMedication) {
      throw new Error('Medication not found');
    }

    // Cancel existing notifications if times are being updated
    if (data.times !== undefined) {
      try {
        const notificationIds = existingMedication.schedules
          .map(s => s.notificationId)
          .filter((id): id is string => id !== null);

        if (notificationIds.length > 0) {
          await NotificationService.cancelNotifications(notificationIds);
        }
      } catch (error) {
        console.error('[MedicationService] Failed to cancel notifications:', error);
      }
    }

    // Update medication fields
    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (data.name !== undefined) {
      updateFields.push('name = ?');
      updateValues.push(data.name);
    }
    if (data.dosageAmount !== undefined) {
      updateFields.push('dosage_amount = ?');
      updateValues.push(data.dosageAmount);
    }
    if (data.dosageUnit !== undefined) {
      updateFields.push('dosage_unit = ?');
      updateValues.push(data.dosageUnit);
    }
    if (data.inventoryCount !== undefined) {
      updateFields.push('inventory_count = ?');
      updateValues.push(data.inventoryCount);
    }

    updateFields.push('updated_at = ?');
    updateValues.push(now);
    updateValues.push(data.id);

    if (updateFields.length > 0) {
      await db.executeSql(
        `UPDATE medications SET ${updateFields.join(', ')} WHERE id = ?`,
        updateValues,
      );
      console.log('[MedicationService] Updated medication:', data.id);
    }

    // Update schedules if provided
    if (data.times !== undefined) {
      console.log('[MedicationService] Deleting old schedules for medication:', data.id);
      await db.executeSql(
        'DELETE FROM medication_schedules WHERE medication_id = ?',
        [data.id],
      );

      console.log('[MedicationService] Inserting new schedules:', data.times);
      for (let i = 0; i < data.times.length; i++) {
        const time = data.times[i];
        console.log('[MedicationService] Inserting schedule', i + 1, ':', {medicationId: data.id, time});

        const [schedResult] = await db.executeSql(
          `INSERT INTO medication_schedules (medication_id, time, is_enabled)
           VALUES (?, ?, 1)`,
          [data.id, time],
        );
        console.log('[MedicationService] Schedule', i + 1, 'inserted with ID:', schedResult.insertId);
      }
      console.log('[MedicationService] All schedules updated');
    }

    const medication = await this.getMedicationById(data.id);
    if (!medication) {
      throw new Error('Failed to update medication');
    }

    // Schedule new notifications if times were updated
    if (data.times !== undefined) {
      try {
        for (const schedule of medication.schedules) {
          const notificationId = await NotificationService.scheduleNotification({
            id: `med-${medication.id}-sch-${schedule.id}`,
            title: '약 복용 시간',
            body: `${medication.name} ${medication.dosageAmount}${medication.dosageUnit}을(를) 복용하세요`,
            time: schedule.time,
          });

          await this.updateScheduleNotificationId(schedule.id, notificationId);
        }
      } catch (error) {
        console.error('[MedicationService] Failed to schedule notifications:', error);
      }
    } else if (data.name !== undefined || data.dosageAmount !== undefined || data.dosageUnit !== undefined) {
      // If only medication info changed (not times), update existing notifications
      try {
        for (const schedule of medication.schedules) {
          if (schedule.notificationId) {
            await NotificationService.cancelNotification(schedule.notificationId);
          }

          const notificationId = await NotificationService.scheduleNotification({
            id: `med-${medication.id}-sch-${schedule.id}`,
            title: '약 복용 시간',
            body: `${medication.name} ${medication.dosageAmount}${medication.dosageUnit}을(를) 복용하세요`,
            time: schedule.time,
          });

          await this.updateScheduleNotificationId(schedule.id, notificationId);
        }
      } catch (error) {
        console.error('[MedicationService] Failed to update notifications:', error);
      }
    }

    // Return updated medication with notification IDs
    const updatedMedication = await this.getMedicationById(data.id);
    if (!updatedMedication) {
      throw new Error('Failed to retrieve updated medication');
    }

    return updatedMedication;
  }

  async deleteMedication(id: number): Promise<void> {
    // Get medication to cancel notifications
    const medication = await this.getMedicationById(id);
    if (medication) {
      try {
        const notificationIds = medication.schedules
          .map(s => s.notificationId)
          .filter((id): id is string => id !== null);

        if (notificationIds.length > 0) {
          await NotificationService.cancelNotifications(notificationIds);
        }
      } catch (error) {
        console.error('[MedicationService] Failed to cancel notifications:', error);
      }
    }

    const db = await DatabaseService.getDatabase();
    await db.executeSql('DELETE FROM medications WHERE id = ?', [id]);
  }

  async toggleMedicationActive(id: number): Promise<void> {
    const db = await DatabaseService.getDatabase();
    const now = new Date().toISOString();

    await db.executeSql(
      `UPDATE medications
       SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END,
           updated_at = ?
       WHERE id = ?`,
      [now, id],
    );
  }

  async updateScheduleNotificationId(
    scheduleId: number,
    notificationId: string,
  ): Promise<void> {
    const db = await DatabaseService.getDatabase();
    await db.executeSql(
      'UPDATE medication_schedules SET notification_id = ? WHERE id = ?',
      [notificationId, scheduleId],
    );
  }

  async testScheduleInsert(medicationId: number): Promise<string> {
    try {
      const db = await DatabaseService.getDatabase();

      // Test if table exists
      const [tableCheck] = await db.executeSql(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='medication_schedules'",
      );

      if (tableCheck.rows.length === 0) {
        return 'ERROR: medication_schedules table does NOT exist!';
      }

      // Try to insert
      const [result] = await db.executeSql(
        'INSERT INTO medication_schedules (medication_id, time, is_enabled) VALUES (?, ?, 1)',
        [medicationId, '09:00'],
      );

      return `SUCCESS: Inserted schedule with ID ${result.insertId}`;
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      return `ERROR: ${errMsg}`;
    }
  }

  async getSchedulesForMedication(
    medicationId: number,
  ): Promise<MedicationSchedule[]> {
    const db = await DatabaseService.getDatabase();

    const [result] = await db.executeSql(
      'SELECT * FROM medication_schedules WHERE medication_id = ? ORDER BY time',
      [medicationId],
    );

    const schedules: MedicationSchedule[] = [];

    for (let i = 0; i < result.rows.length; i++) {
      schedules.push(this.mapRowToSchedule(result.rows.item(i)));
    }

    return schedules;
  }

  private mapRowToMedication(row: any): Medication {
    return {
      id: row.id,
      name: row.name,
      dosageAmount: row.dosage_amount,
      dosageUnit: row.dosage_unit,
      scheduleType: row.schedule_type,
      inventoryCount: row.inventory_count || 0,
      isActive: row.is_active === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapRowToSchedule(row: any): MedicationSchedule {
    return {
      id: row.id,
      medicationId: row.medication_id,
      time: row.time,
      notificationId: row.notification_id,
      isEnabled: row.is_enabled === 1,
    };
  }
}

export default new MedicationService();
