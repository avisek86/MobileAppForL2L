import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Import screens
import LoginScreen from '../screens/LoginScreen';
import TopTabNavigator from './TopTabNavigator';
import PaymentScreen from '../screens/PaymentScreen';
import PaymentRecordsDashboardScreen from '../screens/PaymentRecordsDashboardScreen';

const Stack = createStackNavigator();

const AppNavigator = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      setIsAuthenticated(!!token);
    } catch (error) {
      console.error('Error checking auth status:', error);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  };

  // Function to update auth status from child components
  const updateAuthStatus = (authenticated) => {
    setIsAuthenticated(authenticated);
  };

  if (isLoading) {
    // You can add a loading screen here later
    return null;
  }

          return (
            <NavigationContainer>
              <Stack.Navigator screenOptions={{ headerShown: false }}>
                {isAuthenticated ? (
                  <>
                    <Stack.Screen name="MainApp">
                      {(props) => <TopTabNavigator {...props} onLogout={() => setIsAuthenticated(false)} />}
                    </Stack.Screen>
                    <Stack.Screen 
                      name="Payment" 
                      component={PaymentScreen}
                      options={{ headerShown: true, title: 'Make Payment' }}
                    />
                    <Stack.Screen 
                      name="PaymentRecordsDashboard" 
                      component={PaymentRecordsDashboardScreen}
                      options={{ headerShown: true, title: 'Payment Records Dashboard' }}
                    />
                  </>
                ) : (
                  <Stack.Screen name="Login">
                    {(props) => <LoginScreen {...props} onLoginSuccess={() => setIsAuthenticated(true)} />}
                  </Stack.Screen>
                )}
              </Stack.Navigator>
            </NavigationContainer>
          );
};

export default AppNavigator;
