import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../lib/auth';
import { useAuth as useClerkAuth } from '@clerk/clerk-expo';

import { SignInScreen } from '../screens/SignInScreen';
import { BootstrapScreen } from '../screens/BootstrapScreen';
import { RoleSelectionScreen } from '../screens/RoleSelectionScreen';
import { DonorRegistrationScreen } from '../screens/DonorRegistrationScreen';
import { RequestDetailScreen } from '../screens/RequestDetailScreen';
import { PostMatchDonorScreen } from '../screens/PostMatchDonorScreen';
import { DonationCompleteScreen } from '../screens/DonationCompleteScreen';
import { PostRequestScreen } from '../screens/PostRequestScreen';
import { MainTabs } from './MainTabs';

export type RootStackParamList = {
  SignIn: undefined;
  Bootstrap: undefined;
  RoleSelection: undefined;
  DonorRegistration: undefined;
  Main: undefined;
  RequestDetail: { requestId: number };
  PostMatchDonor: { requestId: number; donorName: string; donorPhone: string; hospitalName: string };
  DonationComplete: { requestId: number };
  PostRequest: undefined;
  // Legacy names — referenced by existing screens that we haven't fully migrated yet.
  // Navigating to them will route to the equivalent tab via deep links / dispatch in a follow-up.
  OpenRequestsFeed: undefined;
  MyRequests: undefined;
  DonationHistory: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  const { isLoaded, bootstrapState } = useAuth();
  const { isSignedIn } = useClerkAuth();
  if (!isLoaded) return null;

  let group: 'auth' | 'bootstrap' | 'needs-role' | 'needs-donor' | 'ready';
  if (!isSignedIn) group = 'auth';
  else if (bootstrapState === 'idle' || bootstrapState === 'loading') group = 'bootstrap';
  else if (bootstrapState === 'needs-role') group = 'needs-role';
  else if (bootstrapState === 'needs-donor-registration') group = 'needs-donor';
  else group = 'ready';

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {group === 'auth' && (
          <Stack.Screen name="SignIn" component={SignInScreen} options={{ headerShown: false }} />
        )}

        {group === 'bootstrap' && (
          <Stack.Screen name="Bootstrap" component={BootstrapScreen} options={{ headerShown: false }} />
        )}

        {group === 'needs-role' && (
          <Stack.Screen
            name="RoleSelection"
            component={RoleSelectionScreen}
            options={{ title: 'Get Started', headerLeft: () => null }}
          />
        )}

        {group === 'needs-donor' && (
          <Stack.Screen
            name="DonorRegistration"
            component={DonorRegistrationScreen}
            options={{ title: 'Register as Donor', headerLeft: () => null }}
          />
        )}

        {group === 'ready' && (
          <>
            <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
            <Stack.Screen name="RequestDetail" component={RequestDetailScreen} options={{ title: 'Request Details' }} />
            <Stack.Screen name="PostMatchDonor" component={PostMatchDonorScreen} options={{ title: 'Match Found!' }} />
            <Stack.Screen name="DonationComplete" component={DonationCompleteScreen} options={{ title: 'Mark Donation Done' }} />
            <Stack.Screen
              name="PostRequest"
              component={PostRequestScreen}
              options={{ title: 'Request Blood', presentation: 'modal' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
