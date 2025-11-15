import { format, parseISO } from 'date-fns'

export default function SlotItem({ slot, onClick }) {
  const isFree = slot.status === 'free'
  const isEmergency = slot.status === 'emergency'
  const isBooked = slot.status === 'booked'

  const getStatusColor = () => {
    if (isEmergency) return 'bg-red-100 border-red-300 text-red-700'
    if (isBooked) return 'bg-gray-100 border-gray-300 text-gray-500 cursor-not-allowed'
    return 'bg-green-100 border-green-300 text-green-700 hover:bg-green-200 cursor-pointer'
  }

  return (
    <div
      onClick={isFree ? onClick : undefined}
      className={`text-xs p-2 rounded border ${getStatusColor()} transition-colors`}
    >
      <p className="font-medium">
        {slot.start_ts ? format(parseISO(slot.start_ts), 'h:mm a') : 'N/A'}
      </p>
      {isEmergency && <p className="text-xs mt-1">Emergency</p>}
      {isBooked && <p className="text-xs mt-1">Booked</p>}
    </div>
  )
}

