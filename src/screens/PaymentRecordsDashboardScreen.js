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
  Modal,
  TextInput,
  Dimensions,
  Linking,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { customerAPI } from '../services/api';

const PaymentRecordsDashboardScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [paymentRecords, setPaymentRecords] = useState([]);
  const [error, setError] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [filters, setFilters] = useState({
    paymentMode: 'all',
    dateRange: 'all',
    searchTerm: ''
  });
  const [summary, setSummary] = useState({
    totalRecords: 0,
    onlinePayments: 0,
    chequePayments: 0,
    totalAmount: 0,
  });

  // Get screen dimensions for responsive design
  const screenWidth = Dimensions.get('window').width;
  const isTablet = screenWidth > 768;

  // Get the correct base URL for document access
  const getBaseUrl = () => {
    return Platform.OS === 'web' 
      ? 'http://localhost:5001' 
      : 'http://192.168.1.19:5001';
  };

  useEffect(() => {
    fetchPaymentRecords();
  }, []);

  const fetchPaymentRecords = async () => {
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

      // Fetch payment records
      const response = await customerAPI.getPaymentProofs(customerId);
      if (response.data.success) {
        const records = response.data.data || [];
        console.log('Payment records fetched:', records.length);
        records.forEach((record, index) => {
          console.log(`Record ${index + 1}:`, {
            id: record.id,
            document_url: record.document_url,
            installment_name: record.installment_name,
            payment_mode: record.payment_mode
          });
        });
        setPaymentRecords(records);
        
        // Calculate summary
        const summaryData = {
          totalRecords: records.length,
          onlinePayments: records.filter(r => r.payment_mode === 'online').length,
          chequePayments: records.filter(r => r.payment_mode === 'cheque').length,
          totalAmount: records.reduce((sum, r) => sum + (r.amount || 0), 0),
        };
        setSummary(summaryData);
      } else {
        setError('Failed to fetch payment records');
      }
    } catch (error) {
      console.error('Error fetching payment records:', error);
      setError('Error fetching payment records');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchPaymentRecords();
    setRefreshing(false);
  };

  const handleFilterChange = (filterName, value) => {
    setFilters(prev => ({
      ...prev,
      [filterName]: value
    }));
  };

  const clearFilters = () => {
    setFilters({
      paymentMode: 'all',
      dateRange: 'all',
      searchTerm: ''
    });
  };

  const filteredRecords = paymentRecords.filter(record => {
    // Payment mode filter
    if (filters.paymentMode !== 'all' && record.payment_mode !== filters.paymentMode) {
      return false;
    }

    // Date range filter
    if (filters.dateRange !== 'all') {
      const recordDate = new Date(record.date);
      const now = new Date();
      let startDate = new Date();

      switch (filters.dateRange) {
        case 'today':
          startDate.setHours(0, 0, 0, 0);
          if (recordDate < startDate) return false;
          break;
        case 'week':
          startDate.setDate(now.getDate() - 7);
          if (recordDate < startDate) return false;
          break;
        case 'month':
          startDate.setMonth(now.getMonth() - 1);
          if (recordDate < startDate) return false;
          break;
        case '3months':
          startDate.setMonth(now.getMonth() - 3);
          if (recordDate < startDate) return false;
          break;
      }
    }

    // Search term filter
    if (filters.searchTerm) {
      const searchLower = filters.searchTerm.toLowerCase();
      return (
        record.installment_name?.toLowerCase().includes(searchLower) ||
        record.utr_no?.toLowerCase().includes(searchLower) ||
        record.cheque_no?.toLowerCase().includes(searchLower) ||
        record.bank_name?.toLowerCase().includes(searchLower) ||
        record.manual_application_id?.toLowerCase().includes(searchLower)
      );
    }

    return true;
  });

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch (error) {
      return dateString;
    }
  };

  const formatCurrency = (amount) => {
    if (!amount) return '₹0';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const getPaymentModeDisplay = (mode) => {
    if (mode === 'online') {
      return { text: 'Online', color: '#10B981', dotColor: '#10B981' };
    } else {
      return { text: 'Cheque', color: '#3B82F6', dotColor: '#3B82F6' };
    }
  };

  const handleViewRecord = (record) => {
    setSelectedRecord(record);
    setShowViewModal(true);
  };

  const handleViewDocument = (documentUrl) => {
    if (!documentUrl) {
      Alert.alert('Error', 'No document URL available');
      return;
    }

    try {
      // Construct the full URL exactly like the website does
      const baseUrl = getBaseUrl();
      const fullUrl = `${baseUrl}${documentUrl}`;
      
      console.log('=== Document View Debug ===');
      console.log('Original document URL:', documentUrl);
      console.log('Base URL:', baseUrl);
      console.log('Full URL:', fullUrl);

      // Extract filename from URL for display
      const filename = documentUrl.split('/').pop();
      console.log('Filename:', filename);

      // Show confirmation dialog with document info
      Alert.alert(
        'View Document',
        `Do you want to open this document?\n\nFile: ${filename}\nURL: ${fullUrl}`,
        [
          {
            text: 'Cancel',
            style: 'cancel'
          },
          {
            text: 'Open Document',
            onPress: async () => {
              try {
                console.log('Attempting to open document...');
                
                // Check if the URL can be opened
                const canOpen = await Linking.canOpenURL(fullUrl);
                console.log('Can open URL:', canOpen);
                
                if (canOpen) {
                  console.log('Opening document in browser/app...');
                  await Linking.openURL(fullUrl);
                  console.log('Document opened successfully');
                } else {
                  console.log('Cannot open URL, showing error');
                  Alert.alert(
                    'Cannot Open Document',
                    'Unable to open the document. Please make sure you have a compatible app installed (like a PDF viewer or image viewer).\n\nYou can also try copying the URL and opening it manually in your browser.',
                    [
                      { text: 'OK', style: 'default' }
                    ]
                  );
                }
              } catch (openError) {
                console.error('Error opening document:', openError);
                Alert.alert(
                  'Error',
                  `Failed to open document: ${openError.message}\n\nPlease try again or contact support.`,
                  [
                    { text: 'OK', style: 'default' }
                  ]
                );
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('Error in handleViewDocument:', error);
      Alert.alert(
        'Error',
        'Failed to process document URL. Please try again.',
        [
          { text: 'OK', style: 'default' }
        ]
      );
    }
  };

  const SummaryCard = ({ title, value, color, icon, iconBgColor, iconColor }) => (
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

  const PaymentRecordCard = ({ record, index }) => {
    const modeDisplay = getPaymentModeDisplay(record.payment_mode);
    
    return (
      <View style={styles.recordCard}>
        <View style={styles.recordHeader}>
          <Text style={styles.recordNumber}>#{index + 1}</Text>
          <View style={[styles.paymentModeBadge, { backgroundColor: modeDisplay.color + '20' }]}>
            <View style={[styles.paymentModeDot, { backgroundColor: modeDisplay.dotColor }]} />
            <Text style={[styles.paymentModeText, { color: modeDisplay.color }]}>
              {modeDisplay.text}
            </Text>
          </View>
        </View>
        
        <View style={styles.recordDetails}>
          <View style={styles.recordRow}>
            <Text style={styles.recordLabel}>Installment:</Text>
            <Text style={styles.recordValue}>{record.installment_name || 'N/A'}</Text>
          </View>
          <View style={styles.recordRow}>
            <Text style={styles.recordLabel}>Amount:</Text>
            <Text style={styles.recordAmount}>{formatCurrency(record.amount)}</Text>
          </View>
          <View style={styles.recordRow}>
            <Text style={styles.recordLabel}>Payment Date:</Text>
            <Text style={styles.recordValue}>{formatDate(record.date)}</Text>
          </View>
          <View style={styles.recordRow}>
            <Text style={styles.recordLabel}>Submitted:</Text>
            <Text style={styles.recordValue}>{formatDate(record.created_at)}</Text>
          </View>
          {record.payment_mode === 'online' && record.utr_no && (
            <View style={styles.recordRow}>
              <Text style={styles.recordLabel}>UTR:</Text>
              <Text style={styles.recordValue}>{record.utr_no}</Text>
            </View>
          )}
          {record.payment_mode === 'cheque' && record.cheque_no && (
            <View style={styles.recordRow}>
              <Text style={styles.recordLabel}>Cheque No:</Text>
              <Text style={styles.recordValue}>{record.cheque_no}</Text>
            </View>
          )}
        </View>
        
         {record.document_url && (
           <TouchableOpacity
             style={styles.viewDocumentButton}
             onPress={() => handleViewDocument(record.document_url)}
           >
             <Text style={styles.viewDocumentText}>📄 View Document</Text>
           </TouchableOpacity>
         )}
      </View>
    );
  };

  const FilterSection = () => (
    <View style={styles.filterSection}>
      <Text style={styles.filterTitle}>Filters</Text>
      
      <View style={styles.filterRow}>
        <Text style={styles.filterLabel}>Payment Mode:</Text>
        <View style={styles.filterOptions}>
          <TouchableOpacity
            style={[styles.filterOption, filters.paymentMode === 'all' && styles.filterOptionActive]}
            onPress={() => handleFilterChange('paymentMode', 'all')}
          >
            <Text style={[styles.filterOptionText, filters.paymentMode === 'all' && styles.filterOptionTextActive]}>
              All
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterOption, filters.paymentMode === 'online' && styles.filterOptionActive]}
            onPress={() => handleFilterChange('paymentMode', 'online')}
          >
            <Text style={[styles.filterOptionText, filters.paymentMode === 'online' && styles.filterOptionTextActive]}>
              Online
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterOption, filters.paymentMode === 'cheque' && styles.filterOptionActive]}
            onPress={() => handleFilterChange('paymentMode', 'cheque')}
          >
            <Text style={[styles.filterOptionText, filters.paymentMode === 'cheque' && styles.filterOptionTextActive]}>
              Cheque
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.filterRow}>
        <Text style={styles.filterLabel}>Date Range:</Text>
        <View style={styles.filterOptions}>
          <TouchableOpacity
            style={[styles.filterOption, filters.dateRange === 'all' && styles.filterOptionActive]}
            onPress={() => handleFilterChange('dateRange', 'all')}
          >
            <Text style={[styles.filterOptionText, filters.dateRange === 'all' && styles.filterOptionTextActive]}>
              All Time
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterOption, filters.dateRange === 'month' && styles.filterOptionActive]}
            onPress={() => handleFilterChange('dateRange', 'month')}
          >
            <Text style={[styles.filterOptionText, filters.dateRange === 'month' && styles.filterOptionTextActive]}>
              This Month
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by installment, UTR, cheque no..."
          value={filters.searchTerm}
          onChangeText={(text) => handleFilterChange('searchTerm', text)}
        />
        <TouchableOpacity style={styles.clearButton} onPress={clearFilters}>
          <Text style={styles.clearButtonText}>Clear</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const ViewDocumentModal = () => (
    <Modal
      visible={showViewModal}
      transparent={true}
      animationType="fade"
      onRequestClose={() => setShowViewModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Payment Document</Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowViewModal(false)}
            >
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>
          
          {selectedRecord && (
            <ScrollView style={styles.documentDetails} showsVerticalScrollIndicator={false}>
              <View style={styles.documentInfo}>
                <Text style={styles.documentTitle}>
                  {selectedRecord.installment_name || 'Payment Document'}
                </Text>
                <Text style={styles.documentAmount}>
                  {formatCurrency(selectedRecord.amount)}
                </Text>
                <Text style={styles.documentDate}>
                  Payment Date: {formatDate(selectedRecord.date)}
                </Text>
                <Text style={styles.documentDate}>
                  Submitted: {formatDate(selectedRecord.created_at)}
                </Text>
                
                {/* Payment Mode */}
                <View style={styles.paymentModeInfo}>
                  <Text style={styles.documentLabel}>Payment Mode:</Text>
                  <View style={styles.paymentModeDisplay}>
                    {getPaymentModeDisplay(selectedRecord.payment_mode).text === 'Online' ? (
                      <Text style={styles.paymentModeTextOnline}>🌐 Online Payment</Text>
                    ) : (
                      <Text style={styles.paymentModeTextCheque}>🏦 Cheque Payment</Text>
                    )}
                  </View>
                </View>

                {/* Payment Details */}
                {selectedRecord.payment_mode === 'online' && (
                  <View style={styles.paymentDetails}>
                    <Text style={styles.documentLabel}>Online Payment Details:</Text>
                    {selectedRecord.utr_no && (
                      <Text style={styles.documentDetail}>UTR Number: {selectedRecord.utr_no}</Text>
                    )}
                    {selectedRecord.payment_method && (
                      <Text style={styles.documentDetail}>Method: {selectedRecord.payment_method}</Text>
                    )}
                  </View>
                )}

                {selectedRecord.payment_mode === 'cheque' && (
                  <View style={styles.paymentDetails}>
                    <Text style={styles.documentLabel}>Cheque Details:</Text>
                    {selectedRecord.cheque_no && (
                      <Text style={styles.documentDetail}>Cheque Number: {selectedRecord.cheque_no}</Text>
                    )}
                    {selectedRecord.bank_name && (
                      <Text style={styles.documentDetail}>Bank: {selectedRecord.bank_name}</Text>
                    )}
                    {selectedRecord.drawn_on && (
                      <Text style={styles.documentDetail}>Drawn On: {selectedRecord.drawn_on}</Text>
                    )}
                  </View>
                )}
              </View>
              
              {/* Document Actions */}
              <View style={styles.documentActions}>
                {selectedRecord.document_url ? (
                  <>
                    <TouchableOpacity
                      style={styles.downloadButton}
                      onPress={() => handleViewDocument(selectedRecord.document_url)}
                    >
                      <Text style={styles.downloadButtonText}>📱 Open Document</Text>
                    </TouchableOpacity>
                    
                    <Text style={styles.documentHelpText}>
                      This will open the document in your device's default app (PDF viewer, image viewer, etc.)
                    </Text>
                  </>
                ) : (
                  <Text style={styles.noDocumentText}>No document available for this payment</Text>
                )}
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading payment records...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorTitle}>Error</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchPaymentRecords}>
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
            title="Total Records"
            value={summary.totalRecords.toString()}
            color="#3B82F6"
            icon="📄"
            iconBgColor="#DBEAFE"
            iconColor="#3B82F6"
          />
          <SummaryCard
            title="Online Payments"
            value={summary.onlinePayments.toString()}
            color="#10B981"
            icon="📱"
            iconBgColor="#D1FAE5"
            iconColor="#10B981"
          />
          <SummaryCard
            title="Cheque Payments"
            value={summary.chequePayments.toString()}
            color="#8B5CF6"
            icon="📷"
            iconBgColor="#EDE9FE"
            iconColor="#8B5CF6"
          />
          <SummaryCard
            title="Total Amount"
            value={formatCurrency(summary.totalAmount)}
            color="#F59E0B"
            icon="💰"
            iconBgColor="#FEF3C7"
            iconColor="#F59E0B"
          />
        </View>

        {/* Filters */}
        <FilterSection />


        {/* Payment Records */}
        <View style={styles.recordsContainer}>
          <Text style={styles.sectionTitle}>
            Payment Records ({filteredRecords.length})
          </Text>
          
          {filteredRecords.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📋</Text>
              <Text style={styles.emptyTitle}>No Records Found</Text>
              <Text style={styles.emptyMessage}>
                {paymentRecords.length === 0 
                  ? 'You have no payment records yet.'
                  : 'No records match your current filters.'
                }
              </Text>
            </View>
          ) : (
            filteredRecords.map((record, index) => (
              <PaymentRecordCard key={record.id || index} record={record} index={index} />
            ))
          )}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Need help with payment records? Contact our support team.
          </Text>
        </View>
      </ScrollView>

      <ViewDocumentModal />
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
    flexWrap: 'wrap',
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
    minWidth: '45%',
    marginBottom: 12,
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
  filterSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  filterTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  filterRow: {
    marginBottom: 16,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 8,
  },
  filterOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  filterOption: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterOptionActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  filterOptionText: {
    fontSize: 14,
    color: '#6B7280',
  },
  filterOptionTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1F2937',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  clearButton: {
    backgroundColor: '#6B7280',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  clearButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  recordsContainer: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  recordCard: {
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
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  recordNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  paymentModeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  paymentModeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  paymentModeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  recordDetails: {
    marginBottom: 12,
  },
  recordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  recordLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  recordValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  recordAmount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#059669',
  },
  viewDocumentButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
  },
  viewDocumentText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  emptyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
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
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  footer: {
    padding: 20,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    margin: 20,
    maxWidth: '90%',
    width: '100%',
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 16,
    color: '#6B7280',
  },
  documentDetails: {
    flex: 1,
  },
  documentInfo: {
    marginBottom: 20,
  },
  documentTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
    textAlign: 'center',
  },
  documentAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#059669',
    marginBottom: 8,
    textAlign: 'center',
  },
  documentDate: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
    textAlign: 'center',
  },
  documentLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
  },
  paymentModeInfo: {
    marginVertical: 12,
    padding: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
  },
  paymentModeDisplay: {
    alignItems: 'center',
  },
  paymentModeTextOnline: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10B981',
  },
  paymentModeTextCheque: {
    fontSize: 16,
    fontWeight: '600',
    color: '#3B82F6',
  },
  paymentDetails: {
    marginVertical: 12,
    padding: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
  },
  documentDetail: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
  },
  documentActions: {
    width: '100%',
  },
  downloadButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  downloadButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
  documentHelpText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
  noDocumentText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});

export default PaymentRecordsDashboardScreen;
