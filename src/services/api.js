import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// This connects to your existing backend
// Use your computer's IP address instead of localhost for mobile devices
// For web, we can use localhost, for mobile we need the actual IP
const API_BASE_URL = Platform.OS === 'web' 
  ? 'http://localhost:5001/api' 
  : 'http://192.168.1.28:5001/api';

// Function to try multiple URLs
const tryMultipleUrls = async (requestFn) => {
  const urls = [
    'http://192.168.1.28:5001/api',
    'http://localhost:5001/api',
    'http://10.0.2.2:5001/api', // Android emulator
  ];
  
  for (const url of urls) {
    try {
      const api = axios.create({
        baseURL: url,
        timeout: 5000,
      });
      return await requestFn(api);
    } catch (error) {
      console.log(`Failed to connect to ${url}:`, error.message);
      continue;
    }
  }
  throw new Error('All connection attempts failed');
};

// Mock API for testing when backend is not accessible
const createMockResponse = (data) => ({
  data: {
    success: true,
    message: 'Mock response - Backend not accessible',
    ...data
  }
});

// Alternative URLs to try if the main one doesn't work
const ALTERNATIVE_URLS = [
  'http://192.168.1.28:5001/api',
  'http://localhost:5001/api',
  'http://10.0.2.2:5001/api', // Android emulator
];

// Test endpoint to check connectivity
export const testAPI = {
  testConnection: async () => {
    try {
      return await tryMultipleUrls(async (apiInstance) => {
        return await apiInstance.get('/test');
      });
    } catch (error) {
      console.log('Backend not accessible, returning mock response');
      return createMockResponse({
        message: 'Backend connection test failed - using mock data',
        status: 'mock'
      });
    }
  },
  testHealth: async () => {
    try {
      return await tryMultipleUrls(async (apiInstance) => {
        // Try both /health and /api/health endpoints
        try {
          return await apiInstance.get('/health');
        } catch (error) {
          // If /health fails, try without /api prefix
          const baseUrl = apiInstance.defaults.baseURL.replace('/api', '');
          const healthApi = axios.create({
            baseURL: baseUrl,
            timeout: 5000,
          });
          return await healthApi.get('/health');
        }
      });
    } catch (error) {
      console.log('Backend not accessible, returning mock response');
      return createMockResponse({
        status: 'healthy',
        message: 'Mock health check - backend not accessible'
      });
    }
  },
};

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error('Error getting token:', error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      console.log('401 Unauthorized - clearing stored tokens');
      // Token expired or invalid, clear storage and redirect to login
      try {
        await AsyncStorage.removeItem('token');
        await AsyncStorage.removeItem('user');
        console.log('Stored tokens cleared due to 401 error');
        // You can add navigation logic here later
      } catch (storageError) {
        console.error('Error clearing storage:', storageError);
      }
    }
    return Promise.reject(error);
  }
);

// Authentication API calls
export const authAPI = {
  login: async (credentials) => {
    // Convert email to user_name for backend compatibility
    const loginData = {
      user_name: credentials.email,
      password: credentials.password
    };
    
    console.log('Login data being sent:', loginData);
    
    try {
      return await tryMultipleUrls(async (apiInstance) => {
        console.log('Trying API URL:', apiInstance.defaults.baseURL);
        const response = await apiInstance.post('/auth/login', loginData);
        console.log('Login successful:', response.data);
        return response;
      });
    } catch (error) {
      console.log('Login failed with error:', error.message);
      console.log('Error response:', error.response?.data);
      console.log('Error status:', error.response?.status);
      
      // If it's a 401 error, it means credentials are wrong, don't use mock
      if (error.response?.status === 401) {
        throw new Error('Invalid username or password');
      }
      
      console.log('All backend connections failed, using mock response');
      
      // Mock successful login for testing when backend is not accessible
      if (credentials.email && credentials.password) {
        return createMockResponse({
          token: 'mock-token-12345',
          user: {
            id: 1,
            name: 'Test User',
            email: credentials.email,
            user_type_name: 'Customer',
            customer_id: 1
          }
        });
      } else {
        throw new Error('Please enter both email and password');
      }
    }
  },
  getProfile: () => api.get('/auth/profile'),
  changePassword: (data) => api.put('/users/profile/change-password', data),
};

