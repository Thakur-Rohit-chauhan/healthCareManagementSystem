import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SearchBar from '../components/SearchBar'
import { doctorService, patientService } from '../services/apiService'

export default function PatientLanding() {
  const [patientId, setPatientId] = useState('')
  const navigate = useNavigate()

  const handleSearch = (query) => {
    // Navigate to doctor search with keyword
    navigate(`/doctors?keyword=${encodeURIComponent(query)}`)
  }

  const handleViewAppointments = () => {
    if (patientId) {
      navigate(`/patient/${patientId}/appointments`)
    } else {
      alert('Please enter a Patient ID')
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Patient Portal</h1>
          <p className="text-gray-600">Find doctors and manage your appointments</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-white rounded-lg shadow-md p-8 mb-8">
          <h2 className="text-2xl font-semibold mb-4">Find a Doctor</h2>
          <SearchBar onSearch={handleSearch} placeholder="Search for doctors..." />
          <div className="mt-4 text-center">
            <a href="/doctors" className="text-blue-600 hover:underline">
              Browse all doctors →
            </a>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-8">
          <h2 className="text-2xl font-semibold mb-4">View Your Appointments</h2>
          <div className="flex gap-4">
            <input
              type="number"
              placeholder="Enter Patient ID"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-md"
            />
            <button
              onClick={handleViewAppointments}
              className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              View Appointments
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

