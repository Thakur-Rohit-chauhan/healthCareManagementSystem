import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { appointmentService, slotService } from '../services/apiService'
import CalendarView from '../components/CalendarView'

export default function ReschedulePage() {
  const { appointment_id } = useParams()
  const navigate = useNavigate()
  const [appointment, setAppointment] = useState(null)
  const [slots, setSlots] = useState([])
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [selectedSlot, setSelectedSlot] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchAppointment()
  }, [appointment_id])

  useEffect(() => {
    if (appointment) {
      fetchSlots()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointment?.doctor_id, selectedDate])

  const fetchAppointment = async () => {
    try {
      setError(null)
      const data = await appointmentService.getAppointmentDetails(parseInt(appointment_id))
      setAppointment(data)
      // Set initial date to the appointment's date if available
      if (data.slot && data.slot.start_ts) {
        setSelectedDate(new Date(data.slot.start_ts))
      }
    } catch (error) {
      console.error('Error fetching appointment:', error)
      setError(error.response?.data?.detail || 'Failed to load appointment details')
    } finally {
      setLoading(false)
    }
  }

  const fetchSlots = async () => {
    if (!appointment) return
    try {
      // Fetch slots for the week starting from selectedDate
      const weekStart = new Date(selectedDate)
      weekStart.setDate(weekStart.getDate() - weekStart.getDay()) // Start of week (Sunday)
      
      const slotsPromises = []
      for (let i = 0; i < 7; i++) {
        const date = new Date(weekStart)
        date.setDate(date.getDate() + i)
        const dateStr = format(date, 'yyyy-MM-dd')
        slotsPromises.push(slotService.getSlotsByDate(appointment.doctor_id, dateStr))
      }
      
      const weekSlots = await Promise.all(slotsPromises)
      const allSlots = weekSlots.flat()
      
      // Filter out the current slot and only show free slots
      const availableSlots = allSlots.filter(slot => 
        slot.id !== appointment.slot_id && slot.status === 'free'
      )
      setSlots(availableSlots)
    } catch (error) {
      console.error('Error fetching slots:', error)
      setSlots([])
    }
  }

  const handleSlotClick = (slot) => {
    if (slot.status === 'free') {
      setSelectedSlot(slot)
    }
  }

  const handleRescheduleConfirm = async () => {
    if (!selectedSlot) {
      alert('Please select a slot first')
      return
    }
    try {
      await appointmentService.reschedule({
        appointment_id: parseInt(appointment_id),
        new_slot_id: selectedSlot.id
      })
      alert('Appointment rescheduled successfully!')
      navigate(`/patient/${appointment.patient_id}/appointments`)
    } catch (error) {
      console.error('Error rescheduling appointment:', error)
      const errorMessage = error.response?.data?.detail || error.message || 'Failed to reschedule appointment. Please try again.'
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
          onClick={() => navigate(-1)}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Go Back
        </button>
      </div>
    </div>
  }

  if (!appointment) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <p className="text-gray-600 mb-4">Appointment not found</p>
        <button
          onClick={() => navigate(-1)}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Go Back
        </button>
      </div>
    </div>
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold text-gray-800">Reschedule Appointment</h1>
          <p className="text-gray-600">Select a new time slot for your appointment</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Current Appointment Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600">Appointment ID</p>
              <p className="font-medium">{appointment.id}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Doctor ID</p>
              <p className="font-medium">{appointment.doctor_id}</p>
            </div>
            {appointment.slot && appointment.slot.start_ts && (
              <div>
                <p className="text-sm text-gray-600">Current Date & Time</p>
                <p className="font-medium">
                  {format(parseISO(appointment.slot.start_ts), 'MMMM dd, yyyy h:mm a')}
                </p>
              </div>
            )}
            <div>
              <p className="text-sm text-gray-600">Status</p>
              <p className="font-medium capitalize">{appointment.status}</p>
            </div>
          </div>
        </div>

        <CalendarView
          slots={slots}
          doctorId={appointment.doctor_id}
          onSlotClick={handleSlotClick}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
        />
      </div>

      {selectedSlot && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t shadow-lg p-4 z-50">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
            <div>
              <p className="font-semibold text-lg">Selected New Slot</p>
              <p className="text-gray-600">
                {selectedSlot.start_ts ? format(parseISO(selectedSlot.start_ts), 'MMMM dd, yyyy h:mm a') : 'N/A'}
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setSelectedSlot(null)}
                className="px-6 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
              >
                Clear Selection
              </button>
              <button
                onClick={handleRescheduleConfirm}
                className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Confirm Reschedule
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

