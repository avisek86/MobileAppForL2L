import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { customerAPI } from '../services/api';

const DashboardScreen = ({ navigation, route }) => {
  const [user, setUser] = useState(null);
  const [dashboardData, setDashboardData] = useState({
    duePayments: { totalDue: 0, pendingBills: 0, loading: true },
    paymentHistory: { totalPaid: 0, transactions: 0, loading: true },
  });
  const [customerOverview, setCustomerOverview] = useState({
    customer: null,
    project: null,
    loading: true,
  });
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadUserData();
    fetchDashboardData();
    fetchCustomerOverview();
  }, []);

  // Refresh data when screen comes into focus (e.g., when returning from payment screen)
  useFocusEffect(
    React.useCallback(() => {
      // Only refresh if user data is already loaded (to avoid unnecessary calls on initial load)
      if (user) {
        fetchDashboardData();
      }
    }, [user])
  );

  // Listen for refresh parameter from navigation
  useEffect(() => {
    if (route.params?.refresh) {
      console.log('Refresh parameter received, refreshing dashboard data...');
      fetchDashboardData();
      // Clear the refresh parameter
      navigation.setParams({ refresh: false });
    }
  }, [route.params?.refresh]);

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

  const fetchCustomerOverview = async () => {
    try {
      const userData = await AsyncStorage.getItem('user');
      if (!userData || userData === 'undefined' || userData === 'null') {
        setCustomerOverview(prev => ({ ...prev, loading: false }));
        return;
      }

      const user = JSON.parse(userData);
      const customerId = user.customer_id || user.id;

      if (!customerId) {
        setCustomerOverview(prev => ({ ...prev, loading: false }));
        return;
      }

      const response = await customerAPI.getOverview(customerId);
      if (response.data.success) {
        const data = response.data.data;
        
        // Extract project data from customer object
        const projectData = {
          project_name: data.customer?.project_name,
          company_name: data.customer?.project_company,
          address: data.customer?.project_address,
          landmark: data.customer?.project_landmark,
          created_date: data.customer?.project_created_at,
        };
        
        setCustomerOverview({
          customer: data.customer,
          project: projectData,
          loading: false,
        });
      }
    } catch (error) {
      console.error('Error fetching customer overview:', error);
      
      // Fallback to mock data
      const user = JSON.parse(await AsyncStorage.getItem('user'));
      const mockCustomerData = {
        name: user?.name || 'TestUser',
        email: user?.email || user?.mail || 'projecttaskmanager320@gmail.com',
        manual_application_id: user?.manual_application_id || 'TESTPROJECT15SEP-10001',
        project_name: 'TestProject15sep',
        project_company: 'TestCompany',
      };
      
      const mockProjectData = {
        project_name: 'TestProject15sep',
        company_name: 'TestCompany',
      };
      
      setCustomerOverview({
        customer: mockCustomerData,
        project: mockProjectData,
        loading: false,
      });
    }
  };

  const fetchDashboardData = async () => {
    try {
      const userData = await AsyncStorage.getItem('user');
      if (!userData || userData === 'undefined' || userData === 'null') {
        setDashboardData(prev => ({
          duePayments: { ...prev.duePayments, loading: false },
          paymentHistory: { ...prev.paymentHistory, loading: false },
        }));
        return;
      }

      const user = JSON.parse(userData);
      const customerId = user.customer_id || user.id;

      if (!customerId) {
        setDashboardData(prev => ({
          duePayments: { ...prev.duePayments, loading: false },
          paymentHistory: { ...prev.paymentHistory, loading: false },
        }));
        return;
      }

      // Fetch due payments data
      try {
        const dueResponse = await customerAPI.getDueInstallments(customerId);
        console.log('Due payments response:', dueResponse.data);
        if (dueResponse.data.success) {
          const dueData = dueResponse.data;
          const duePaymentsData = {
            totalDue: dueData.summary?.total_due_amount || 0,
            pendingBills: dueData.summary?.total_installments || 0,
            loading: false,
          };
          console.log('Setting due payments data:', duePaymentsData);
          setDashboardData(prev => ({
            ...prev,
            duePayments: duePaymentsData,
          }));
        } else {
          console.log('Due payments API failed:', dueResponse.data.message);
          setDashboardData(prev => ({
            ...prev,
            duePayments: { ...prev.duePayments, loading: false },
          }));
        }
      } catch (dueError) {
        console.error('Error fetching due payments:', dueError);
        setDashboardData(prev => ({
          ...prev,
          duePayments: { ...prev.duePayments, loading: false },
        }));
      }

      // Fetch payment history data
      try {
        const historyResponse = await customerAPI.getPaymentHistorySummary(customerId);
        if (historyResponse.data.success) {
          const historyData = historyResponse.data.data;
          setDashboardData(prev => ({
            ...prev,
            paymentHistory: {
              totalPaid: historyData?.total_amount || 0,
              transactions: historyData?.total_count || 0,
              loading: false,
            },
          }));
        } else {
          setDashboardData(prev => ({
            ...prev,
            paymentHistory: { ...prev.paymentHistory, loading: false },
          }));
        }
      } catch (historyError) {
        console.error('Error fetching payment history:', historyError);
        setDashboardData(prev => ({
          ...prev,
          paymentHistory: { ...prev.paymentHistory, loading: false },
        }));
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setDashboardData(prev => ({
        duePayments: { ...prev.duePayments, loading: false },
        paymentHistory: { ...prev.paymentHistory, loading: false },
      }));
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadUserData(), fetchDashboardData(), fetchCustomerOverview()]);
    setRefreshing(false);
  };

  // Function to refresh dashboard data (can be called from other screens)
  const refreshDashboardData = async () => {
    console.log('Refreshing dashboard data...');
    await fetchDashboardData();
  };

  // Helper function to format currency
  const formatCurrency = (amount) => {
    if (!amount) return '₹0';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  // Navigation functions
  const handleCustomerProfileNavigation = () => {
    console.log('Customer Profile button clicked');
    if (navigation) {
      console.log('Navigating to Profile tab');
      navigation.navigate('Profile');
    } else {
      console.log('Navigation not available');
    }
  };

  const handleDuePaymentNavigation = () => {
    console.log('Due Payment button clicked');
    if (navigation) {
      console.log('Navigating to DuePayments tab');
      navigation.navigate('DuePayments');
    } else {
      console.log('Navigation not available');
    }
  };

  const handlePaymentHistoryNavigation = () => {
    console.log('Payment History button clicked');
    if (navigation) {
      console.log('Navigating to PaymentHistory tab');
      navigation.navigate('PaymentHistory');
    } else {
      console.log('Navigation not available');
    }
  };

  return (
    <View style={styles.container}>
      {/* Main Content */}
      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Dashboard Cards */}
        <View style={styles.cardsContainer}>
          {/* Card 1: Customer & Project */}
          <TouchableOpacity 
            style={[styles.card, styles.customerCard]}
            onPress={handleCustomerProfileNavigation}
          >
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderLeft}>
                <Text style={styles.cardIcon}>👤</Text>
                <View style={styles.cardTitleContainer}>
                  <Text style={styles.cardTitle}>Customer & Pr...</Text>
                  <Text style={styles.cardSubtitle}>View customer details</Text>
                </View>
              </View>
              <Text style={styles.cardArrow}>→</Text>
            </View>
            <View style={styles.cardContent}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Name:</Text>
                <Text style={styles.infoValue}>
                  {customerOverview.customer?.name || user?.name || 'TestUser'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Email:</Text>
                <Text style={styles.infoValue}>
                  {(customerOverview.customer?.email || customerOverview.customer?.mail || user?.email || user?.mail || 'projecttaskmanager320@gmail.com').substring(0, 25)}...
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Application ID:</Text>
                <Text style={styles.infoValue}>
                  {customerOverview.customer?.manual_application_id || user?.manual_application_id || 'TESTPROJECT15SEP-10001'}
                </Text>
              </View>
            </View>
            <View style={styles.cardFooter}>
              <TouchableOpacity 
                style={styles.viewButton}
                onPress={handleCustomerProfileNavigation}
              >
                <Text style={styles.viewButtonText}>View</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>

          {/* Card 2: Due Payment */}
          <TouchableOpacity 
            style={[styles.card, styles.duePaymentCard]}
            onPress={handleDuePaymentNavigation}
          >
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderLeft}>
                <Text style={styles.cardIcon}>💰</Text>
                <View style={styles.cardTitleContainer}>
                  <Text style={styles.cardTitle}>Due Payment</Text>
                  <Text style={styles.cardSubtitle}>View pending payments</Text>
                </View>
              </View>
              <Text style={styles.cardArrow}>→</Text>
            </View>
            <View style={styles.cardContent}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Total Due:</Text>
                <Text style={styles.infoValue}>
                  {dashboardData.duePayments.loading ? 'Loading...' : formatCurrency(dashboardData.duePayments.totalDue)}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Pending Bills:</Text>
                <Text style={styles.infoValue}>
                  {dashboardData.duePayments.loading ? 'Loading...' : dashboardData.duePayments.pendingBills}
                </Text>
              </View>
            </View>
            <View style={styles.cardFooter}>
              <TouchableOpacity 
                style={styles.viewButton}
                onPress={handleDuePaymentNavigation}
              >
                <Text style={styles.viewButtonText}>View</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>

          {/* Card 3: Payment History */}
          <TouchableOpacity 
            style={[styles.card, styles.paymentHistoryCard]}
            onPress={handlePaymentHistoryNavigation}
          >
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderLeft}>
                <Text style={styles.cardIcon}>📋</Text>
                <View style={styles.cardTitleContainer}>
                  <Text style={styles.cardTitle}>Payment History</Text>
                  <Text style={styles.cardSubtitle}>View past payments</Text>
                </View>
              </View>
              <Text style={styles.cardArrow}>→</Text>
            </View>
            <View style={styles.cardContent}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Total Paid:</Text>
                <Text style={styles.infoValue}>
                  {dashboardData.paymentHistory.loading ? 'Loading...' : formatCurrency(dashboardData.paymentHistory.totalPaid)}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Transactions:</Text>
                <Text style={styles.infoValue}>
                  {dashboardData.paymentHistory.loading ? 'Loading...' : dashboardData.paymentHistory.transactions}
                </Text>
              </View>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: '85%' }]} />
              </View>
            </View>
            <View style={styles.cardFooter}>
              <TouchableOpacity 
                style={styles.viewButton}
                onPress={handlePaymentHistoryNavigation}
              >
                <Text style={styles.viewButtonText}>View</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  cardsContainer: {
    paddingTop: 20,
    paddingBottom: 20,
    gap: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  customerCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#8B5CF6',
  },
  duePaymentCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  paymentHistoryCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#10B981',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  cardIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  cardTitleContainer: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 2,
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  cardArrow: {
    fontSize: 20,
    color: '#6B7280',
  },
  cardContent: {
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  infoLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    textAlign: 'right',
    flex: 1,
    marginLeft: 12,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    marginTop: 8,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 3,
  },
  cardFooter: {
    alignItems: 'center',
  },
  viewButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 8,
  },
  viewButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
});

export default DashboardScreen;