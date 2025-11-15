import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { appointmentService, feedbackService, patientService } from '../services/apiService'
import AppointmentCard from '../components/AppointmentCard'
import FeedbackForm from '../components/FeedbackForm'

export default function PatientAppointments() {
  const { patient_id } = useParams()
  const navigate = useNavigate()
  const [patient, setPatient] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedAppointment, setSelectedAppointment] = useState(null)
  const [showFeedbackForm, setShowFeedbackForm] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchPatientProfile()
  }, [patient_id])

  const fetchPatientProfile = async () => {
    try {
      setError(null)
      setLoading(true)
      
      // Fetch patient profile and appointments in parallel
      const [patientData, appointmentsData] = await Promise.all([
        patientService.getPatientProfile(parseInt(patient_id)),
        appointmentService.getPatientAppointments(parseInt(patient_id))
      ])
      
      setPatient(patientData)
      setAppointments(appointmentsData || [])
    } catch (error) {
      console.error('Error fetching patient profile:', error)
      setError(error.response?.data?.detail || 'Failed to load patient profile')
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = async (appointmentId) => {
    if (window.confirm('Are you sure you want to cancel this appointment?')) {
      try {
        await appointmentService.cancel({ appointment_id: appointmentId })
        alert('Appointment cancelled successfully')
        fetchPatientProfile() // Refresh patient data
      } catch (error) {
        console.error('Error cancelling appointment:', error)
        alert('Failed to cancel appointment')
      }
    }
  }

  const handleReschedule = (appointmentId) => {
    navigate(`/reschedule/${appointmentId}`)
  }

  const handleFeedback = (appointment) => {
    setSelectedAppointment(appointment)
    setShowFeedbackForm(true)
  }

  const handleFeedbackSubmit = async (feedbackData) => {
    try {
      await feedbackService.submitFeedback(feedbackData)
      alert('Feedback submitted successfully!')
      setShowFeedbackForm(false)
      setSelectedAppointment(null)
      fetchPatientProfile() // Refresh patient data
    } catch (error) {
      console.error('Error submitting feedback:', error)
      const errorMessage = error.response?.data?.detail || 'Failed to submit feedback'
      alert(errorMessage)
    }
  }

  if (loading) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <p className="text-gray-600">Loading...</p>
    </div>
  }

  if (error) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <p className="text-red-600 mb-4">{error}</p>
        <button
          onClick={() => navigate('/patients')}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Back to Patients
        </button>
      </div>
    </div>
  }

  if (!patient) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <p className="text-gray-600 mb-4">Patient not found</p>
        <button
          onClick={() => navigate('/patients')}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Back to Patients
        </button>
      </div>
    </div>
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <Link
            to="/"
            className="text-blue-600 hover:text-blue-800 font-medium mb-4 inline-block"
          >
            ← Back to Home
          </Link>
          <h1 className="text-3xl font-bold text-gray-800">{patient.name}'s Appointments</h1>
          <p className="text-gray-600">Patient ID: {patient_id}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Book Appointment Button */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/doctors')}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold shadow-md"
          >
            + Book New Appointment
          </button>
        </div>

        {/* Patient Information Card */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Patient Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600">Name</p>
              <p className="font-medium">{patient.name}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Email</p>
              <p className="font-medium">{patient.email}</p>
            </div>
            {patient.phone && (
              <div>
                <p className="text-sm text-gray-600">Phone</p>
                <p className="font-medium">{patient.phone}</p>
              </div>
            )}
            {patient.city && (
              <div>
                <p className="text-sm text-gray-600">City</p>
                <p className="font-medium">{patient.city}</p>
              </div>
            )}
            {patient.date_of_birth && (
              <div>
                <p className="text-sm text-gray-600">Date of Birth</p>
                <p className="font-medium">{format(parseISO(patient.date_of_birth), 'MMM dd, yyyy')}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-gray-600">Member Since</p>
              <p className="font-medium">{format(parseISO(patient.created_at), 'MMM dd, yyyy')}</p>
            </div>
          </div>
        </div>

        {/* Appointments List */}
        <div className="mb-6">
          <h2 className="text-2xl font-semibold mb-4">Appointments</h2>
        </div>
        {appointments.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow-md">
            <p className="text-gray-600">No appointments found.</p>
          </div>
        ) : (
          <div>
            {/* Group appointments by classification */}
            {(() => {
              const upcoming = appointments.filter(apt => apt.classification === 'upcoming')
              const expired = appointments.filter(apt => apt.classification === 'expired')
              const unknown = appointments.filter(apt => !apt.classification || apt.classification === 'unknown')
              
              return (
                <>
                  {/* Upcoming Appointments */}
                  {upcoming.length > 0 && (
                    <div className="mb-8">
                      <div className="flex items-center gap-2 mb-4">
                        <h3 className="text-xl font-semibold text-gray-800">⏰ Upcoming Appointments</h3>
                        <span className="px-2 py-1 bg-blue-100 text-blue-700 text-sm rounded-full">
                          {upcoming.length}
                        </span>
                      </div>
                      <div className="space-y-4">
                        {upcoming.map(appointment => (
                          <AppointmentCard
                            key={appointment.id}
                            appointment={appointment}
                            onCancel={handleCancel}
                            onReschedule={handleReschedule}
                            onFeedback={handleFeedback}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {/* Expired Appointments */}
                  {expired.length > 0 && (
                    <div className="mb-8">
                      <div className="flex items-center gap-2 mb-4">
                        <h3 className="text-xl font-semibold text-gray-800">✓ Past Appointments</h3>
                        <span className="px-2 py-1 bg-gray-100 text-gray-700 text-sm rounded-full">
                          {expired.length}
                        </span>
                      </div>
                      <div className="space-y-4">
                        {expired.map(appointment => (
                          <AppointmentCard
                            key={appointment.id}
                            appointment={appointment}
                            onCancel={handleCancel}
                            onReschedule={handleReschedule}
                            onFeedback={handleFeedback}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {/* Unknown/Other Appointments */}
                  {unknown.length > 0 && (
                    <div className="mb-8">
                      <div className="flex items-center gap-2 mb-4">
                        <h3 className="text-xl font-semibold text-gray-800">Other Appointments</h3>
                        <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-sm rounded-full">
                          {unknown.length}
                        </span>
                      </div>
                      <div className="space-y-4">
                        {unknown.map(appointment => (
                          <AppointmentCard
                            key={appointment.id}
                            appointment={appointment}
                            onCancel={handleCancel}
                            onReschedule={handleReschedule}
                            onFeedback={handleFeedback}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )
            })()}
          </div>
        )}
      </div>

      {showFeedbackForm && selectedAppointment && (
        <FeedbackForm
          appointment={selectedAppointment}
          onSubmit={handleFeedbackSubmit}
          onCancel={() => {
            setShowFeedbackForm(false)
            setSelectedAppointment(null)
          }}
        />
      )}
    </div>
  )
}