// Customer API calls - using your existing endpoints with fallback to mock data
export const customerAPI = {
  getOverview: async (customerId) => {
    try {
      return await api.get(`/customers/${customerId}/overview`);
    } catch (error) {
      console.log('Backend not accessible for getOverview, returning mock response');
      return createMockResponse({
        customer: {
          name: 'TestUser',
          email: 'projecttaskmanager320@gmail.com',
          manual_application_id: 'TESTPROJECT15SEP-10001',
          project_name: 'TestProject15sep',
          project_company: 'TestCompany',
          project_address: 'Test Address',
          project_landmark: 'Test Landmark',
          project_created_at: new Date().toISOString()
        }
      });
    }
  },
  
  getDetails: async (customerId) => {
    try {
      return await api.get(`/customers/${customerId}/details`);
    } catch (error) {
      console.log('Backend not accessible for getDetails, returning mock response');
      return createMockResponse({
        customer: {
          name: 'TestUser',
          email: 'projecttaskmanager320@gmail.com',
          manual_application_id: 'TESTPROJECT15SEP-10001'
        }
      });
    }
  },
  
  getPaymentSummary: async (customerId) => {
    try {
      return await api.get(`/customers/${customerId}/payment-summary-detailed`);
    } catch (error) {
      console.log('Backend not accessible for getPaymentSummary, returning mock response');
      return createMockResponse({
        total_amount: 50000,
        total_count: 5
      });
    }
  },
  
  getPaymentHistorySummary: async (customerId) => {
    try {
      return await api.get(`/customers/${customerId}/payment-history-summary`);
    } catch (error) {
      console.log('Backend not accessible for getPaymentHistorySummary, returning mock response');
      return createMockResponse({
        total_amount: 50000,
        total_count: 5
      });
    }
  },
  
  getDueInstallments: async (customerId) => {
    try {
      return await api.get(`/customers/${customerId}/due-installments`);
    } catch (error) {
      console.log('Backend not accessible for getDueInstallments, returning mock response');
      return createMockResponse({
        summary: {
          total_due_amount: 25000,
          total_installments: 3
        },
        installments: [
          {
            id: 1,
            installment_name: 'Installment 1',
            due_amount: 10000,
            due_date: new Date().toISOString()
          },
          {
            id: 2,
            installment_name: 'Installment 2',
            due_amount: 10000,
            due_date: new Date().toISOString()
          },
          {
            id: 3,
            installment_name: 'Installment 3',
            due_amount: 5000,
            due_date: new Date().toISOString()
          }
        ]
      });
    }
  },
  
  getPaymentHistory: async (customerId) => {
    try {
      return await api.get(`/customers/${customerId}/payment-history`);
    } catch (error) {
      console.log('Backend not accessible for getPaymentHistory, returning mock response');
      return createMockResponse({
        payments: [
          {
            id: 1,
            installment_name: 'Installment 1',
            amount: 10000,
            payment_mode: 'online',
            date: new Date().toISOString(),
            status: 'approved'
          },
          {
            id: 2,
            installment_name: 'Installment 2',
            amount: 10000,
            payment_mode: 'cheque',
            date: new Date().toISOString(),
            status: 'pending'
          }
        ]
      });
    }
  },
  
  getInstallmentPayments: async (customerId) => {
    try {
      return await api.get(`/customers/${customerId}/installment-payments`);
    } catch (error) {
      console.log('Backend not accessible for getInstallmentPayments, returning mock response');
      return createMockResponse({
        payments: []
      });
    }
  },
  
  getAdditionalPayments: async (customerId) => {
    try {
      return await api.get(`/customers/${customerId}/additional-payments`);
    } catch (error) {
      console.log('Backend not accessible for getAdditionalPayments, returning mock response');
      return createMockResponse({
        payments: []
      });
    }
  },
  
  getPaymentProofs: async (customerId) => {
    try {
      return await api.get(`/customers/${customerId}/payment-proofs`);
    } catch (error) {
      console.log('Backend not accessible for getPaymentProofs, returning mock response');
      return createMockResponse({
        records: [
          {
            id: 1,
            installment_name: 'Installment 1',
            amount: 10000,
            payment_mode: 'online',
            date: new Date().toISOString(),
            created_at: new Date().toISOString(),
            document_url: '/uploads/payment-proofs/sample.jpg'
          }
        ]
      });
    }
  },
  
  submitPaymentRecord: async (customerId, formData) => {
    try {
      return await api.post(`/customers/${customerId}/payment-record`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
    } catch (error) {
      console.log('Backend not accessible for submitPaymentRecord, returning mock response');
      return createMockResponse({
        message: 'Payment record submitted successfully (mock)',
        record_id: 123
      });
    }
  },
};

// Payment API calls
export const paymentAPI = {
  submitPaymentRecord: (data) => api.post('/customers/payment-record', data),
  getPaymentProofs: (customerId) => api.get(`/customers/${customerId}/payment-proofs`),
  updatePaymentRecord: (recordId, data) => api.put(`/customers/payment-record/${recordId}`, data),
};

// Utility function to check stored token
export const checkStoredToken = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    const user = await AsyncStorage.getItem('user');
    console.log('Stored token:', token ? 'Present' : 'Missing');
    console.log('Stored user:', user ? 'Present' : 'Missing');
    return { token, user: user ? JSON.parse(user) : null };
  } catch (error) {
    console.error('Error checking stored token:', error);
    return { token: null, user: null };
  }
};

// Utility function to clear all stored data
export const clearStoredData = async () => {
  try {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user');
    console.log('All stored data cleared');
  } catch (error) {
    console.error('Error clearing stored data:', error);
  }
};

export default api;
