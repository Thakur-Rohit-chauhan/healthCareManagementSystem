import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

export const doctorService = {
  searchDoctors: async (params) => {
    const response = await apiClient.get('/doctors', { params })
    return response.data
  },
  
  getDoctorProfile: async (doctorId) => {
    const response = await apiClient.get(`/doctors/${doctorId}`)
    return response.data
  },
  
  registerDoctor: async (data) => {
    const response = await apiClient.post('/doctors', data)
    return response.data
  },
  
  updateDoctor: async (doctorId, data) => {
    const response = await apiClient.put(`/doctors/${doctorId}`, data)
    return response.data
  },
  
  getDoctorAppointments: async (doctorId) => {
    const response = await apiClient.get(`/doctors/${doctorId}/appointments`)
    return response.data
  },
}

export const slotService = {
  getSlotsByDate: async (doctorId, date) => {
    const response = await apiClient.get(`/doctors/${doctorId}/slots`, {
      params: { date },
    })
    return response.data
  },
  
  createSlot: async (slotData) => {
    const response = await apiClient.post('/slots', slotData)
    return response.data
  },
  
  deleteSlot: async (slotId) => {
    const response = await apiClient.delete(`/slots/${slotId}`)
    return response.data
  },
}

export const appointmentService = {
  bookAppointment: async (data) => {
    const response = await apiClient.post('/book', data)
    return response.data
  },
  
  bookEmergency: async (data) => {
    const response = await apiClient.post('/book/emergency', data)
    return response.data
  },
  
  reschedule: async (data) => {
    const response = await apiClient.post('/reschedule', data)
    return response.data
  },
  
  cancel: async (data) => {
    const response = await apiClient.post('/cancel', data)
    return response.data
  },
  
  getPatientAppointments: async (patientId) => {
    const response = await apiClient.get('/appointments', {
      params: { patient_id: patientId },
    })
    return response.data
  },
  
  getAppointmentDetails: async (appointmentId) => {
    const response = await apiClient.get(`/appointment/${appointmentId}`)
    return response.data
  },
}

export const feedbackService = {
  submitFeedback: async (data) => {
    const response = await apiClient.post('/feedback', data)
    return response.data
  },
  
  getDoctorFeedback: async (doctorId) => {
    const response = await apiClient.get(`/doctor/${doctorId}/feedback`)
    return response.data
  },
  
  getAppointmentFeedback: async (appointmentId) => {
    const response = await apiClient.get(`/appointment/${appointmentId}/feedback`)
    return response.data
  },
  
  getPatientFeedbackHistory: async (patientId) => {
    const response = await apiClient.get(`/patient/${patientId}/feedback`)
    return response.data
  },
  
  checkFeedbackExists: async (appointmentId) => {
    const response = await apiClient.get(`/appointment/${appointmentId}/feedback/exists`)
    return response.data
  },
}

export const patientService = {
  createPatient: async (data) => {
    const response = await apiClient.post('/patients', data)
    return response.data
  },
  
  getPatientProfile: async (patientId) => {
    const response = await apiClient.get(`/patients/${patientId}`)
    return response.data
  },
  
  getAllPatients: async (params = {}) => {
    const response = await apiClient.get('/patients', { params })
    return response.data
  },
  
  updatePatient: async (patientId, data) => {
    const response = await apiClient.put(`/patients/${patientId}`, data)
    return response.data
  },
}

export const adminService = {
  getPendingDoctors: async (token) => {
    // Direct access - no authentication required
    const response = await apiClient.get('/admin/pending-doctors', {
      headers: token && token !== 'direct-access' ? {
        'Authorization': `Bearer ${token}`
      } : {}
    })
    return response.data
  },
  
  approveDoctor: async (token, data) => {
    // Direct access - no authentication required
    const response = await apiClient.post('/admin/approve-doctor', data, {
      headers: token && token !== 'direct-access' ? {
        'Authorization': `Bearer ${token}`
      } : {}
    })
    return response.data
  },
  
  getAllDoctors: async (token, statusFilter = 'all') => {
    // Direct access - no authentication required
    const response = await apiClient.get('/admin/all-doctors', {
      params: { status_filter: statusFilter },
      headers: token && token !== 'direct-access' ? {
        'Authorization': `Bearer ${token}`
      } : {}
    })
    return response.data
  },
  
  getStatistics: async () => {
    const response = await apiClient.get('/admin/statistics')
    return response.data
  },
}

export default apiClient

