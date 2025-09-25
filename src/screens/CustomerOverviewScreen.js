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

const CustomerOverviewScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [customerData, setCustomerData] = useState(null);
  const [coApplicantData, setCoApplicantData] = useState(null);
  const [projectData, setProjectData] = useState(null);
  const [unitAllotment, setUnitAllotment] = useState(null);
  const [unitDetails, setUnitDetails] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchCustomerOverview();
  }, []);

  const fetchCustomerOverview = async () => {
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

      const response = await customerAPI.getOverview(customerId);
      
      if (response.data.success) {
        const data = response.data.data;
        setCustomerData(data.customer);
        setCoApplicantData(data.coApplicant);
        setProjectData(data.project);
        setUnitAllotment(data.unitAllotment);
        setUnitDetails(data.unitDetails);
      } else {
        setError(response.data.message || 'Failed to fetch customer overview');
      }
    } catch (error) {
      console.error('Error fetching customer overview:', error);
      setError('Error fetching customer overview');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchCustomerOverview();
    setRefreshing(false);
  };

  const InfoCard = ({ title, icon, children, gradient = ['#FFFFFF', '#3B82F6'] }) => (
    <View style={[styles.infoCard, { backgroundColor: gradient[0] }]}>
      <View style={[styles.infoCardHeader, { backgroundColor: gradient[1] }]}>
        <Text style={styles.infoCardIcon}>{icon}</Text>
        <Text style={styles.infoCardTitle}>{title}</Text>
      </View>
      <View style={styles.infoCardContent}>
        {children}
      </View>
    </View>
  );

  const InfoRow = ({ label, value, color = '#374151' }) => (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, { color }]}>{value || 'N/A'}</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading customer overview...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorTitle}>Error</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchCustomerOverview}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Customer Overview</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Customer Section */}
        <InfoCard title="Customer Information" icon="👤" gradient={['#FFFFFF', '#3B82F6']}>
          {customerData ? (
            <>
              <InfoRow label="Name:" value={customerData.name} color="#3B82F6" />
              <InfoRow label="Email:" value={customerData.email || customerData.mail} />
              <InfoRow label="Phone:" value={customerData.phone} />
              <InfoRow label="Application ID:" value={customerData.manual_application_id} />
              <InfoRow label="Date of Birth:" value={customerData.date_of_birth} />
              <InfoRow label="Gender:" value={customerData.gender} />
              <InfoRow label="Address:" value={customerData.address} />
            </>
          ) : (
            <Text style={styles.noDataText}>No customer data available</Text>
          )}
        </InfoCard>

        {/* Co-Applicant Section */}
        {coApplicantData && (
          <InfoCard title="Co-Applicant Information" icon="👥" gradient={['#FFFFFF', '#8B5CF6']}>
            <InfoRow label="Name:" value={coApplicantData.name} color="#8B5CF6" />
            <InfoRow label="Email:" value={coApplicantData.email || coApplicantData.mail} />
            <InfoRow label="Phone:" value={coApplicantData.phone} />
            <InfoRow label="Relationship:" value={coApplicantData.relationship} />
            <InfoRow label="Date of Birth:" value={coApplicantData.date_of_birth} />
            <InfoRow label="Gender:" value={coApplicantData.gender} />
          </InfoCard>
        )}

        {/* Project Section */}
        {projectData && (
          <InfoCard title="Project Information" icon="🏢" gradient={['#FFFFFF', '#10B981']}>
            <InfoRow label="Project Name:" value={projectData.project_name} color="#10B981" />
            <InfoRow label="Location:" value={projectData.location} />
            <InfoRow label="Developer:" value={projectData.developer_name} />
            <InfoRow label="Project Type:" value={projectData.project_type} />
            <InfoRow label="Total Units:" value={projectData.total_units?.toString()} />
            <InfoRow label="Status:" value={projectData.status} />
          </InfoCard>
        )}

        {/* Unit Allotment Section */}
        {unitAllotment && (
          <InfoCard title="Unit Allotment" icon="🏠" gradient={['#FFFFFF', '#F59E0B']}>
            <InfoRow label="Unit Number:" value={unitAllotment.unit_number} color="#F59E0B" />
            <InfoRow label="Floor:" value={unitAllotment.floor?.toString()} />
            <InfoRow label="Block:" value={unitAllotment.block} />
            <InfoRow label="Unit Type:" value={unitAllotment.unit_type} />
            <InfoRow label="Area (sq ft):" value={unitAllotment.area_sqft?.toString()} />
            <InfoRow label="Allotment Date:" value={unitAllotment.allotment_date} />
          </InfoCard>
        )}

        {/* Unit Details Section */}
        {unitDetails && (
          <InfoCard title="Unit Details" icon="📋" gradient={['#FFFFFF', '#EF4444']}>
            <InfoRow label="Base Price:" value={`₹${unitDetails.base_price?.toLocaleString()}`} color="#EF4444" />
            <InfoRow label="Total Price:" value={`₹${unitDetails.total_price?.toLocaleString()}`} color="#EF4444" />
            <InfoRow label="Booking Amount:" value={`₹${unitDetails.booking_amount?.toLocaleString()}`} />
            <InfoRow label="Payment Plan:" value={unitDetails.payment_plan} />
            <InfoRow label="Possession Date:" value={unitDetails.possession_date} />
            <InfoRow label="Registration Status:" value={unitDetails.registration_status} />
          </InfoCard>
        )}

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={[styles.actionButton, { backgroundColor: '#3B82F6' }]}
            onPress={() => navigation.navigate('DueInstallments')}
          >
            <Text style={styles.actionButtonText}>💰 Due Payments</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.actionButton, { backgroundColor: '#10B981' }]}
            onPress={() => navigation.navigate('PaymentHistory')}
          >
            <Text style={styles.actionButtonText}>📋 Payment History</Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Last updated: {new Date().toLocaleDateString()}</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: '#1F2937',
  },
  backButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  backButtonText: {
    color: '#3B82F6',
    fontSize: 16,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerSpacer: {
    width: 60,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  infoCard: {
    borderRadius: 16,
    marginTop: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    overflow: 'hidden',
  },
  infoCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  infoCardIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  infoCardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  infoCardContent: {
    padding: 16,
    backgroundColor: '#FFFFFF',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  infoLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
    flex: 1,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  noDataText: {
    fontSize: 16,
    color: '#9CA3AF',
    textAlign: 'center',
    fontStyle: 'italic',
    paddingVertical: 20,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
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
    fontSize: 12,
    color: '#9CA3AF',
  },
});

export default CustomerOverviewScreen;
