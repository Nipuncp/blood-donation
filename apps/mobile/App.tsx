import React, { useEffect, useRef } from 'react';
import { LogBox } from 'react-native';
import * as Notifications from 'expo-notifications';

LogBox.ignoreLogs(['expo-notifications: Android Push notifications']);
import { AppNavigator } from './src/navigation';
import { registerForPushNotifications } from './src/lib/notifications';
import { AuthProvider, useAuth } from './src/lib/auth';

function PushTokenRegistrar() {
  const { userId } = useAuth();
  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    if (!userId) return;

    registerForPushNotifications().then(async (token) => {
      if (!token) return;
      try {
        const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';
        await fetch(`${apiUrl}/donors/me/push-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-User-Id': userId },
          body: JSON.stringify({ token }),
        });
      } catch (_) {}
    });

    notificationListener.current = Notifications.addNotificationReceivedListener(() => {});
    responseListener.current = Notifications.addNotificationResponseReceivedListener(() => {});

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, [userId]);

  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <PushTokenRegistrar />
      <AppNavigator />
    </AuthProvider>
  );
}
