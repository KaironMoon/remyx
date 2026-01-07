/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import * as React from 'react';
import {useEffect} from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import notifee, {EventType} from '@notifee/react-native';
import HomeScreen from './screens/HomeScreen';
import MedicationScreen from './screens/MedicationScreen';
import ScheduleScreen from './screens/ScheduleScreen';
import SettingsScreen from './screens/SettingsScreen';
import Icon from 'react-native-vector-icons/Ionicons';
import {MedicationProvider} from './context/MedicationContext';

const Tab = createBottomTabNavigator();

type IconName = 'home' | 'home-outline' | 'medkit' | 'medkit-outline' | 'calendar' | 'calendar-outline' | 'settings' | 'settings-outline';

function App() {
  useEffect(() => {
    // Handle foreground notification events
    const unsubscribeForeground = notifee.onForegroundEvent(({type, detail}) => {
      switch (type) {
        case EventType.DISMISSED:
          console.log('[Notifee] Notification dismissed:', detail.notification?.id);
          break;
        case EventType.PRESS:
          console.log('[Notifee] Notification pressed:', detail.notification?.id);
          // Could navigate to medication screen or show medication details
          break;
      }
    });

    // Handle background notification events
    notifee.onBackgroundEvent(async ({type, detail}) => {
      switch (type) {
        case EventType.PRESS:
          console.log('[Notifee] Background notification pressed:', detail.notification?.id);
          // Could open app to medication screen
          break;
      }
    });

    return () => {
      unsubscribeForeground();
    };
  }, []);

  return (
    <MedicationProvider>
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({route}) => ({
            tabBarIcon: ({focused, color, size}) => {
              let iconName: IconName;

              if (route.name === 'Home') {
                iconName = focused ? 'home' : 'home-outline';
              } else if (route.name === 'Medication') {
                iconName = focused ? 'medkit' : 'medkit-outline';
              } else if (route.name === 'Schedule') {
                iconName = focused ? 'calendar' : 'calendar-outline';
              } else if (route.name === 'Settings') {
                iconName = focused ? 'settings' : 'settings-outline';
              } else {
                iconName = 'home-outline'; // 기본값 설정
              }

              return <Icon name={iconName} size={size} color={color} />;
            },
            tabBarActiveTintColor: 'tomato',
            tabBarInactiveTintColor: 'gray',
          })}>
          <Tab.Screen name="Home" component={HomeScreen} />
          <Tab.Screen name="Medication" component={MedicationScreen} />
          <Tab.Screen name="Schedule" component={ScheduleScreen} />
          <Tab.Screen name="Settings" component={SettingsScreen} options={{title: '설정'}} />
        </Tab.Navigator>
      </NavigationContainer>
    </MedicationProvider>
  );
}

export default App;
