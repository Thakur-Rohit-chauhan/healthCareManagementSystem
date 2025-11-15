import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { doctorService, slotService, appointmentService } from '../services/apiService'
import CalendarView from '../components/CalendarView'
import BookingModal from '../components/BookingModal'

export default function DoctorProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [doctor, setDoctor] = useState(null)
  const [slots, setSlots] = useState([])
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [selectedSlot, setSelectedSlot] = useState(null)
  const [showBookingModal, setShowBookingModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchDoctorProfile()
  }, [id])

  useEffect(() => {
    if (doctor) {
      console.log('Doctor state updated:', doctor)
      console.log('Feedbacks in state:', doctor.feedbacks)
      fetchSlots()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctor?.id, selectedDate])

  useEffect(() => {
    if (doctor) {
      console.log('Doctor object changed:', doctor)
      console.log('Feedbacks:', doctor.feedbacks, 'Type:', typeof doctor.feedbacks, 'Is Array:', Array.isArray(doctor.feedbacks))
    }
  }, [doctor])

  const fetchDoctorProfile = async () => {
    try {
      setError(null)
      const data = await doctorService.getDoctorProfile(parseInt(id))
      console.log('Doctor profile data:', data)
      console.log('Feedbacks:', data.feedbacks)
      setDoctor(data)
    } catch (error) {
      console.error('Error fetching doctor profile:', error)
      setError(error.response?.data?.detail || 'Failed to load doctor profile')
      if (error.response?.status === 404) {
        setTimeout(() => navigate('/doctors'), 2000)
      }
    } finally {
      setLoading(false)
    }
  }

  const fetchSlots = async () => {
    if (!doctor) return
    try {
      // Fetch slots for the next 7 days only (1-week constraint)
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const maxDate = new Date(today)
      maxDate.setDate(maxDate.getDate() + 7)
      
      const slotsPromises = []
      for (let i = 0; i < 7; i++) {
        const date = new Date(today)
        date.setDate(date.getDate() + i)
        const dateStr = format(date, 'yyyy-MM-dd')
        try {
          const daySlots = await slotService.getSlotsByDate(parseInt(id), dateStr)
          slotsPromises.push(...daySlots)
        } catch (err) {
          console.error(`Error fetching slots for ${dateStr}:`, err)
        }
      }
      
      // Filter out slots in the past
      const now = new Date()
      const validSlots = slotsPromises.filter(slot => {
        if (!slot.start_ts) return false
        const slotDate = parseISO(slot.start_ts)
        return slotDate >= now && slotDate <= maxDate
      })
      setSlots(validSlots)
    } catch (error) {
      console.error('Error fetching slots:', error)
      setSlots([])
    }
  }

  const handleSlotClick = (slot) => {
    if (slot.status === 'free') {
      setSelectedSlot(slot)
      setShowBookingModal(true)
    }
  }

  const handleBookingConfirm = async (bookingData) => {
    try {
      if (bookingData.is_emergency) {
        await appointmentService.bookEmergency({
          doctor_id: bookingData.doctor_id,
          patient_id: bookingData.patient_id,
          reason: bookingData.reason
        })
      } else {
        await appointmentService.bookAppointment(bookingData)
      }
      alert('Appointment booked successfully!')
      setShowBookingModal(false)
      setSelectedSlot(null)
      // Refresh slots and doctor profile
      await fetchSlots()
      await fetchDoctorProfile()
    } catch (error) {
      console.error('Error booking appointment:', error)
      const errorMessage = error.response?.data?.detail || error.message || 'Failed to book appointment. Please try again.'
      alert(errorMessage)
    }
  }

  const handleEmergencyBooking = () => {
    setSelectedSlot(null)
    setShowBookingModal(true)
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
          onClick={() => navigate('/doctors')}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Back to Doctors
        </button>
      </div>
    </div>
  }

  if (!doctor && !loading) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <p className="text-gray-600 mb-4">Doctor not found</p>
        <button
          onClick={() => navigate('/doctors')}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Back to Doctors
        </button>
      </div>
    </div>
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <Link
            to="/doctors"
            className="text-blue-600 hover:text-blue-800 font-medium mb-4 inline-block"
          >
            ← Back to Doctors
          </Link>
          <h1 className="text-3xl font-bold text-gray-800">{doctor.name}</h1>
          <p className="text-blue-600 text-lg">{doctor.specialty}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">
              <h2 className="text-xl font-semibold mb-4">Doctor Information</h2>
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-gray-600">Specialty</p>
                  <p className="font-medium">{doctor.specialty}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Location</p>
                  <p className="font-medium">{doctor.city}</p>
                  <p className="text-sm text-gray-500">{doctor.clinic_address}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Experience</p>
                  <p className="font-medium">{doctor.experience_years} years</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Rating</p>
                  <div className="flex items-center gap-1">
                    <span className="text-yellow-400 text-xl">★</span>
                    <span className="font-semibold">{doctor.rating_average.toFixed(1)}</span>
                    <span className="text-gray-500 text-sm">({doctor.rating_count} reviews)</span>
                  </div>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Consultation Duration</p>
                  <p className="font-medium">{doctor.avg_consult_minutes} minutes</p>
                </div>
              </div>
              {doctor.bio && (
                <div className="mt-4 pt-4 border-t">
                  <p className="text-sm text-gray-600 mb-2">About</p>
                  <p className="text-gray-700">{doctor.bio}</p>
                </div>
              )}
            </div>

            <button
              onClick={handleEmergencyBooking}
              className="w-full px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold"
            >
              Book Emergency Appointment
            </button>
          </div>

          <div className="lg:col-span-2">
            <CalendarView
              slots={slots}
              doctorId={doctor.id}
              onSlotClick={handleSlotClick}
            />
          </div>
        </div>

        {/* Reviews Section - Always show, even if empty */}
        <div className="mt-8 bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Patient Reviews</h2>
            {doctor.feedbacks && Array.isArray(doctor.feedbacks) && doctor.feedbacks.length > 0 && (
              <span className="text-sm text-gray-500">
                {doctor.feedbacks.length} {doctor.feedbacks.length === 1 ? 'review' : 'reviews'}
              </span>
            )}
          </div>
          
          {(() => {
            const feedbacks = doctor?.feedbacks || []
            const hasFeedbacks = Array.isArray(feedbacks) && feedbacks.length > 0
            
            if (!hasFeedbacks) {
              return (
                <div className="text-center py-8">
                  <p className="text-gray-500">No reviews yet. Be the first to review this doctor!</p>
                </div>
              )
            }
            
            return (
              <div className="space-y-6">
                {feedbacks.map(feedback => (
                <div key={feedback.id} className="border-b border-gray-200 pb-6 last:border-0 last:pb-0">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="flex items-center gap-1">
                          {[...Array(5)].map((_, i) => (
                            <span
                              key={i}
                              className={`text-lg ${
                                i < feedback.rating ? 'text-yellow-400' : 'text-gray-300'
                              }`}
                            >
                              ★
                            </span>
                          ))}
                        </div>
                        <span className="text-sm font-medium text-gray-700">
                          {feedback.rating}/5
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <span className="font-medium">
                          {feedback.patient_name || 'Anonymous Patient'}
                        </span>
                        <span>•</span>
                        <span>{format(parseISO(feedback.created_at), 'MMM dd, yyyy')}</span>
                      </div>
                    </div>
                  </div>
                  {feedback.comment && (
                    <p className="text-gray-700 leading-relaxed mt-2">
                      "{feedback.comment}"
                    </p>
                  )}
                </div>
                ))}
              </div>
            )
          })()}
        </div>
      </div>

      <BookingModal
        slot={selectedSlot}
        doctor={doctor}
        isOpen={showBookingModal}
        onClose={() => {
          setShowBookingModal(false)
          setSelectedSlot(null)
        }}
        onConfirm={handleBookingConfirm}
        isEmergency={!selectedSlot}
      />
    </div>
  )
}

