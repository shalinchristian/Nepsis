import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { ReminderTime } from '../storage/userStore';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

export async function syncPrayerReminders(
  morning: ReminderTime,
  evening: ReminderTime
): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS === 'web') {
    return { ok: false, reason: 'Local reminders are available on Android and iOS builds.' };
  }

  const wantsAny = morning.enabled || evening.enabled;
  if (wantsAny) {
    const granted = await requestNotificationPermission();
    if (!granted) {
      return { ok: false, reason: 'Notification permission was not granted.' };
    }
  }

  await Notifications.cancelAllScheduledNotificationsAsync();

  if (morning.enabled) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Morning Prayers',
        body: 'Begin the day in stillness and prayer.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: morning.hour,
        minute: morning.minute,
      },
    });
  }

  if (evening.enabled) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Evening Prayers',
        body: 'Give thanks for the day and commend the night to God.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: evening.hour,
        minute: evening.minute,
      },
    });
  }

  return { ok: true };
}

export function formatReminderTime(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const mm = String(minute).padStart(2, '0');
  return `${h12}:${mm} ${period}`;
}
