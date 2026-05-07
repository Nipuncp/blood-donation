import React, { useEffect, useRef } from 'react';
import { LogBox } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { ClerkProvider, type TokenCache } from '@clerk/clerk-expo';

LogBox.ignoreLogs(['expo-notifications: Android Push notifications']);
import { AppNavigator } from './src/navigation';
import { registerForPushNotifications } from './src/lib/notifications';
import { AuthProvider, useAuth } from './src/lib/auth';
import { apiFetch } from './src/lib/api';
import { useAuth as useClerkAuth } from '@clerk/clerk-expo';

const tokenCache: TokenCache = {
  async getToken(key) {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async saveToken(key, value) {
    try {
      await SecureStore.setItemAsync(key, value);
    } catch {
      // ignore
    }
  },
};

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
if (!publishableKey) {
  throw new Error('Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in env');
}

function PushTokenRegistrar() {
  const { userId } = useAuth();
  const { getToken } = useClerkAuth();
  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    if (!userId) return;

    registerForPushNotifications().then(async (token) => {
      if (!token) return;
      try {
        await apiFetch(() => getToken(), '/donors/me/push-token', {
          method: 'POST',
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
  }, [userId, getToken]);

  return null;
}

export default function App() {
  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <AuthProvider>
        <PushTokenRegistrar />
        <AppNavigator />
      </AuthProvider>
    </ClerkProvider>
  );
}
