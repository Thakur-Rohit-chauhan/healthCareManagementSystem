import { format, parseISO } from 'date-fns'
import { Link } from 'react-router-dom'

export default function AppointmentCard({ appointment, onCancel, onReschedule, onFeedback }) {
  const slot = appointment.slot
  const appointmentDate = slot && slot.start_ts ? parseISO(slot.start_ts) : null
  const appointmentEndDate = slot && slot.end_ts ? parseISO(slot.end_ts) : null

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-4">
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-800">
            Appointment #{appointment.id}
          </h3>
          
          {/* Slot Information Box */}
          {slot && appointmentDate && (
            <div className="mt-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <p className="text-sm font-semibold text-blue-900">Appointment Slot</p>
              </div>
              <div className="space-y-1">
                <p className="text-gray-700">
                  <span className="font-medium">Date:</span> {format(appointmentDate, 'EEEE, MMMM dd, yyyy')}
                </p>
                <p className="text-gray-700">
                  <span className="font-medium">Time:</span> {format(appointmentDate, 'h:mm a')}
                  {appointmentEndDate && ` - ${format(appointmentEndDate, 'h:mm a')}`}
                </p>
                {slot.status && (
                  <p className="text-gray-700">
                    <span className="font-medium">Slot Status:</span> 
                    <span className={`ml-1 capitalize ${
                      slot.status === 'free' ? 'text-green-600' :
                      slot.status === 'booked' ? 'text-blue-600' :
                      slot.status === 'emergency' ? 'text-red-600' :
                      'text-gray-600'
                    }`}>
                      {slot.status}
                    </span>
                  </p>
                )}
              </div>
            </div>
          )}
          
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm text-gray-500">
                Status: <span className={`font-medium ${
                  appointment.status === 'scheduled' ? 'text-green-600' :
                  appointment.status === 'cancelled' ? 'text-red-600' :
                  appointment.status === 'completed' ? 'text-blue-600' :
                  'text-gray-600'
                }`}>
                  {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
                </span>
              </p>
              {appointment.classification && (
                <span className={`inline-block px-2 py-1 text-xs rounded font-medium ${
                  appointment.classification === 'upcoming' 
                    ? 'bg-blue-100 text-blue-700' 
                    : appointment.classification === 'expired'
                    ? 'bg-gray-100 text-gray-700'
                    : 'bg-yellow-100 text-yellow-700'
                }`}>
                  {appointment.classification === 'upcoming' ? '⏰ Upcoming' : 
                   appointment.classification === 'expired' ? '✓ Expired' : 'Unknown'}
                </span>
              )}
            </div>
            {appointment.is_emergency && (
              <span className="inline-block px-2 py-1 bg-red-100 text-red-700 text-xs rounded">
                Emergency
              </span>
            )}
            {appointment.has_feedback && appointment.feedback && (
              <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm font-semibold text-green-900 mb-1">Your Review</p>
                <div className="flex items-center gap-1 mb-1">
                  {[1, 2, 3, 4, 5].map(star => (
                    <span
                      key={star}
                      className={`text-lg ${
                        star <= appointment.feedback.rating ? 'text-yellow-400' : 'text-gray-300'
                      }`}
                    >
                      ★
                    </span>
                  ))}
                  <span className="text-sm text-gray-600 ml-1">
                    ({appointment.feedback.rating}/5)
                  </span>
                </div>
                {appointment.feedback.comment && (
                  <p className="text-sm text-gray-700 italic">
                    "{appointment.feedback.comment}"
                  </p>
                )}
              </div>
            )}
            {appointment.reason && (
              <p className="text-sm text-gray-600">
                <span className="font-medium">Reason:</span> {appointment.reason}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 flex gap-2 flex-wrap">
        {appointment.status === 'scheduled' && (
          <>
            <button
              onClick={() => onCancel(appointment.id)}
              className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 text-sm"
            >
              Cancel
            </button>
            <button
              onClick={() => onReschedule(appointment.id)}
              className="px-4 py-2 bg-yellow-600 text-white rounded-md hover:bg-yellow-700 text-sm"
            >
              Reschedule
            </button>
            <Link
              to={`/video/${appointment.id}`}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
            >
              Join Video Call
            </Link>
          </>
        )}
        {/* Show feedback button for expired appointments that don't have feedback yet */}
        {appointment.classification === 'expired' && 
         appointment.status !== 'cancelled' && 
         !appointment.has_feedback && (
          <button
            onClick={() => onFeedback(appointment)}
            className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 text-sm"
          >
            Provide Feedback
          </button>
        )}
        {/* Show view/edit feedback for appointments with existing feedback */}
        {appointment.has_feedback && appointment.feedback && (
          <button
            onClick={() => onFeedback(appointment)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
          >
            View Feedback
          </button>
        )}
      </div>
    </div>
  )
}

