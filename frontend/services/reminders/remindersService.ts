import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import type { Task } from '@/types/models';
import { tasksRepo } from '@/services/database/repos';

// Configure notification handling
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export interface ScheduledReminder {
  taskId: string;
  notificationId: string;
  scheduledFor: Date;
}

export const remindersService = {
  /**
   * Request notification permissions
   * Returns true if permissions were granted
   */
  async requestPermissions(): Promise<boolean> {
    if (!Device.isDevice) {
      console.log('Notifications only work on physical devices');
      return false;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('Notification permissions not granted');
      return false;
    }

    // Required for iOS
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('task-reminders', {
        name: 'Task Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#6B8EC9',
      });
    }

    return true;
  },

  /**
   * Schedule a reminder for a task
   * Returns the notification ID if scheduled successfully
   */
  async scheduleForTask(task: Task): Promise<string | null> {
    if (!task.reminderEnabled) {
      return null;
    }

    // Determine the trigger time
    const startTime = task.scheduledStart || task.dueDate;
    if (!startTime) {
      return null;
    }

    const triggerDate = new Date(startTime);
    triggerDate.setMinutes(triggerDate.getMinutes() - (task.reminderOffsetMinutes || 5));

    // Don't schedule if the time has already passed
    if (triggerDate <= new Date()) {
      return null;
    }

    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Task Reminder',
          body: task.title,
          data: { taskId: task.id, type: 'task-reminder' },
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
        },
      });

      // Update the task with the notification ID
      await tasksRepo.update(task.id, {
        reminderNotificationId: notificationId,
      });

      console.log(`Scheduled reminder for task ${task.id} at ${triggerDate.toISOString()}`);
      return notificationId;
    } catch (error) {
      console.error('Failed to schedule notification:', error);
      return null;
    }
  },

  /**
   * Cancel a scheduled reminder for a task
   */
  async cancelForTask(task: Task): Promise<void> {
    if (task.reminderNotificationId) {
      try {
        await Notifications.cancelScheduledNotificationAsync(task.reminderNotificationId);

        // Clear the notification ID from the task
        await tasksRepo.update(task.id, {
          reminderNotificationId: null,
        });

        console.log(`Cancelled reminder for task ${task.id}`);
      } catch (error) {
        console.error('Failed to cancel notification:', error);
      }
    }
  },

  /**
   * Reschedule a reminder for a task
   * Cancels existing reminder and schedules a new one
   */
  async rescheduleForTask(task: Task): Promise<string | null> {
    // Cancel existing reminder if any
    await this.cancelForTask(task);

    // Schedule new reminder
    return this.scheduleForTask(task);
  },

  /**
   * Cancel all scheduled reminders
   */
  async cancelAll(): Promise<void> {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      console.log('Cancelled all scheduled reminders');
    } catch (error) {
      console.error('Failed to cancel all notifications:', error);
    }
  },

  /**
   * Get all scheduled notifications
   */
  async getScheduledNotifications(): Promise<Notifications.NotificationRequest[]> {
    try {
      return await Notifications.getAllScheduledNotificationsAsync();
    } catch (error) {
      console.error('Failed to get scheduled notifications:', error);
      return [];
    }
  },

  /**
   * Resync all task reminders
   * Call this on app start to ensure reminders are up to date
   */
  async resyncAllTasks(): Promise<void> {
    try {
      // Cancel all existing notifications
      await this.cancelAll();

      // Get all tasks that need reminders
      const allTasks = await tasksRepo.getAll();
      const tasksWithReminders = allTasks.filter(
        task =>
          task.reminderEnabled &&
          task.status !== 'done' &&
          (task.scheduledStart || task.dueDate)
      );

      // Schedule reminders for each task
      let scheduledCount = 0;
      for (const task of tasksWithReminders) {
        const notificationId = await this.scheduleForTask(task);
        if (notificationId) {
          scheduledCount++;
        }
      }

      console.log(`Resynced reminders: ${scheduledCount}/${tasksWithReminders.length} scheduled`);
    } catch (error) {
      console.error('Failed to resync reminders:', error);
    }
  },

  /**
   * Add a listener for notification responses (when user taps notification)
   */
  addNotificationResponseListener(
    callback: (response: Notifications.NotificationResponse) => void
  ): Notifications.Subscription {
    return Notifications.addNotificationResponseReceivedListener(callback);
  },

  /**
   * Add a listener for received notifications (when notification arrives)
   */
  addNotificationReceivedListener(
    callback: (notification: Notifications.Notification) => void
  ): Notifications.Subscription {
    return Notifications.addNotificationReceivedListener(callback);
  },

  /**
   * Remove a notification listener
   */
  removeListener(subscription: Notifications.Subscription): void {
    subscription.remove();
  },
};

export default remindersService;
