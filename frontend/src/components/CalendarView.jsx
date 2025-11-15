import { useState, useEffect } from 'react'
import { format, startOfWeek, addDays, isSameDay, parseISO, startOfDay, isAfter, isBefore } from 'date-fns'
import SlotItem from './SlotItem'
import websocketService from '../services/websocketService'

export default function CalendarView({ slots, doctorId, onSlotClick, selectedDate, onDateChange }) {
  const today = startOfDay(new Date())
  const maxDate = addDays(today, 7)
  const [currentDate, setCurrentDate] = useState(today)
  const [updatedSlots, setUpdatedSlots] = useState(slots)

  useEffect(() => {
    setUpdatedSlots(slots)
  }, [slots])

  useEffect(() => {
    if (selectedDate) {
      setCurrentDate(selectedDate)
    }
  }, [selectedDate])

  const handleDateChange = (newDate) => {
    // Constrain navigation to 1-week window
    const newDateStart = startOfDay(newDate)
    if (isBefore(newDateStart, today)) {
      setCurrentDate(today)
      if (onDateChange) onDateChange(today)
    } else if (isAfter(newDateStart, maxDate)) {
      setCurrentDate(maxDate)
      if (onDateChange) onDateChange(maxDate)
    } else {
      setCurrentDate(newDateStart)
      if (onDateChange) onDateChange(newDateStart)
    }
  }

  useEffect(() => {
    const handleSlotUpdate = (data) => {
      if (data.doctor_id === doctorId) {
        setUpdatedSlots(prevSlots => 
          prevSlots.map(slot => 
            slot.id === data.slot_id 
              ? { ...slot, status: data.status }
              : slot
          )
        )
      }
    }

    websocketService.on('slot_updated', handleSlotUpdate)
    websocketService.connect()

    return () => {
      websocketService.off('slot_updated', handleSlotUpdate)
    }
  }, [doctorId])

  // Show only the next 7 days from today
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(today, i))

  const slotsByDate = updatedSlots.reduce((acc, slot) => {
    if (slot.start_ts) {
      const dateKey = format(parseISO(slot.start_ts), 'yyyy-MM-dd')
      if (!acc[dateKey]) acc[dateKey] = []
      acc[dateKey].push(slot)
    }
    return acc
  }, {})

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-xl font-semibold">Available Slots (Next 7 Days)</h3>
        <p className="text-sm text-gray-600">
          {format(today, 'MMM dd')} - {format(maxDate, 'MMM dd')}
        </p>
      </div>

      <div className="grid grid-cols-7 gap-4">
        {weekDays.map((day, index) => {
          const dateKey = format(day, 'yyyy-MM-dd')
          const daySlots = slotsByDate[dateKey] || []
          const isToday = isSameDay(day, new Date())

          return (
            <div
              key={index}
              className={`border rounded-lg p-3 ${isToday ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}
            >
              <div className="text-center mb-2">
                <p className="text-sm font-semibold">{format(day, 'EEE')}</p>
                <p className={`text-lg ${isToday ? 'text-blue-600 font-bold' : ''}`}>
                  {format(day, 'd')}
                </p>
              </div>
              <div className="space-y-1">
                {daySlots
                  .sort((a, b) => new Date(a.start_ts) - new Date(b.start_ts))
                  .map(slot => (
                    <SlotItem
                      key={slot.id}
                      slot={slot}
                      onClick={() => onSlotClick(slot)}
                    />
                  ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

