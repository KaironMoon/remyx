import notifee, {
  TriggerType,
  RepeatFrequency,
  TimestampTrigger,
  AndroidImportance,
} from '@notifee/react-native';
import {Platform} from 'react-native';

export interface ScheduleNotificationParams {
  id: string;
  title: string;
  body: string;
  time: string; // HH:mm format
}

class NotificationServiceClass {
  private channelId = 'medication-reminders';
  private initialized = false;

  /**
   * Initialize notification service and create Android channel
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      // Create notification channel for Android
      if (Platform.OS === 'android') {
        await notifee.createChannel({
          id: this.channelId,
          name: '약 복용 알림',
          importance: AndroidImportance.HIGH,
          sound: 'default',
          vibration: true,
        });
      }

      this.initialized = true;
      console.log('[NotificationService] Initialized successfully');
    } catch (error) {
      console.error('[NotificationService] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Request notification permissions from user
   * @returns true if permission granted, false otherwise
   */
  async requestPermissions(): Promise<boolean> {
    try {
      const settings = await notifee.requestPermission();

      if (Platform.OS === 'ios') {
        return settings.authorizationStatus >= 1; // 1 = authorized, 2 = provisional
      } else {
        return settings.authorizationStatus === 1; // 1 = authorized
      }
    } catch (error) {
      console.error('[NotificationService] Permission request failed:', error);
      return false;
    }
  }

  /**
   * Check if notification permissions are granted
   */
  async checkPermissions(): Promise<boolean> {
    try {
      const settings = await notifee.getNotificationSettings();

      if (Platform.OS === 'ios') {
        return settings.authorizationStatus >= 1;
      } else {
        return settings.authorizationStatus === 1;
      }
    } catch (error) {
      console.error('[NotificationService] Permission check failed:', error);
      return false;
    }
  }

  /**
   * Schedule a daily repeating notification
   * @param params Notification parameters
   * @returns Notification ID for future reference
   */
  async scheduleNotification(params: ScheduleNotificationParams): Promise<string> {
    try {
      await this.initialize();

      const hasPermission = await this.checkPermissions();
      if (!hasPermission) {
        const granted = await this.requestPermissions();
        if (!granted) {
          throw new Error('Notification permission denied');
        }
      }

      // Parse time string (HH:mm)
      const [hours, minutes] = params.time.split(':').map(Number);

      // Create trigger for daily repeat at specified time
      const now = new Date();
      const triggerDate = new Date();
      triggerDate.setHours(hours, minutes, 0, 0);

      // If time has passed today, schedule for tomorrow
      if (triggerDate < now) {
        triggerDate.setDate(triggerDate.getDate() + 1);
      }

      const trigger: TimestampTrigger = {
        type: TriggerType.TIMESTAMP,
        timestamp: triggerDate.getTime(),
        repeatFrequency: RepeatFrequency.DAILY,
      };

      // Schedule notification
      const notificationId = await notifee.createTriggerNotification(
        {
          id: params.id,
          title: params.title,
          body: params.body,
          android: {
            channelId: this.channelId,
            importance: AndroidImportance.HIGH,
            pressAction: {
              id: 'default',
            },
          },
          ios: {
            sound: 'default',
            criticalVolume: 0.9,
          },
        },
        trigger
      );

      console.log(
        `[NotificationService] Scheduled notification ${notificationId} for ${params.time}`
      );
      return notificationId;
    } catch (error) {
      console.error('[NotificationService] Failed to schedule notification:', error);
      throw error;
    }
  }

  /**
   * Cancel a scheduled notification
   * @param notificationId ID returned from scheduleNotification
   */
  async cancelNotification(notificationId: string): Promise<void> {
    try {
      await notifee.cancelNotification(notificationId);
      console.log(`[NotificationService] Cancelled notification ${notificationId}`);
    } catch (error) {
      console.error('[NotificationService] Failed to cancel notification:', error);
      throw error;
    }
  }

  /**
   * Cancel multiple notifications
   * @param notificationIds Array of notification IDs
   */
  async cancelNotifications(notificationIds: string[]): Promise<void> {
    try {
      await Promise.all(
        notificationIds.map(id => this.cancelNotification(id))
      );
    } catch (error) {
      console.error('[NotificationService] Failed to cancel notifications:', error);
      throw error;
    }
  }

  /**
   * Cancel all notifications
   */
  async cancelAllNotifications(): Promise<void> {
    try {
      await notifee.cancelAllNotifications();
      console.log('[NotificationService] Cancelled all notifications');
    } catch (error) {
      console.error('[NotificationService] Failed to cancel all notifications:', error);
      throw error;
    }
  }

  /**
   * Get all scheduled notifications
   */
  async getScheduledNotifications(): Promise<any[]> {
    try {
      const notifications = await notifee.getTriggerNotifications();
      return notifications;
    } catch (error) {
      console.error('[NotificationService] Failed to get scheduled notifications:', error);
      return [];
    }
  }
}

export const NotificationService = new NotificationServiceClass();
