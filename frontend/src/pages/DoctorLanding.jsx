import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { doctorService } from '../services/apiService'
import DoctorCard from '../components/DoctorCard'
import SearchBar from '../components/SearchBar'

export default function DoctorLanding() {
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({
    specialty: '',
    keyword: '',
    city: ''
  })

  useEffect(() => {
    fetchDoctors()
  }, [filters])

  const fetchDoctors = async () => {
    setLoading(true)
    try {
      const data = await doctorService.searchDoctors(filters)
      console.log('Fetched doctors:', data)
      setDoctors(data || [])
    } catch (error) {
      console.error('Error fetching doctors:', error)
      console.error('Error details:', error.response?.data || error.message)
      setDoctors([])
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = (query) => {
    setFilters(prev => ({ ...prev, keyword: query }))
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <Link
            to="/"
            className="text-blue-600 hover:text-blue-800 font-medium mb-4 inline-block"
          >
            ← Back to Home
          </Link>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Find a Doctor</h1>
          <p className="text-gray-600">Search by specialty, disease, or location</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <SearchBar onSearch={handleSearch} placeholder="Search by name, specialty, or disease..." />
        </div>

        <div className="mb-6 flex gap-4">
          <input
            type="text"
            placeholder="Filter by specialty"
            value={filters.specialty}
            onChange={(e) => setFilters(prev => ({ ...prev, specialty: e.target.value }))}
            className="px-4 py-2 border border-gray-300 rounded-md"
          />
          <input
            type="text"
            placeholder="Filter by city"
            value={filters.city}
            onChange={(e) => setFilters(prev => ({ ...prev, city: e.target.value }))}
            className="px-4 py-2 border border-gray-300 rounded-md"
          />
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-gray-600">Loading doctors...</p>
          </div>
        ) : doctors.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-600">No doctors found. Try adjusting your filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {doctors.map(doctor => (
              <DoctorCard key={doctor.id} doctor={doctor} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

