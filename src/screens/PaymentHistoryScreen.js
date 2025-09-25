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
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { customerAPI } from '../services/api';

const PaymentHistoryScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [summary, setSummary] = useState({
    totalPaid: 0,
    totalTransactions: 0,
    lastPaymentDate: null,
    lastPaymentAmount: 0,
    installmentPayments: 0,
    additionalPayments: 0,
  });
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchPaymentHistory();
  }, []);

  const fetchPaymentHistory = async () => {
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

      // Fetch payment history
      const historyResponse = await customerAPI.getPaymentHistory(customerId);
      if (historyResponse.data.success) {
        const paymentData = historyResponse.data.data || [];
        setPaymentHistory(paymentData);
        
        // Calculate dynamic summary from payment history data
        const totalPaid = paymentData.reduce((sum, payment) => sum + (payment.amount || 0), 0);
        const installmentPayments = paymentData.filter(payment => payment.payment_type === 'installment').length;
        const additionalPayments = paymentData.filter(payment => payment.payment_type === 'additional').length;
        
        setSummary(prev => ({
          ...prev,
          totalPaid: totalPaid,
          totalTransactions: paymentData.length,
          installmentPayments: installmentPayments,
          additionalPayments: additionalPayments,
        }));
      }

      // Fetch payment history summary for additional data
      const summaryResponse = await customerAPI.getPaymentHistorySummary(customerId);
      if (summaryResponse.data.success) {
        const data = summaryResponse.data.data;
        setSummary(prev => ({
          ...prev,
          lastPaymentDate: data.last_payment_date,
          lastPaymentAmount: data.last_payment_amount || 0,
        }));
      }
    } catch (error) {
      console.error('Error fetching payment history:', error);
      setError('Error fetching payment history');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchPaymentHistory();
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
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getPaymentStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'completed':
      case 'success':
      case 'paid':
        return '#10B981';
      case 'pending':
        return '#F59E0B';
      case 'failed':
      case 'cancelled':
        return '#DC2626';
      default:
        return '#6B7280';
    }
  };

  const getPaymentMethodIcon = (method) => {
    switch (method?.toLowerCase()) {
      case 'upi':
        return '📱';
      case 'net banking':
      case 'netbanking':
        return '🏦';
      case 'credit card':
        return '💳';
      case 'debit card':
        return '💳';
      case 'cheque':
        return '📄';
      case 'cash':
        return '💵';
      default:
        return '💰';
    }
  };

  const SummaryCard = ({ title, value, subtitle, color = '#3B82F6', icon, iconBgColor, onPress }) => (
    <TouchableOpacity 
      style={[styles.summaryCard, { backgroundColor: iconBgColor }]} 
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.summaryCardContent}>
        <View style={styles.summaryCardTop}>
          <View style={[styles.summaryCardIconContainer, { backgroundColor: color }]}>
            <Text style={styles.summaryCardIcon}>{icon}</Text>
          </View>
          <Text style={styles.summaryCardTitle}>{title}</Text>
        </View>
        <View style={styles.summaryCardBottom}>
          <Text style={[styles.summaryCardValue, { color }]}>{value}</Text>
          <Text style={[styles.summaryCardSubtitle, { color }]}>{subtitle}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const PaymentCard = ({ payment }) => (
    <View style={styles.paymentCard}>
      <View style={styles.paymentHeader}>
        <View style={styles.paymentInfo}>
          <Text style={styles.paymentTitle}>
            {payment.payment_type || 'Payment'}
          </Text>
          <Text style={styles.paymentDate}>
            {formatDate(payment.payment_date)}
          </Text>
        </View>
        <View style={styles.paymentAmountContainer}>
          <Text style={styles.paymentAmount}>
            {formatCurrency(payment.amount)}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: getPaymentStatusColor(payment.status) }]}>
            <Text style={styles.statusText}>
              {payment.status || 'Unknown'}
            </Text>
          </View>
        </View>
      </View>
      
      <View style={styles.paymentDetails}>
        <View style={styles.paymentRow}>
          <Text style={styles.paymentLabel}>Payment Method:</Text>
          <View style={styles.paymentMethodContainer}>
            <Text style={styles.paymentMethodIcon}>
              {getPaymentMethodIcon(payment.payment_mode)}
            </Text>
            <Text style={styles.paymentMethodText}>
              {payment.payment_mode || 'N/A'}
            </Text>
          </View>
        </View>
        
        {payment.manual_receipt_no && (
          <View style={styles.paymentRow}>
            <Text style={styles.paymentLabel}>Receipt No:</Text>
            <Text style={styles.paymentValue}>
              {payment.manual_receipt_no}
            </Text>
          </View>
        )}
        
        {payment.installment_name && (
          <View style={styles.paymentRow}>
            <Text style={styles.paymentLabel}>Installment:</Text>
            <Text style={styles.paymentValue}>
              {payment.installment_name}
            </Text>
          </View>
        )}
        
        {payment.payment_type && (
          <View style={styles.paymentRow}>
            <Text style={styles.paymentLabel}>Payment Type:</Text>
            <Text style={styles.paymentValue}>
              {payment.payment_type === 'installment' ? 'Installment Payment' : 'Additional Payment'}
            </Text>
          </View>
        )}
      </View>
      
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading payment history...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorTitle}>Error</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchPaymentHistory}>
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
        {/* Summary Cards - Mobile Optimized */}
        <View style={[styles.summaryContainer, { marginTop: 12 }]}>
          <SummaryCard
            title="Total Transaction"
            value={summary.totalTransactions.toString()}
            subtitle="View transaction count"
            color="#3B82F6"
            iconBgColor="#EFF6FF"
            icon="📄"
          />
          <SummaryCard
            title="Total Payment"
            value={formatCurrency(summary.totalPaid)}
            subtitle="View total amount paid"
            color="#10B981"
            iconBgColor="#ECFDF5"
            icon="₹"
          />
        </View>
        
        <View style={styles.summaryContainer}>
          <SummaryCard
            title="Installment"
            value={summary.installmentPayments.toString()}
            subtitle="View installment payments"
            color="#8B5CF6"
            iconBgColor="#F3E8FF"
            icon="📁"
            onPress={() => {
              // Filter to show only installment payments
              Alert.alert('Installment Payments', `You have ${summary.installmentPayments} installment payments`);
            }}
          />
          <SummaryCard
            title="Additional Payment"
            value={summary.additionalPayments.toString()}
            subtitle="View additional payments"
            color="#F59E0B"
            iconBgColor="#FEF3C7"
            icon="+"
            onPress={() => {
              // Filter to show only additional payments
              Alert.alert('Additional Payments', `You have ${summary.additionalPayments} additional payments`);
            }}
          />
        </View>

        {/* Payment History List */}
        <View style={styles.paymentsContainer}>
          <Text style={styles.sectionTitle}>
            Payment History ({paymentHistory.length})
          </Text>
          
          {paymentHistory.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📊</Text>
              <Text style={styles.emptyTitle}>No Payment History</Text>
              <Text style={styles.emptyMessage}>
                You haven't made any payments yet. Your payment history will appear here once you start making payments.
              </Text>
            </View>
          ) : (
            paymentHistory.map((payment, index) => (
              <PaymentCard key={index} payment={payment} />
            ))
          )}
        </View>

        {/* Action Buttons */}
        {/* <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={[styles.actionButton, { backgroundColor: '#F59E0B' }]}
            onPress={() => navigation.navigate('DueInstallments')}
          >
            <Text style={styles.actionButtonText}>💰 Due Payments</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.actionButton, { backgroundColor: '#3B82F6' }]}
            onPress={() => navigation.navigate('PaymentRecordDashboard')}
          >
            <Text style={styles.actionButtonText}>📋 Payment Records</Text>
          </TouchableOpacity>
        </View> */}

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Need help with your payments? Contact our support team.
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
    paddingHorizontal: 12,
  },
  summaryContainer: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 1,
    elevation: 1,
  },
  summaryCardContent: {
    flex: 1,
  },
  summaryCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryCardIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 5,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  summaryCardIcon: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  summaryCardTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#1F2937',
    flex: 1,
  },
  summaryCardBottom: {
    alignItems: 'flex-end',
  },
  summaryCardValue: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  summaryCardSubtitle: {
    fontSize: 9,
    fontWeight: '500',
    textAlign: 'right',
  },
  paymentsContainer: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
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
    color: '#6B7280',
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 16,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 24,
  },
  paymentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  paymentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  paymentInfo: {
    flex: 1,
  },
  paymentTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  paymentDate: {
    fontSize: 14,
    color: '#6B7280',
  },
  paymentAmountContainer: {
    alignItems: 'flex-end',
  },
  paymentAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#10B981',
    marginBottom: 4,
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
  paymentDetails: {
    marginBottom: 16,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  paymentLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
    flex: 1,
  },
  paymentValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    flex: 1,
    textAlign: 'right',
  },
  paymentMethodContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'flex-end',
  },
  paymentMethodIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  paymentMethodText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  receiptButton: {
    backgroundColor: '#6B7280',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  receiptButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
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

export default PaymentHistoryScreen;
