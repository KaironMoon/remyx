import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';
import {TelegramConfig, TelegramQueueItem} from '../types/medication.types';
import DatabaseService from '../database/DatabaseService';

const TELEGRAM_CONFIG_KEY = '@telegram_config';
const TELEGRAM_API_BASE = 'https://api.telegram.org/bot';

class TelegramService {
  // Configuration management
  async saveConfig(config: TelegramConfig): Promise<void> {
    await AsyncStorage.setItem(TELEGRAM_CONFIG_KEY, JSON.stringify(config));
  }

  async getConfig(): Promise<TelegramConfig | null> {
    const configStr = await AsyncStorage.getItem(TELEGRAM_CONFIG_KEY);
    return configStr ? JSON.parse(configStr) : null;
  }

  async testConnection(): Promise<{success: boolean; message: string}> {
    const config = await this.getConfig();
    if (!config?.botToken) {
      return {success: false, message: '봇 토큰이 설정되지 않았습니다.'};
    }

    try {
      const response = await fetch(
        `${TELEGRAM_API_BASE}${config.botToken}/getMe`,
        {
          method: 'GET',
          headers: {'Content-Type': 'application/json'},
        }
      );

      if (response.ok) {
        const data = await response.json();
        return {
          success: true,
          message: `연결 성공: ${data.result.username}`
        };
      } else {
        return {success: false, message: '잘못된 봇 토큰입니다.'};
      }
    } catch (error) {
      return {
        success: false,
        message: '네트워크 오류가 발생했습니다.'
      };
    }
  }

  // Send photo with caption
  async sendPhoto(
    photoPath: string,
    caption: string
  ): Promise<{success: boolean; messageId?: string; error?: string}> {
    const config = await this.getConfig();
    if (!config) {
      return {success: false, error: 'Telegram 설정이 없습니다.'};
    }

    try {
      const formData = new FormData();
      formData.append('chat_id', config.chatId);
      formData.append('caption', caption);
      formData.append('photo', {
        uri: `file://${photoPath}`,
        type: 'image/jpeg',
        name: 'medication.jpg',
      } as any);

      const response = await fetch(
        `${TELEGRAM_API_BASE}${config.botToken}/sendPhoto`,
        {
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      const data = await response.json();

      if (data.ok) {
        return {success: true, messageId: String(data.result.message_id)};
      } else {
        return {success: false, error: data.description || '전송 실패'};
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '알 수 없는 오류'
      };
    }
  }

  // Send text message
  async sendMessage(
    text: string
  ): Promise<{success: boolean; messageId?: string; error?: string}> {
    const config = await this.getConfig();
    if (!config) {
      return {success: false, error: 'Telegram 설정이 없습니다.'};
    }

    try {
      const response = await fetch(
        `${TELEGRAM_API_BASE}${config.botToken}/sendMessage`,
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            chat_id: config.chatId,
            text: text,
            parse_mode: 'Markdown',
          }),
        }
      );

      const data = await response.json();

      if (data.ok) {
        return {success: true, messageId: String(data.result.message_id)};
      } else {
        return {success: false, error: data.description || '전송 실패'};
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '알 수 없는 오류'
      };
    }
  }

  // Queue management
  async addToQueue(item: Omit<TelegramQueueItem, 'id' | 'createdAt'>): Promise<void> {
    const db = await DatabaseService.getDatabase();
    const now = new Date().toISOString();

    await db.executeSql(
      `INSERT INTO telegram_queue
       (intake_log_id, message_type, photo_path, message_text, retry_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        item.intakeLogId,
        item.messageType,
        item.photoPath || null,
        item.messageText || null,
        item.retryCount,
        now,
      ]
    );
  }

  async getQueuedItems(limit: number = 10): Promise<TelegramQueueItem[]> {
    const db = await DatabaseService.getDatabase();
    const [result] = await db.executeSql(
      `SELECT * FROM telegram_queue
       WHERE retry_count < 5
       ORDER BY created_at ASC
       LIMIT ?`,
      [limit]
    );

    const items: TelegramQueueItem[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      const row = result.rows.item(i);
      items.push({
        id: row.id,
        intakeLogId: row.intake_log_id,
        messageType: row.message_type,
        photoPath: row.photo_path,
        messageText: row.message_text,
        retryCount: row.retry_count,
        lastAttemptAt: row.last_attempt_at,
        errorMessage: row.error_message,
        createdAt: row.created_at,
      });
    }

    return items;
  }

  async removeFromQueue(queueId: number): Promise<void> {
    const db = await DatabaseService.getDatabase();
    await db.executeSql('DELETE FROM telegram_queue WHERE id = ?', [queueId]);
  }

  async updateQueueItemRetry(
    queueId: number,
    errorMessage: string
  ): Promise<void> {
    const db = await DatabaseService.getDatabase();
    const now = new Date().toISOString();

    await db.executeSql(
      `UPDATE telegram_queue
       SET retry_count = retry_count + 1,
           last_attempt_at = ?,
           error_message = ?
       WHERE id = ?`,
      [now, errorMessage, queueId]
    );
  }

  async getQueueCount(): Promise<number> {
    const db = await DatabaseService.getDatabase();
    const [result] = await db.executeSql(
      'SELECT COUNT(*) as count FROM telegram_queue WHERE retry_count < 5'
    );
    return result.rows.item(0).count;
  }

  // Process queued items
  async processQueue(): Promise<{processed: number; failed: number}> {
    const items = await this.getQueuedItems();
    let processed = 0;
    let failed = 0;

    for (const item of items) {
      let result;

      if (item.messageType === 'photo' && item.photoPath) {
        result = await this.sendPhoto(item.photoPath, item.messageText || '');
      } else if (item.messageType === 'text' && item.messageText) {
        result = await this.sendMessage(item.messageText);
      } else {
        await this.removeFromQueue(item.id);
        continue;
      }

      if (result.success) {
        // Update intake log with message ID
        const db = await DatabaseService.getDatabase();
        await db.executeSql(
          `UPDATE medication_intake_log
           SET telegram_message_id = ?, telegram_sent = 1
           WHERE id = ?`,
          [result.messageId, item.intakeLogId]
        );

        await this.removeFromQueue(item.id);
        processed++;
      } else {
        await this.updateQueueItemRetry(item.id, result.error || 'Unknown error');
        failed++;
      }
    }

    return {processed, failed};
  }
}

export default new TelegramService();
