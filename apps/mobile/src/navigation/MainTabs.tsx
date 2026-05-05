import React from 'react';
import { Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '../lib/auth';
import { OpenRequestsFeedScreen } from '../screens/OpenRequestsFeedScreen';
import { MyRequestsScreen } from '../screens/MyRequestsScreen';
import { DonationHistoryScreen } from '../screens/DonationHistoryScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { RecipientHomeScreen } from '../screens/RecipientHomeScreen';

export type MainTabsParamList = {
  Feed: undefined;
  Home: undefined;
  Donations: undefined;
  Requests: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabsParamList>();

const tabIcon = (label: string) => ({ focused }: { focused: boolean }) => (
  <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{label}</Text>
);

export function MainTabs() {
  const { role } = useAuth();
  const isDonor = !!role?.is_donor;
  const isRecipient = !!role?.is_recipient;

  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: '#c0392b',
        tabBarInactiveTintColor: '#888',
        headerStyle: { backgroundColor: '#fff' },
        headerTitleStyle: { color: '#c0392b', fontWeight: '700' },
      }}
    >
      {isDonor && (
        <Tab.Screen
          name="Feed"
          component={OpenRequestsFeedScreen}
          options={{ title: 'Requests', tabBarLabel: 'Feed', tabBarIcon: tabIcon('🩸') }}
        />
      )}
      {!isDonor && isRecipient && (
        <Tab.Screen
          name="Home"
          component={RecipientHomeScreen}
          options={{ title: 'Home', tabBarIcon: tabIcon('🏠') }}
        />
      )}
      {isDonor && (
        <Tab.Screen
          name="Donations"
          component={DonationHistoryScreen}
          options={{ title: 'My Donations', tabBarLabel: 'Donations', tabBarIcon: tabIcon('📋') }}
        />
      )}
      {isRecipient && (
        <Tab.Screen
          name="Requests"
          component={MyRequestsScreen}
          options={{ title: 'My Requests', tabBarLabel: 'Requests', tabBarIcon: tabIcon('📝') }}
        />
      )}
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: 'Profile', tabBarIcon: tabIcon('👤') }}
      />
    </Tab.Navigator>
  );
}
