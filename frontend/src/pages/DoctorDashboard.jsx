import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { format, parseISO, addDays, startOfDay, isAfter, isBefore } from 'date-fns'
import { doctorService, slotService, feedbackService } from '../services/apiService'

// Import SlotCreate schema type for TypeScript-like validation

export default function DoctorDashboard() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [doctor, setDoctor] = useState(null)
  const [slots, setSlots] = useState([])
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [showSlotForm, setShowSlotForm] = useState(false)
  const [selectedAppointment, setSelectedAppointment] = useState(null)
  const [doctorForm, setDoctorForm] = useState({})
  const [slotForm, setSlotForm] = useState({
    date: '',
    start_time: '09:00',
    end_time: '17:00',
    duration: 30
  })
  const [selectedSlots, setSelectedSlots] = useState(new Set())
  const [currentWeekStart, setCurrentWeekStart] = useState(startOfDay(new Date()))
  const [error, setError] = useState(null)

  // Calculate 1-week window
  const today = startOfDay(new Date())
  const maxDate = addDays(today, 7)
  const minDate = today

  useEffect(() => {
    fetchDoctorProfile()
    fetchSlots()
    fetchAppointments()
  }, [id])

  // Reset selected slots when modal opens/closes
  useEffect(() => {
    if (!showSlotForm) {
      setSelectedSlots(new Set())
      setCurrentWeekStart(startOfDay(new Date()))
    }
  }, [showSlotForm])

  const fetchDoctorProfile = async () => {
    try {
      setError(null)
      setLoading(true)
      const data = await doctorService.getDoctorProfile(parseInt(id))
      setDoctor(data)
      setDoctorForm({
        name: data.name,
        email: data.email || '',
        specialty: data.specialty,
        disease_keywords: data.disease_keywords || '',
        city: data.city,
        clinic_address: data.clinic_address,
        avg_consult_minutes: data.avg_consult_minutes,
        bio: data.bio || '',
        experience_years: data.experience_years
      })
    } catch (error) {
      console.error('Error fetching doctor profile:', error)
      setError(error.response?.data?.detail || 'Failed to load doctor profile')
    } finally {
      setLoading(false)
    }
  }

  const fetchSlots = async () => {
    try {
      // Fetch slots for the next 7 days
      const slotsPromises = []
      for (let i = 0; i < 7; i++) {
        const date = addDays(today, i)
        const dateStr = format(date, 'yyyy-MM-dd')
        try {
          const daySlots = await slotService.getSlotsByDate(parseInt(id), dateStr)
          slotsPromises.push(...daySlots)
        } catch (err) {
          console.error(`Error fetching slots for ${dateStr}:`, err)
        }
      }
      setSlots(slotsPromises)
    } catch (error) {
      console.error('Error fetching slots:', error)
    }
  }

  const fetchAppointments = async () => {
    try {
      const data = await doctorService.getDoctorAppointments(parseInt(id))
      setAppointments(data)
    } catch (error) {
      console.error('Error fetching appointments:', error)
    }
  }

  const handleUpdateProfile = async (e) => {
    e.preventDefault()
    try {
      await doctorService.updateDoctor(parseInt(id), doctorForm)
      alert('Profile updated successfully!')
      setEditing(false)
      await fetchDoctorProfile()
    } catch (error) {
      console.error('Error updating profile:', error)
      alert(error.response?.data?.detail || 'Failed to update profile')
    }
  }

  // Generate time slots based on consultation duration
  const generateTimeSlots = (startHour = 8, endHour = 17) => {
    const slots = []
    const duration = doctor?.avg_consult_minutes || 30
    
    for (let hour = startHour; hour < endHour; hour++) {
      for (let minute = 0; minute < 60; minute += duration) {
        if (hour === endHour - 1 && minute + duration > 60) break
        const timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
        slots.push(timeStr)
      }
    }
    return slots
  }

  // Get week days
  const getWeekDays = () => {
    const days = []
    for (let i = 0; i < 7; i++) {
      const date = addDays(currentWeekStart, i)
      days.push(date)
    }
    return days
  }

  // Generate slot key for tracking
  const getSlotKey = (date, time) => {
    return `${format(date, 'yyyy-MM-dd')}_${time}`
  }

  // Toggle slot selection
  const toggleSlotSelection = (date, time) => {
    const key = getSlotKey(date, time)
    const newSelected = new Set(selectedSlots)
    if (newSelected.has(key)) {
      newSelected.delete(key)
    } else {
      newSelected.add(key)
    }
    setSelectedSlots(newSelected)
  }

  // Check if slot already exists - improved duplicate detection
  const isSlotExisting = (date, time) => {
    const dateStr = format(date, 'yyyy-MM-dd')
    const [hour, minute] = time.split(':').map(Number)
    
    return slots.some(slot => {
      const slotDate = new Date(slot.start_ts)
      const slotDateStr = format(slotDate, 'yyyy-MM-dd')
      const slotHour = slotDate.getHours()
      const slotMinute = slotDate.getMinutes()
      
      // Check both date and exact time match
      return slotDateStr === dateStr && slotHour === hour && slotMinute === minute
    })
  }

  // Check if date is in the past or beyond 7 days
  const isDateValid = (date) => {
    const dateOnly = startOfDay(date)
    return !isBefore(dateOnly, minDate) && !isAfter(dateOnly, maxDate)
  }

  const handleCreateSlots = async () => {
    try {
      if (selectedSlots.size === 0) {
        alert('Please select at least one slot to create')
        return
      }

      const slotsToCreate = []
      const weekDays = getWeekDays()
      const timeSlots = generateTimeSlots()

      selectedSlots.forEach(key => {
        const [dateStr, time] = key.split('_')
        const [hour, minute] = time.split(':').map(Number)
        
        // Create date in local timezone
        const date = new Date(dateStr + 'T00:00:00')
        const startDateTime = new Date(date)
        startDateTime.setHours(hour, minute, 0, 0)
        
        const duration = doctor?.avg_consult_minutes || 30
        const endDateTime = new Date(startDateTime.getTime() + duration * 60000)

        // Double-check this slot doesn't already exist before adding
        const slotDateStr = format(startDateTime, 'yyyy-MM-dd')
        const slotHour = startDateTime.getHours()
        const slotMinute = startDateTime.getMinutes()
        
        // Verify it's not already in our existing slots
        const alreadyExists = slots.some(slot => {
          const existingDate = new Date(slot.start_ts)
          const existingDateStr = format(existingDate, 'yyyy-MM-dd')
          const existingHour = existingDate.getHours()
          const existingMinute = existingDate.getMinutes()
          return existingDateStr === slotDateStr && existingHour === slotHour && existingMinute === slotMinute
        })
        
        if (!alreadyExists) {
          slotsToCreate.push({
            doctor_id: parseInt(id),
            start_ts: startDateTime.toISOString(),
            end_ts: endDateTime.toISOString(),
            status: 'free'
          })
        }
      })

      if (slotsToCreate.length === 0) {
        alert('No valid slots to create')
        return
      }

      // Check for existing slots - improved duplicate detection with exact time matching
      const existingSlotsSet = new Set()
      for (const slot of slots) {
        const slotDate = new Date(slot.start_ts)
        const slotDateStr = format(slotDate, 'yyyy-MM-dd')
        const slotHour = slotDate.getHours()
        const slotMinute = slotDate.getMinutes()
        // Create a unique key: date_hour_minute
        const slotKey = `${slotDateStr}_${slotHour.toString().padStart(2, '0')}:${slotMinute.toString().padStart(2, '0')}`
        existingSlotsSet.add(slotKey)
      }

      // Filter out existing slots - check exact time match
      const newSlotsToCreate = slotsToCreate.filter(slot => {
        const slotDate = new Date(slot.start_ts)
        const slotDateStr = format(slotDate, 'yyyy-MM-dd')
        const slotHour = slotDate.getHours()
        const slotMinute = slotDate.getMinutes()
        const slotKey = `${slotDateStr}_${slotHour.toString().padStart(2, '0')}:${slotMinute.toString().padStart(2, '0')}`
        return !existingSlotsSet.has(slotKey)
      })

      if (newSlotsToCreate.length === 0) {
        alert('All selected slots already exist')
        setSelectedSlots(new Set())
        return
      }

      if (newSlotsToCreate.length < slotsToCreate.length) {
        const skipped = slotsToCreate.length - newSlotsToCreate.length
        if (!window.confirm(`${skipped} slot(s) already exist and will be skipped. Create ${newSlotsToCreate.length} new slot(s)?`)) {
          return
        }
      }

      // Create slots - with better error handling for duplicates
      let successCount = 0
      let errorCount = 0
      const duplicateErrors = []
      
      for (const slotData of newSlotsToCreate) {
        try {
          await slotService.createSlot(slotData)
          successCount++
        } catch (err) {
          const errorMsg = err.response?.data?.detail || err.message || 'Unknown error'
          // Check if it's a duplicate error
          if (errorMsg.includes('already exists') || errorMsg.includes('duplicate')) {
            duplicateErrors.push(errorMsg)
          } else {
            console.error('Error creating slot:', err)
            errorCount++
          }
        }
      }
      
      // If there were duplicate errors, it means our frontend check missed some
      // This shouldn't happen, but handle it gracefully
      if (duplicateErrors.length > 0) {
        console.warn('Some slots were duplicates (backend prevented):', duplicateErrors.length)
      }

      if (errorCount > 0) {
        alert(`Created ${successCount} slots. ${errorCount} slots failed.`)
      } else {
        alert(`Created ${successCount} slot(s) successfully!`)
      }
      
      setShowSlotForm(false)
      setSelectedSlots(new Set())
      await fetchSlots()
      await fetchAppointments()
    } catch (error) {
      console.error('Error creating slots:', error)
      alert(error.response?.data?.detail || error.message || 'Failed to create slots')
    }
  }

  const handleDeleteSlot = async (slotId) => {
    if (!window.confirm('Are you sure you want to delete this slot?')) {
      return
    }
    try {
      await slotService.deleteSlot(slotId)
      alert('Slot deleted successfully!')
           await fetchSlots()
           await fetchAppointments()
      await fetchAppointments()
    } catch (error) {
      console.error('Error deleting slot:', error)
      alert(error.response?.data?.detail || 'Failed to delete slot')
    }
  }


  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-600">Loading...</p>
      </div>
    )
  }

  if (error || !doctor) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error || 'Doctor not found'}</p>
          <Link
            to="/"
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Back to Home
          </Link>
        </div>
      </div>
    )
  }

  // Group slots by date
  const slotsByDate = {}
  slots.forEach(slot => {
    const dateKey = format(parseISO(slot.start_ts), 'yyyy-MM-dd')
    if (!slotsByDate[dateKey]) {
      slotsByDate[dateKey] = []
    }
    slotsByDate[dateKey].push(slot)
  })

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm mb-6">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <Link
            to="/"
            className="text-blue-600 hover:text-blue-800 font-medium mb-4 inline-block"
          >
            ← Back to Home
          </Link>
          <h1 className="text-3xl font-bold text-gray-800">Doctor Dashboard</h1>
          <p className="text-gray-600">Dr. {doctor.name}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Profile Section */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-semibold text-gray-800">Profile</h2>
            {!editing && (
              <button
                onClick={() => setEditing(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Edit Profile
              </button>
            )}
          </div>

          {editing ? (
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                  <input
                    type="text"
                    value={doctorForm.name}
                    onChange={(e) => setDoctorForm({ ...doctorForm, name: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={doctorForm.email}
                    onChange={(e) => setDoctorForm({ ...doctorForm, email: e.target.value })}
                    required
                    placeholder="your.email@example.com"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Specialty</label>
                  <input
                    type="text"
                    value={doctorForm.specialty}
                    onChange={(e) => setDoctorForm({ ...doctorForm, specialty: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
                  <input
                    type="text"
                    value={doctorForm.city}
                    onChange={(e) => setDoctorForm({ ...doctorForm, city: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Clinic Address</label>
                  <input
                    type="text"
                    value={doctorForm.clinic_address}
                    onChange={(e) => setDoctorForm({ ...doctorForm, clinic_address: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Consultation Duration (minutes)</label>
                  <input
                    type="number"
                    value={doctorForm.avg_consult_minutes}
                    onChange={(e) => setDoctorForm({ ...doctorForm, avg_consult_minutes: parseInt(e.target.value) || 30 })}
                    min="15"
                    step="15"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Experience (years)</label>
                  <input
                    type="number"
                    value={doctorForm.experience_years}
                    onChange={(e) => setDoctorForm({ ...doctorForm, experience_years: parseInt(e.target.value) || 0 })}
                    min="0"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Disease Keywords</label>
                <input
                  type="text"
                  value={doctorForm.disease_keywords}
                  onChange={(e) => setDoctorForm({ ...doctorForm, disease_keywords: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Bio</label>
                <textarea
                  value={doctorForm.bio}
                  onChange={(e) => setDoctorForm({ ...doctorForm, bio: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="submit"
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false)
                    setDoctorForm({
                      name: doctor.name,
                      specialty: doctor.specialty,
                      disease_keywords: doctor.disease_keywords || '',
                      city: doctor.city,
                      clinic_address: doctor.clinic_address,
                      avg_consult_minutes: doctor.avg_consult_minutes,
                      bio: doctor.bio || '',
                      experience_years: doctor.experience_years
                    })
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">Name</p>
                <p className="font-medium">{doctor.name}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Specialty</p>
                <p className="font-medium">{doctor.specialty}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">City</p>
                <p className="font-medium">{doctor.city}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Clinic Address</p>
                <p className="font-medium">{doctor.clinic_address}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Consultation Duration</p>
                <p className="font-medium">{doctor.avg_consult_minutes} minutes</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Experience</p>
                <p className="font-medium">{doctor.experience_years} years</p>
              </div>
              {doctor.bio && (
                <div className="md:col-span-2">
                  <p className="text-sm text-gray-600">Bio</p>
                  <p className="font-medium">{doctor.bio}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Slots Management Section */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-semibold text-gray-800">Time Slots</h2>
            <button
              onClick={() => setShowSlotForm(true)}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
            >
              + Create Slots
            </button>
          </div>

          <div className="mb-4">
            <p className="text-sm text-gray-600">
              Slots can only be created for the next 7 days (from {format(today, 'MMM dd')} to {format(maxDate, 'MMM dd')})
            </p>
          </div>

          {/* Slots by Date */}
          {Object.keys(slotsByDate).length === 0 ? (
            <p className="text-gray-500 text-center py-8">No slots created yet</p>
          ) : (
            <div className="space-y-6">
              {Object.entries(slotsByDate)
                .sort()
                .map(([date, dateSlots]) => {
                  // Group slots by time
                  const slotsByTime = {}
                  dateSlots.forEach(slot => {
                    const timeKey = format(parseISO(slot.start_ts), 'h:mm a')
                    if (!slotsByTime[timeKey]) {
                      slotsByTime[timeKey] = []
                    }
                    slotsByTime[timeKey].push(slot)
                  })
                  
                  return (
                    <div key={date} className="border rounded-lg p-4 bg-gray-50">
                      <h3 className="font-semibold text-gray-800 mb-4 text-lg">
                        {format(parseISO(date), 'EEEE, MMMM dd, yyyy')}
                      </h3>
                      <div className="space-y-3">
                        {Object.entries(slotsByTime)
                          .sort((a, b) => {
                            // Sort by time - get first slot's time for comparison
                            const slotA = a[1][0]
                            const slotB = b[1][0]
                            if (!slotA || !slotB) return 0
                            const timeA = parseISO(slotA.start_ts)
                            const timeB = parseISO(slotB.start_ts)
                            return timeA - timeB
                          })
                          .map(([time, slots]) => (
                            <div key={time} className="bg-white rounded-md p-3 border border-gray-200">
                              <div className="flex items-center justify-between mb-2">
                                <span className="font-medium text-gray-700">{time}</span>
                                <span className="text-xs text-gray-500">
                                  {slots.length} slot{slots.length !== 1 ? 's' : ''}
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {slots.map(slot => {
                                  // Find appointment for this slot - check both slot_id and appointment_id
                                  const appointment = appointments.find(apt => 
                                    apt.slot_id === slot.id || apt.id === slot.appointment_id
                                  )
                                  const isBooked = slot.status === 'booked' || slot.status === 'emergency'
                                  
                                  return (
                                    <div
                                      key={slot.id}
                                      className={`px-3 py-1.5 rounded-md text-sm flex items-center gap-2 cursor-pointer transition-all ${
                                        slot.status === 'free'
                                          ? 'bg-green-50 text-green-700 border border-green-200 hover:bg-green-100'
                                          : slot.status === 'booked'
                                          ? 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
                                          : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                                      } ${isBooked ? 'hover:shadow-md' : ''}`}
                                      onClick={() => {
                                        if (isBooked && appointment) {
                                          setSelectedAppointment({ ...appointment, slot })
                                        }
                                      }}
                                      title={isBooked && appointment ? 'Click to view patient details' : ''}
                                    >
                                      <span className="text-xs font-medium">
                                        {slot.status === 'free' ? '✓ Free' : slot.status === 'booked' ? '● Booked' : '⚠ Emergency'}
                                      </span>
                                      {slot.status === 'free' && (
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation()
                                            handleDeleteSlot(slot.id)
                                          }}
                                          className="text-red-600 hover:text-red-800 text-xs font-medium ml-1"
                                          title="Delete slot"
                                        >
                                          ×
                                        </button>
                                      )}
                                      {isBooked && appointment && (
                                        <span className="text-xs opacity-75">
                                          👤 {appointment.patient?.name || 'Patient'}
                                        </span>
                                      )}
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )
                })}
            </div>
          )}
        </div>

        {/* Reviews & Feedback Section */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-semibold text-gray-800">Patient Reviews & Feedback</h2>
            {doctor.feedbacks && Array.isArray(doctor.feedbacks) && doctor.feedbacks.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">
                  {doctor.feedbacks.length} {doctor.feedbacks.length === 1 ? 'review' : 'reviews'}
                </span>
                <div className="flex items-center gap-1">
                  <span className="text-yellow-400 text-lg">★</span>
                  <span className="font-semibold text-gray-800">{doctor.rating_average.toFixed(1)}</span>
                  <span className="text-gray-500 text-sm">/5.0</span>
                </div>
              </div>
            )}
          </div>

          {!doctor.feedbacks || !Array.isArray(doctor.feedbacks) || doctor.feedbacks.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-gray-400 text-6xl mb-4">⭐</div>
              <p className="text-gray-600 text-lg mb-2">No reviews yet</p>
              <p className="text-gray-500 text-sm">Patient reviews will appear here once they submit feedback after appointments.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {doctor.feedbacks.map(feedback => (
                <div key={feedback.id} className="border border-gray-200 rounded-lg p-5 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="flex items-center gap-1">
                          {[...Array(5)].map((_, i) => (
                            <span
                              key={i}
                              className={`text-xl ${
                                i < feedback.rating ? 'text-yellow-400' : 'text-gray-300'
                              }`}
                            >
                              ★
                            </span>
                          ))}
                        </div>
                        <span className="text-base font-semibold text-gray-700">
                          {feedback.rating}/5
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
                        <span className="font-medium text-gray-800">
                          {feedback.patient_name || 'Anonymous Patient'}
                        </span>
                        <span>•</span>
                        <span>{format(parseISO(feedback.created_at), 'MMM dd, yyyy')}</span>
                        <span>•</span>
                        <span>{format(parseISO(feedback.created_at), 'h:mm a')}</span>
                      </div>
                      {feedback.comment && (
                        <div className="mt-3 p-3 bg-gray-50 rounded-md border-l-4 border-blue-500">
                          <p className="text-gray-700 leading-relaxed">
                            "{feedback.comment}"
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Patient Details Modal */}
      {selectedAppointment && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
          onClick={() => setSelectedAppointment(null)}
        >
          <div 
            className="bg-white rounded-xl shadow-xl p-6 max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-gray-800">
                {selectedAppointment.is_emergency ? '🚨 Emergency' : '📅'} Appointment Details
              </h2>
              <button
                onClick={() => setSelectedAppointment(null)}
                className="text-gray-500 hover:text-gray-700"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            {selectedAppointment.patient && (
              <div className="space-y-4">
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <h3 className="font-semibold text-gray-800 mb-3 text-lg">Patient Information</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-700">👤 Name:</span>
                      <span className="text-gray-900">{selectedAppointment.patient.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-700">🆔 Patient ID:</span>
                      <span className="text-gray-900">{selectedAppointment.patient.id}</span>
                    </div>
                    {selectedAppointment.patient.email && (
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-700">✉️ Email:</span>
                        <a 
                          href={`mailto:${selectedAppointment.patient.email}`}
                          className="text-blue-600 hover:text-blue-800 underline"
                        >
                          {selectedAppointment.patient.email}
                        </a>
                      </div>
                    )}
                    {selectedAppointment.patient.phone && (
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-700">📞 Phone:</span>
                        <a 
                          href={`tel:${selectedAppointment.patient.phone}`}
                          className="text-blue-600 hover:text-blue-800 underline"
                        >
                          {selectedAppointment.patient.phone}
                        </a>
                      </div>
                    )}
                    {selectedAppointment.patient.address && (
                      <div className="flex items-start gap-2">
                        <span className="font-medium text-gray-700">📍 Address:</span>
                        <span className="text-gray-900">{selectedAppointment.patient.address}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                  <h3 className="font-semibold text-gray-800 mb-3 text-lg">Appointment Details</h3>
                  <div className="space-y-2 text-sm">
                    {selectedAppointment.slot && (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-700">📅 Date:</span>
                          <span className="text-gray-900">
                            {format(parseISO(selectedAppointment.slot.start_ts), 'EEEE, MMMM dd, yyyy')}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-700">🕐 Time:</span>
                          <span className="text-gray-900">
                            {format(parseISO(selectedAppointment.slot.start_ts), 'h:mm a')} - {format(parseISO(selectedAppointment.slot.end_ts), 'h:mm a')}
                          </span>
                        </div>
                      </>
                    )}
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-700">📋 Status:</span>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        selectedAppointment.status === 'scheduled' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {selectedAppointment.status}
                      </span>
                    </div>
                    {selectedAppointment.is_emergency && (
                      <div className="bg-red-50 border border-red-200 rounded p-2 mt-2">
                        <span className="text-red-700 font-bold text-sm">🚨 EMERGENCY APPOINTMENT</span>
                      </div>
                    )}
                  </div>
                </div>

                {selectedAppointment.reason && (
                  <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                    <h3 className="font-semibold text-gray-800 mb-2 text-lg">Reason for Visit</h3>
                    <p className="text-gray-700 text-sm italic">
                      {selectedAppointment.reason}
                    </p>
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setSelectedAppointment(null)}
                    className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 font-semibold"
                  >
                    Close
                  </button>
                  {selectedAppointment.patient.email && (
                    <a
                      href={`mailto:${selectedAppointment.patient.email}`}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold text-center"
                    >
                      Email Patient
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Slots Modal - Calendar Grid View */}
      {showSlotForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl p-6 max-w-6xl w-full my-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-800">Create Time Slots</h2>
              <button
                onClick={() => {
                  setShowSlotForm(false)
                  setSelectedSlots(new Set())
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Week Navigation */}
            <div className="flex items-center justify-between mb-6 bg-gray-50 p-4 rounded-lg">
              <button
                onClick={() => {
                  const newWeek = addDays(currentWeekStart, -7)
                  if (!isBefore(startOfDay(newWeek), minDate)) {
                    setCurrentWeekStart(newWeek)
                  }
                }}
                disabled={isBefore(startOfDay(currentWeekStart), addDays(minDate, 1))}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ← Previous Week
              </button>
              <div className="text-lg font-semibold text-green-600">
                {format(currentWeekStart, 'do MMMM')} - {format(addDays(currentWeekStart, 6), 'do MMMM')}
              </div>
              <button
                onClick={() => {
                  const newWeek = addDays(currentWeekStart, 7)
                  if (!isAfter(startOfDay(newWeek), maxDate)) {
                    setCurrentWeekStart(newWeek)
                  }
                }}
                disabled={isAfter(startOfDay(addDays(currentWeekStart, 6)), addDays(maxDate, -1))}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next Week →
              </button>
            </div>

            {/* Calendar Grid */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="border border-gray-300 p-2 bg-gray-100 font-semibold text-gray-700">Time</th>
                    {getWeekDays().map((date, idx) => {
                      const isValid = isDateValid(date)
                      const dayName = format(date, 'EEE')
                      const dayNum = format(date, 'd')
                      return (
                        <th
                          key={idx}
                          className={`border border-gray-300 p-2 font-semibold ${
                            isValid ? 'bg-green-50 text-green-700' : 'bg-gray-200 text-gray-500'
                          }`}
                        >
                          <div>{dayName}</div>
                          <div className="text-sm">{dayNum}</div>
                        </th>
                      )
                    })}
                  </tr>
                </thead>
                <tbody>
                  {generateTimeSlots().map((time) => (
                    <tr key={time}>
                      <td className="border border-gray-300 p-2 bg-gray-50 font-medium text-gray-700 text-center">
                        {time}
                      </td>
                      {getWeekDays().map((date, dayIdx) => {
                        const isValid = isDateValid(date)
                        const slotKey = getSlotKey(date, time)
                        const isSelected = selectedSlots.has(slotKey)
                        const isExisting = isSlotExisting(date, time)
                        
                        return (
                          <td
                            key={dayIdx}
                            className={`border border-gray-300 p-2 text-center ${
                              !isValid
                                ? 'bg-gray-100'
                                : isExisting
                                ? 'bg-yellow-50'
                                : 'bg-white hover:bg-blue-50'
                            }`}
                          >
                            {!isValid ? (
                              <span className="text-gray-400">--</span>
                            ) : isExisting ? (
                              <span className="text-yellow-600 text-sm">Exists</span>
                            ) : (
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSlotSelection(date, time)}
                                className="w-5 h-5 cursor-pointer text-blue-600"
                              />
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Info and Actions */}
            <div className="mt-6 flex items-center justify-between">
              <div className="text-sm text-gray-600">
                <p>Selected: <span className="font-semibold text-blue-600">{selectedSlots.size}</span> slot(s)</p>
                <p className="text-xs mt-1">Consultation Duration: {doctor?.avg_consult_minutes || 30} minutes</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowSlotForm(false)
                    setSelectedSlots(new Set())
                  }}
                  className="px-6 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateSlots}
                  disabled={selectedSlots.size === 0}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Create Selected Slots ({selectedSlots.size})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

