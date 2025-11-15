import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { format, differenceInMinutes } from 'date-fns'
import { appointmentService } from '../services/apiService'

export default function TelemedicineMock() {
  const { appointment_id } = useParams()
  const [appointment, setAppointment] = useState(null)
  const [timeUntil, setTimeUntil] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAppointment()
  }, [appointment_id])

  useEffect(() => {
    if (appointment && appointment.slot) {
      const interval = setInterval(() => {
        const now = new Date()
        const appointmentTime = new Date(appointment.slot.start_ts)
        const diff = differenceInMinutes(appointmentTime, now)
        setTimeUntil(diff)
      }, 1000)
      return () => clearInterval(interval)
    }
  }, [appointment])

  const fetchAppointment = async () => {
    try {
      const data = await appointmentService.getAppointmentDetails(parseInt(appointment_id))
      setAppointment(data)
    } catch (error) {
      console.error('Error fetching appointment:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <p className="text-gray-600">Loading...</p>
    </div>
  }

  if (!appointment) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <p className="text-gray-600">Appointment not found</p>
    </div>
  }

  const appointmentTime = appointment.slot ? new Date(appointment.slot.start_ts) : null

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold text-gray-800">Telemedicine Consultation</h1>
          <p className="text-gray-600">Appointment ID: {appointment_id}</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-white rounded-lg shadow-md p-8">
          {appointmentTime && (
            <div className="mb-6 text-center">
              <p className="text-lg text-gray-600 mb-2">Appointment Time</p>
              <p className="text-2xl font-semibold">
                {format(appointmentTime, 'MMMM dd, yyyy h:mm a')}
              </p>
              {timeUntil !== null && (
                <p className="text-sm text-gray-500 mt-2">
                  {timeUntil > 0 
                    ? `${timeUntil} minutes until appointment`
                    : timeUntil === 0
                    ? 'Appointment time!'
                    : `Appointment was ${Math.abs(timeUntil)} minutes ago`
                  }
                </p>
              )}
            </div>
          )}

          <div className="bg-gray-200 rounded-lg aspect-video mb-6 flex items-center justify-center">
            <div className="text-center">
              <div className="w-32 h-32 bg-gray-400 rounded-full mx-auto mb-4 flex items-center justify-center">
                <svg className="w-16 h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <p className="text-gray-600">Video call will start here</p>
              <p className="text-sm text-gray-500 mt-2">Mock telemedicine interface</p>
            </div>
          </div>

          <div className="space-y-4">
            <button className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold text-lg">
              Join Video Call
            </button>
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="font-semibold text-blue-800 mb-2">Meeting Information</p>
              <p className="text-sm text-blue-700">
                Meeting Link: <span className="font-mono">https://meet.example.com/{appointment_id}</span>
              </p>
              <p className="text-sm text-blue-700 mt-2">
                This is a mock telemedicine interface. In a production environment, this would connect to a real video conferencing service.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300">
                Mute Audio
              </button>
              <button className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300">
                Turn Off Video
              </button>
              <button className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300">
                Share Screen
              </button>
              <button className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">
                End Call
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

