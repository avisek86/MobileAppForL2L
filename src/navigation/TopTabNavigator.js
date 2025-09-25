import React, { useState, useEffect } from 'react';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { Text, View, StyleSheet, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';

// Import screens
import DashboardScreen from '../screens/DashboardScreen';
import DueInstallmentsScreen from '../screens/DueInstallmentsScreen';
import PaymentHistoryScreen from '../screens/PaymentHistoryScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Tab = createMaterialTopTabNavigator();

const TopTabNavigator = ({ onLogout }) => {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('Dashboard');

  useEffect(() => {
    loadUserData();
  }, []);


  const loadUserData = async () => {
    try {
      const userData = await AsyncStorage.getItem('user');
      if (userData && userData !== 'undefined' && userData !== 'null') {
        setUser(JSON.parse(userData));
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const getHeaderTitle = () => {
    switch (activeTab) {
      case 'Dashboard':
        return 'Customer Dashboard';
      case 'DuePayments':
        return 'Due Payments';
      case 'PaymentHistory':
        return 'Payment History';
      case 'Profile':
        return 'Profile';
      default:
        return 'Customer Dashboard';
    }
  };


  return (
    <View style={{ flex: 1 }}>
      {/* Dynamic Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>{getHeaderTitle()}</Text>
          <View style={styles.headerRight}>
            {activeTab === 'Profile' && (
              <TouchableOpacity 
                style={styles.logoutButton}
                onPress={onLogout}
              >
                <Text style={styles.logoutButtonText}>Logout</Text>
              </TouchableOpacity>
            )}
            {/* <View style={styles.profileButton}>
              <View style={styles.profileAvatar}>
                <Text style={styles.profileAvatarText}>
                  {(user?.name || 'C').charAt(0).toUpperCase()}
                </Text>
              </View>
            </View> */}
          </View>
        </View>
      </View>
      
      <Tab.Navigator
      initialRouteName="Dashboard"
      screenListeners={{
        focus: (e) => {
          // Primary listener for tab changes
          const routeName = e.target.split('-')[0];
          setActiveTab(routeName);
        },
      }}
      screenOptions={{
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderBottomWidth: 1,
          borderBottomColor: '#E5E7EB',
          elevation: 2,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.1,
          shadowRadius: 2,
          height: 55,
        },
        tabBarActiveTintColor: '#3B82F6',
        tabBarInactiveTintColor: '#6B7280',
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          textTransform: 'none',
          marginTop: 0,
          marginBottom: 0,
        },
        tabBarIndicatorStyle: {
          backgroundColor: '#3B82F6',
          height: 2,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
          paddingHorizontal: 4,
          minWidth: 60,
        },
        swipeEnabled: true,
        tabBarScrollEnabled: false,
        tabBarContentContainerStyle: {
          paddingHorizontal: 4,
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Text style={{ fontSize: 16, color, opacity: focused ? 1 : 0.6 }}>🏠</Text>
          ),
        }}
      >
        {(props) => <DashboardScreen {...props} navigation={props.navigation} />}
      </Tab.Screen>

      <Tab.Screen
        name="DuePayments"
        options={{
          tabBarLabel: 'Due',
          tabBarIcon: ({ color, focused }) => (
            <Text style={{ fontSize: 16, color, opacity: focused ? 1 : 0.6 }}>💰</Text>
          ),
        }}
        component={DueInstallmentsScreen}
      />

      <Tab.Screen
        name="PaymentHistory"
        options={{
          tabBarLabel: 'History',
          tabBarIcon: ({ color, focused }) => (
            <Text style={{ fontSize: 16, color, opacity: focused ? 1 : 0.6 }}>📋</Text>
          ),
        }}
        component={PaymentHistoryScreen}
      />

      <Tab.Screen
        name="Profile"
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Text style={{ fontSize: 16, color, opacity: focused ? 1 : 0.6 }}>👤</Text>
          ),
        }}
      >
        {(props) => <ProfileScreen {...props} onLogout={onLogout} />}
      </Tab.Screen>
      </Tab.Navigator>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#1F2937',
    paddingTop: 15,
    paddingBottom: 12,
    paddingHorizontal: 20,
    position: 'relative',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoutButton: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
  },
  logoutButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  profileButton: {
    alignItems: 'center',
  },
  profileAvatar: {
    width: 40,
    height: 40,
    backgroundColor: '#8B5CF6',
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileAvatarText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
});

export default TopTabNavigator;
