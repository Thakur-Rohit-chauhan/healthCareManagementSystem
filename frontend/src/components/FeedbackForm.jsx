import { useState, useEffect } from 'react'
import { feedbackService } from '../services/apiService'

export default function FeedbackForm({ appointment, onSubmit, onCancel }) {
  const [rating, setRating] = useState(appointment.feedback?.rating || 5)
  const [comment, setComment] = useState(appointment.feedback?.comment || '')
  const [isEditing, setIsEditing] = useState(!!appointment.has_feedback)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    // Load existing feedback if it exists
    if (appointment.has_feedback && appointment.feedback) {
      setRating(appointment.feedback.rating)
      setComment(appointment.feedback.comment)
      setIsEditing(true)
    }
  }, [appointment])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      // Check if feedback already exists
      if (appointment.has_feedback && !isEditing) {
        setError('Feedback already exists for this appointment. You cannot submit again.')
        setLoading(false)
        return
      }

      await onSubmit({
        appointment_id: appointment.id,
        doctor_id: appointment.doctor_id,
        patient_id: appointment.patient_id,
        rating,
        comment
      })
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit feedback. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold mb-4">
          {isEditing ? 'Your Review' : 'Provide Feedback'}
        </h2>
        
        {isEditing && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">
              You've already submitted feedback for this appointment. You can view it below.
            </p>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}
        
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Rating
            </label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  type="button"
                  onClick={() => !isEditing && setRating(star)}
                  disabled={isEditing}
                  className={`text-3xl ${
                    star <= rating ? 'text-yellow-400' : 'text-gray-300'
                  } ${!isEditing ? 'hover:text-yellow-400 cursor-pointer' : 'cursor-not-allowed'} transition-colors`}
                >
                  ★
                </button>
              ))}
            </div>
            <p className="text-sm text-gray-500 mt-1">Selected: {rating} stars</p>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Comment
            </label>
            <textarea
              value={comment}
              onChange={(e) => !isEditing && setComment(e.target.value)}
              disabled={isEditing}
              rows={4}
              className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                isEditing ? 'bg-gray-50 cursor-not-allowed' : ''
              }`}
              placeholder="Share your experience..."
            />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
            >
              {isEditing ? 'Close' : 'Cancel'}
            </button>
            {!isEditing && (
              <button
                type="submit"
                disabled={loading}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {loading ? 'Submitting...' : 'Submit Feedback'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

