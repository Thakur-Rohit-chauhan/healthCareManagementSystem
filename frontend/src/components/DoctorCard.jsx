import { Link } from 'react-router-dom'
import { format } from 'date-fns'

export default function DoctorCard({ doctor, nextAvailableSlot = null }) {
  return (
    <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-xl font-semibold text-gray-800">{doctor.name}</h3>
          <p className="text-blue-600 font-medium">{doctor.specialty}</p>
        </div>
        <div className="text-right">
          <div className="flex items-center gap-1">
            <span className="text-yellow-400">★</span>
            <span className="font-semibold">{doctor.rating_average.toFixed(1)}</span>
            <span className="text-gray-500 text-sm">({doctor.rating_count})</span>
          </div>
        </div>
      </div>
      
      <div className="mb-4">
        <p className="text-gray-600 text-sm mb-2">
          <span className="font-medium">Location:</span> {doctor.city}
        </p>
        <p className="text-gray-600 text-sm">
          <span className="font-medium">Experience:</span> {doctor.experience_years} years
        </p>
      </div>
      
      {nextAvailableSlot && (
        <p className="text-sm text-green-600 mb-4">
          Next available: {format(new Date(nextAvailableSlot), 'MMM dd, yyyy h:mm a')}
        </p>
      )}
      
      <Link
        to={`/doctor/${doctor.id}`}
        className="block w-full text-center bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
      >
        View Profile
      </Link>
    </div>
  )
}

