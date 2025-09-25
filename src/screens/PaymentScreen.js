import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  Image,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { customerAPI } from '../services/api';

const PaymentScreen = ({ route, navigation }) => {
  const { installment } = route.params || {};
  
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  
  const [formData, setFormData] = useState({
    mode: '', // 'online' or 'cheque'
    // Online payment fields
    utrNumber: '',
    onlinePaymentDate: '',
    onlineAmount: installment?.installment_amount?.toString() || '',
    onlinePaymentMethod: '',
    // Cheque payment fields
    bankName: '',
    chequeNumber: '',
    chequeDate: '',
    chequeAmount: installment?.installment_amount?.toString() || '',
    drawnOn: '',
  });

  const [document, setDocument] = useState(null);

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

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const pickDocument = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant camera roll permissions to upload documents.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false, // First show selection, then allow editing
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        // After selection, show editing options
        showImageEditOptions(result.assets[0]);
      }
    } catch (error) {
      console.error('Error picking document:', error);
      Alert.alert('Error', 'Failed to pick document. Please try again.');
    }
  };

  const takePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant camera permissions to take photos.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: false, // First take photo, then allow editing
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        // After taking photo, show editing options
        showImageEditOptions(result.assets[0]);
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    }
  };

  const showImageEditOptions = (selectedImage) => {
    Alert.alert(
      'Edit Image',
      'Would you like to crop or edit the selected image?',
      [
        {
          text: 'Use As Is',
          onPress: () => setDocument(selectedImage),
        },
        {
          text: 'Crop/Edit',
          onPress: () => editImage(selectedImage),
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  const editImage = async (imageToEdit) => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: false,
        // Pre-fill with the selected image
        ...(imageToEdit && { 
          allowsMultipleSelection: false,
          selectionLimit: 1,
        }),
      });

      if (!result.canceled && result.assets[0]) {
        setDocument(result.assets[0]);
      }
    } catch (error) {
      console.error('Error editing image:', error);
      Alert.alert('Error', 'Failed to edit image. Please try again.');
    }
  };

  const showDocumentOptions = () => {
    Alert.alert(
      'Select Document',
      'Choose how you want to add your payment document',
      [
        { text: 'Camera', onPress: takePhoto },
        { text: 'Gallery', onPress: pickDocument },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  const validateForm = () => {
    if (!formData.mode) {
      Alert.alert('Validation Error', 'Please select a payment mode.');
      return false;
    }

    if (formData.mode === 'online') {
      if (!formData.utrNumber.trim()) {
        Alert.alert('Validation Error', 'UTR Number is required for online payments.');
        return false;
      }
      if (!formData.onlinePaymentDate) {
        Alert.alert('Validation Error', 'Payment date is required for online payments.');
        return false;
      }
      if (!formData.onlineAmount || parseFloat(formData.onlineAmount) <= 0) {
        Alert.alert('Validation Error', 'Please enter a valid payment amount.');
        return false;
      }
      if (!formData.onlinePaymentMethod.trim()) {
        Alert.alert('Validation Error', 'Payment method is required for online payments.');
        return false;
      }
    } else if (formData.mode === 'cheque') {
      if (!formData.bankName.trim()) {
        Alert.alert('Validation Error', 'Bank name is required for cheque payments.');
        return false;
      }
      if (!formData.chequeNumber.trim()) {
        Alert.alert('Validation Error', 'Cheque number is required for cheque payments.');
        return false;
      }
      if (!formData.chequeDate) {
        Alert.alert('Validation Error', 'Cheque date is required for cheque payments.');
        return false;
      }
      if (!formData.chequeAmount || parseFloat(formData.chequeAmount) <= 0) {
        Alert.alert('Validation Error', 'Please enter a valid cheque amount.');
        return false;
      }
      if (!formData.drawnOn.trim()) {
        Alert.alert('Validation Error', 'Drawn on field is required for cheque payments.');
        return false;
      }
    }

    if (!document) {
      Alert.alert('Validation Error', 'Please upload a payment document.');
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setLoading(true);

    try {
      if (!user?.customer_id) {
        Alert.alert('Error', 'Customer ID not found');
        setLoading(false);
        return;
      }

      if (!installment?.id) {
        Alert.alert('Error', 'Installment data not found');
        setLoading(false);
        return;
      }

      // Create FormData for file upload
      const submitData = new FormData();
      
      // Add form data
      submitData.append('customer_payment_query_id', installment.id.toString());
      submitData.append('customer_id', user.customer_id.toString());
      submitData.append('mode', formData.mode);
      
      // Add mode-specific fields
      if (formData.mode === 'online') {
        submitData.append('utrNumber', formData.utrNumber);
        submitData.append('onlinePaymentDate', formData.onlinePaymentDate);
        submitData.append('onlineAmount', formData.onlineAmount);
        submitData.append('onlinePaymentMethod', formData.onlinePaymentMethod);
      } else if (formData.mode === 'cheque') {
        submitData.append('bankName', formData.bankName);
        submitData.append('chequeNumber', formData.chequeNumber);
        submitData.append('chequeDate', formData.chequeDate);
        submitData.append('chequeAmount', formData.chequeAmount);
        submitData.append('drawnOn', formData.drawnOn);
      }
      
      // Add document
      if (document) {
        submitData.append('document', {
          uri: document.uri,
          type: 'image/jpeg',
          name: 'payment_document.jpg'
        });
      }

      // Submit to backend API
      const response = await customerAPI.submitPaymentRecord(user.customer_id, submitData);
      
      if (response.data.success) {
        setShowSuccessModal(true);
      } else {
        Alert.alert('Error', response.data.message || 'Failed to submit payment record. Please try again.');
      }
    } catch (error) {
      console.error('Error submitting payment:', error);
      Alert.alert('Error', 'Failed to submit payment record. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    if (!amount) return '₹0';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const renderPaymentModeSelection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Payment Mode</Text>
      <View style={styles.paymentModeContainer}>
        <TouchableOpacity
          style={[
            styles.paymentModeOption,
            formData.mode === 'online' && styles.paymentModeSelected
          ]}
          onPress={() => handleInputChange('mode', 'online')}
        >
          <View style={styles.paymentModeIcon}>
            <Text style={styles.paymentModeEmoji}>💳</Text>
          </View>
          <Text style={[
            styles.paymentModeText,
            formData.mode === 'online' && styles.paymentModeTextSelected
          ]}>
            Online Payment
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.paymentModeOption,
            formData.mode === 'cheque' && styles.paymentModeSelected
          ]}
          onPress={() => handleInputChange('mode', 'cheque')}
        >
          <View style={styles.paymentModeIcon}>
            <Text style={styles.paymentModeEmoji}>📄</Text>
          </View>
          <Text style={[
            styles.paymentModeText,
            formData.mode === 'cheque' && styles.paymentModeTextSelected
          ]}>
            Cheque Payment
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderOnlinePaymentFields = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Online Payment Details</Text>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>UTR Number *</Text>
        <TextInput
          style={styles.textInput}
          value={formData.utrNumber}
          onChangeText={(value) => handleInputChange('utrNumber', value)}
          placeholder="Enter UTR Number"
          placeholderTextColor="#9CA3AF"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Payment Date *</Text>
        <TextInput
          style={styles.textInput}
          value={formData.onlinePaymentDate}
          onChangeText={(value) => handleInputChange('onlinePaymentDate', value)}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#9CA3AF"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Amount *</Text>
        <TextInput
          style={styles.textInput}
          value={formData.onlineAmount}
          onChangeText={(value) => handleInputChange('onlineAmount', value)}
          placeholder="Enter amount"
          placeholderTextColor="#9CA3AF"
          keyboardType="numeric"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Payment Method *</Text>
        <TextInput
          style={styles.textInput}
          value={formData.onlinePaymentMethod}
          onChangeText={(value) => handleInputChange('onlinePaymentMethod', value)}
          placeholder="e.g., NEFT, RTGS, UPI"
          placeholderTextColor="#9CA3AF"
        />
      </View>
    </View>
  );

  const renderChequePaymentFields = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Cheque Payment Details</Text>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Bank Name *</Text>
        <TextInput
          style={styles.textInput}
          value={formData.bankName}
          onChangeText={(value) => handleInputChange('bankName', value)}
          placeholder="Enter bank name"
          placeholderTextColor="#9CA3AF"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Cheque Number *</Text>
        <TextInput
          style={styles.textInput}
          value={formData.chequeNumber}
          onChangeText={(value) => handleInputChange('chequeNumber', value)}
          placeholder="Enter cheque number"
          placeholderTextColor="#9CA3AF"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Cheque Date *</Text>
        <TextInput
          style={styles.textInput}
          value={formData.chequeDate}
          onChangeText={(value) => handleInputChange('chequeDate', value)}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#9CA3AF"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Amount *</Text>
        <TextInput
          style={styles.textInput}
          value={formData.chequeAmount}
          onChangeText={(value) => handleInputChange('chequeAmount', value)}
          placeholder="Enter amount"
          placeholderTextColor="#9CA3AF"
          keyboardType="numeric"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Drawn On *</Text>
        <TextInput
          style={styles.textInput}
          value={formData.drawnOn}
          onChangeText={(value) => handleInputChange('drawnOn', value)}
          placeholder="Enter drawn on details"
          placeholderTextColor="#9CA3AF"
        />
      </View>
    </View>
  );

  const renderDocumentUpload = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Payment Document *</Text>
      <Text style={styles.sectionSubtitle}>
        Upload a clear photo or scan of your payment receipt/proof
      </Text>
      
      {document ? (
        <View style={styles.documentPreview}>
          <Image source={{ uri: document.uri }} style={styles.documentImage} />
          <View style={styles.documentActions}>
            <TouchableOpacity
              style={styles.changeDocumentButton}
              onPress={showDocumentOptions}
            >
              <Text style={styles.changeDocumentText}>📷 Change Document</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.removeDocumentButton}
              onPress={() => setDocument(null)}
            >
              <Text style={styles.removeDocumentText}>🗑️ Remove</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.uploadContainer}>
          <TouchableOpacity
            style={styles.uploadButton}
            onPress={showDocumentOptions}
          >
            <Text style={styles.uploadIcon}>📷</Text>
            <Text style={styles.uploadButtonText}>Select Document</Text>
            <Text style={styles.uploadSubtext}>Tap to choose from gallery or camera</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const renderSuccessModal = () => (
    <Modal
      visible={showSuccessModal}
      transparent={true}
      animationType="fade"
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.successIcon}>✅</Text>
          <Text style={styles.successTitle}>Payment Submitted!</Text>
          <Text style={styles.successMessage}>
            Your payment record has been submitted successfully. Our team will review it and update the status accordingly.
          </Text>
          <TouchableOpacity
            style={styles.modalButton}
            onPress={() => {
              setShowSuccessModal(false);
              // Navigate back and trigger refresh
              navigation.navigate('MainApp', { 
                screen: 'Dashboard',
                params: { refresh: true }
              });
            }}
          >
            <Text style={styles.modalButtonText}>OK</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Make Payment</Text>
          <Text style={styles.headerSubtitle}>
            {installment?.installment_name || 'Installment Payment'}
          </Text>
          <Text style={styles.amountText}>
            Amount: {formatCurrency(installment?.installment_amount)}
          </Text>
        </View>

        {/* Payment Mode Selection */}
        {renderPaymentModeSelection()}

        {/* Dynamic Fields */}
        {formData.mode === 'online' && renderOnlinePaymentFields()}
        {formData.mode === 'cheque' && renderChequePaymentFields()}

        {/* Document Upload */}
        {formData.mode && renderDocumentUpload()}

        {/* Submit Button */}
        {formData.mode && (
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>Submit Payment</Text>
            )}
          </TouchableOpacity>
        )}
      </ScrollView>

      {renderSuccessModal()}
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
    paddingHorizontal: 20,
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginTop: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 8,
  },
  amountText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#DC2626',
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
    lineHeight: 20,
  },
  paymentModeContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  paymentModeOption: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  paymentModeSelected: {
    backgroundColor: '#EBF8FF',
    borderColor: '#3B82F6',
  },
  paymentModeIcon: {
    marginBottom: 8,
  },
  paymentModeEmoji: {
    fontSize: 24,
  },
  paymentModeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  paymentModeTextSelected: {
    color: '#3B82F6',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#1F2937',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  uploadContainer: {
    alignItems: 'center',
  },
  uploadButton: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#D1D5DB',
    borderStyle: 'dashed',
    width: '100%',
    minHeight: 120,
    justifyContent: 'center',
  },
  uploadIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  uploadButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
  },
  uploadSubtext: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  documentPreview: {
    alignItems: 'center',
  },
  documentImage: {
    width: 200,
    height: 150,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  documentActions: {
    flexDirection: 'row',
    gap: 12,
  },
  changeDocumentButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    flex: 1,
    alignItems: 'center',
  },
  changeDocumentText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  removeDocumentButton: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    flex: 1,
    alignItems: 'center',
  },
  removeDocumentText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 20,
  },
  submitButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    margin: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  successIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10B981',
    marginBottom: 12,
  },
  successMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  modalButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default PaymentScreen;
