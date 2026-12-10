import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL_ID = 'spygram-scan';
let notificationId: string | null = null;

export async function ensureNotificationSetup(): Promise<boolean> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    let granted = status === 'granted';
    if (!granted) {
      const req = await Notifications.requestPermissionsAsync();
      granted = req.status === 'granted';
    }
    if (!granted) return false;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Escaneo de Spygram',
        importance: Notifications.AndroidImportance.LOW,
        sound: undefined,
        vibrationPattern: [0],
        showBadge: false,
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function showScanProgress(title: string, body: string): Promise<void> {
  try {
    notificationId = await Notifications.scheduleNotificationAsync({
      identifier: notificationId || undefined,
      content: {
        title,
        body,
        sticky: true,
        autoDismiss: false,
      },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } as any : null,
    });
  } catch {
    /* ignore */
  }
}

export async function clearScanProgress(): Promise<void> {
  try {
    if (notificationId) await Notifications.dismissNotificationAsync(notificationId);
    notificationId = null;
  } catch {
    /* ignore */
  }
}
