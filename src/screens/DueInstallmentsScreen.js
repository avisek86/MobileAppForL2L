import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { customerAPI } from '../services/api';

const DueInstallmentsScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dueInstallments, setDueInstallments] = useState([]);
  const [summary, setSummary] = useState({
    totalDue: 0,
    totalCount: 0,
    overdueCount: 0,
    overdueAmount: 0,
    nextDueDate: null,
  });
  const [error, setError] = useState(null);

  // Get screen dimensions for responsive design
  const screenWidth = Dimensions.get('window').width;
  const isTablet = screenWidth > 768;

  useEffect(() => {
    fetchDueInstallments();
  }, []);

  const fetchDueInstallments = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const userData = await AsyncStorage.getItem('user');
      if (!userData || userData === 'undefined' || userData === 'null') {
        setError('User data not found');
        return;
      }

      const user = JSON.parse(userData);
      const customerId = user.customer_id || user.id;

      if (!customerId) {
        setError('Customer ID not found');
        return;
      }

              // Fetch due installments
              const dueResponse = await customerAPI.getDueInstallments(customerId);
              if (dueResponse.data.success) {
                const responseData = dueResponse.data;
                const installments = responseData.data || [];
                setDueInstallments(installments);
                
                // Calculate next due date (earliest future due date)
                let nextDueDate = null;
                if (installments.length > 0) {
                  const futureInstallments = installments
                    .filter(inst => new Date(inst.due_date) > new Date())
                    .sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
                  
                  if (futureInstallments.length > 0) {
                    nextDueDate = futureInstallments[0].due_date;
                  }
                }
                
                // Update summary from the response
                if (responseData.summary) {
                  setSummary({
                    totalDue: responseData.summary.total_due_amount || 0,
                    totalCount: responseData.summary.total_installments || 0,
                    overdueCount: responseData.summary.overdue_count || 0,
                    overdueAmount: responseData.summary.overdue_count > 0 ? responseData.summary.total_due_amount : 0,
                    nextDueDate: nextDueDate,
                  });
                }
              }
    } catch (error) {
      console.error('Error fetching due installments:', error);
      setError('Error fetching due installments');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchDueInstallments();
    setRefreshing(false);
  };

  const formatCurrency = (amount) => {
    if (!amount) return '₹0';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getStatusColor = (dueDays, isOverdue) => {
    if (isOverdue) return '#DC2626'; // Overdue - Red
    if (dueDays <= 7) return '#F59E0B'; // Due soon - Orange
    return '#10B981'; // On time - Green
  };

  const getStatusText = (dueDays, isOverdue) => {
    if (isOverdue) return `Overdue by ${Math.abs(dueDays)} days`;
    if (dueDays === 0) return 'Due today';
    if (dueDays === 1) return 'Due tomorrow';
    if (dueDays <= 7) return `Due in ${dueDays} days`;
    return `Due in ${dueDays} days`;
  };

  const SummaryCard = ({ title, value, color = '#3B82F6', icon, iconBgColor, iconColor }) => (
    <View style={[styles.summaryCard, isTablet && styles.summaryCardTablet]}>
      <View style={styles.summaryCardContent}>
        <View style={[styles.summaryCardIconContainer, { backgroundColor: iconBgColor }]}>
          <Text style={[styles.summaryCardIcon, { color: iconColor }]}>{icon}</Text>
        </View>
        <View style={styles.summaryCardTextContainer}>
          <Text style={styles.summaryCardTitle}>{title}</Text>
          <Text style={[styles.summaryCardValue, { color }]}>{value}</Text>
        </View>
      </View>
    </View>
  );

  const InstallmentCard = ({ installment }) => (
    <View style={styles.installmentCard}>
      <View style={styles.installmentHeader}>
        <View style={styles.installmentInfo}>
          <Text style={styles.installmentTitle}>
            {installment.installment_name || 'Installment'}
          </Text>
          <Text style={styles.installmentNumber}>
            {installment.payment_query || 'Payment Query'}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(installment.due_days, installment.is_overdue) }]}>
          <Text style={styles.statusText}>
            {getStatusText(installment.due_days, installment.is_overdue)}
          </Text>
        </View>
      </View>
      
      <View style={styles.installmentDetails}>
        <View style={styles.installmentRow}>
          <Text style={styles.installmentLabel}>Amount:</Text>
          <Text style={styles.installmentAmount}>
            {formatCurrency(installment.installment_amount)}
          </Text>
        </View>
        <View style={styles.installmentRow}>
          <Text style={styles.installmentLabel}>Due Date:</Text>
          <Text style={styles.installmentValue}>
            {formatDate(installment.due_date)}
          </Text>
        </View>
        <View style={styles.installmentRow}>
          <Text style={styles.installmentLabel}>Status:</Text>
          <Text style={[styles.installmentValue, { 
            color: installment.status === 'PENDING' ? '#F59E0B' : '#10B981' 
          }]}>
            {installment.status}
          </Text>
        </View>
        {installment.due_days !== undefined && (
          <View style={styles.installmentRow}>
            <Text style={styles.installmentLabel}>Days Remaining:</Text>
            <Text style={[styles.installmentValue, { 
              color: installment.is_overdue ? '#DC2626' : (installment.due_days <= 7 ? '#F59E0B' : '#10B981')
            }]}>
              {installment.is_overdue ? `${Math.abs(installment.due_days)} days overdue` : `${installment.due_days} days`}
            </Text>
          </View>
        )}
      </View>
      
      <TouchableOpacity 
        style={styles.payButton}
        onPress={() => navigation.navigate('Payment', { installment })}
      >
        <Text style={styles.payButtonText}>💳 Make Payment</Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading due installments...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorTitle}>Error</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchDueInstallments}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Summary Cards */}
        <View style={[styles.summaryContainer, isTablet && styles.summaryContainerTablet]}>
          <SummaryCard
            title="Total Due"
            value={formatCurrency(summary.totalDue)}
            color="#DC2626"
            icon="⚠️"
            iconBgColor="#FEE2E2"
            iconColor="#DC2626"
          />
          <SummaryCard
            title="Pending Count"
            value={summary.totalCount.toString()}
            color="#D97706"
            icon="📄"
            iconBgColor="#FEF3C7"
            iconColor="#D97706"
          />
          <SummaryCard
            title="Next Due"
            value={summary.nextDueDate ? formatDate(summary.nextDueDate) : 'N/A'}
            color="#1E40AF"
            icon="🔒"
            iconBgColor="#DBEAFE"
            iconColor="#1E40AF"
          />
        </View>

        {/* Due Installments List */}
        <View style={styles.installmentsContainer}>
          <Text style={styles.sectionTitle}>
            Due Installments ({dueInstallments.length})
          </Text>
          
          {dueInstallments.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>✅</Text>
              <Text style={styles.emptyTitle}>All Caught Up!</Text>
              <Text style={styles.emptyMessage}>
                You have no pending installments. Great job staying on top of your payments!
              </Text>
            </View>
          ) : (
            dueInstallments.map((installment, index) => (
              <InstallmentCard key={index} installment={installment} />
            ))
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={[styles.actionButton, { backgroundColor: '#3B82F6' }]}
            onPress={() => navigation.navigate('PaymentRecordsDashboard')}
          >
            <Text style={styles.actionButtonText}>📋 Payment Records Dashboard</Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Need help with payments? Contact our support team.
          </Text>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    padding: 20,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#DC2626',
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  summaryContainer: {
    marginTop: 20,
    marginBottom: 20,
  },
  summaryContainerTablet: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryCardTablet: {
    flex: 1,
    marginBottom: 0,
  },
  summaryCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryCardIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  summaryCardIcon: {
    fontSize: 24,
  },
  summaryCardTextContainer: {
    flex: 1,
  },
  summaryCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 6,
  },
  summaryCardValue: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  summaryCardSubtitle: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  installmentsContainer: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  emptyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10B981',
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
  },
  installmentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  installmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  installmentInfo: {
    flex: 1,
  },
  installmentTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  installmentNumber: {
    fontSize: 14,
    color: '#6B7280',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  installmentDetails: {
    marginBottom: 16,
  },
  installmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  installmentLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  installmentAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#DC2626',
  },
  installmentValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  payButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  payButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 20,
    marginBottom: 20,
  },
  footerText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
});

export default DueInstallmentsScreen;
