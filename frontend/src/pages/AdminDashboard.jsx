import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { adminService, patientService } from '../services/apiService'

export default function AdminDashboard() {
  const [statistics, setStatistics] = useState(null)
  const [pendingDoctors, setPendingDoctors] = useState([])
  const [allDoctors, setAllDoctors] = useState([])
  const [allPatients, setAllPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedDoctor, setSelectedDoctor] = useState(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [activeTab, setActiveTab] = useState('overview') // overview, doctors, patients, verification

  useEffect(() => {
    fetchAllData()
  }, [])

  const fetchAllData = async () => {
    try {
      setLoading(true)
      setError(null)
      
      // Fetch all data in parallel
      const [stats, pending, doctors, patients] = await Promise.all([
        adminService.getStatistics(),
        adminService.getPendingDoctors('direct-access'),
        adminService.getAllDoctors('direct-access', 'all'),
        patientService.getAllPatients()
      ])
      
      setStatistics(stats)
      setPendingDoctors(pending)
      setAllDoctors(doctors)
      setAllPatients(patients)
    } catch (error) {
      console.error('Error fetching data:', error)
      setError('Error loading dashboard data. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleApprove = async (doctorId) => {
    if (!window.confirm('Are you sure you want to approve this doctor?')) {
      return
    }
    
    try {
      await adminService.approveDoctor('direct-access', {
        doctor_id: doctorId,
        action: 'approve'
      })
      alert('Doctor approved successfully!')
      await fetchAllData()
    } catch (error) {
      console.error('Error approving doctor:', error)
      alert(error.response?.data?.detail || 'Failed to approve doctor')
    }
  }

  const handleReject = async (doctorId) => {
    if (!rejectionReason.trim()) {
      alert('Please provide a reason for rejection')
      return
    }
    
    if (!window.confirm('Are you sure you want to reject this doctor?')) {
      return
    }
    
    try {
      await adminService.approveDoctor('direct-access', {
        doctor_id: doctorId,
        action: 'reject',
        rejection_reason: rejectionReason
      })
      alert('Doctor rejected successfully!')
      setSelectedDoctor(null)
      setRejectionReason('')
      await fetchAllData()
    } catch (error) {
      console.error('Error rejecting doctor:', error)
      alert(error.response?.data?.detail || 'Failed to reject doctor')
    }
  }

  const getStatusBadge = (status) => {
    const styles = {
      approved: 'bg-green-100 text-green-800',
      pending: 'bg-yellow-100 text-yellow-800',
      rejected: 'bg-red-100 text-red-800'
    }
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100 text-gray-800'}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-600">Loading...</p>
      </div>
    )
  }

  if (error && !statistics) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={fetchAllData}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-6 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Admin Dashboard</h1>
            <p className="text-gray-600">Manage doctors, patients, and verifications</p>
          </div>
          <Link
            to="/"
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            ← Back to Home
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Statistics Cards */}
        {statistics && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
            <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Doctors</p>
                  <p className="text-3xl font-bold text-gray-800">{statistics.total_doctors}</p>
                </div>
                <div className="text-blue-500 text-4xl">👨‍⚕️</div>
              </div>
            </div>
            
            <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-green-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Approved</p>
                  <p className="text-3xl font-bold text-gray-800">{statistics.approved_doctors}</p>
                </div>
                <div className="text-green-500 text-4xl">✅</div>
              </div>
            </div>
            
            <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-yellow-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Pending</p>
                  <p className="text-3xl font-bold text-gray-800">{statistics.pending_doctors}</p>
                </div>
                <div className="text-yellow-500 text-4xl">⏳</div>
              </div>
            </div>
            
            <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-red-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Rejected</p>
                  <p className="text-3xl font-bold text-gray-800">{statistics.rejected_doctors}</p>
                </div>
                <div className="text-red-500 text-4xl">❌</div>
              </div>
            </div>
            
            <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-purple-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Patients</p>
                  <p className="text-3xl font-bold text-gray-800">{statistics.total_patients}</p>
                </div>
                <div className="text-purple-500 text-4xl">👥</div>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow-md mb-6">
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px">
              <button
                onClick={() => setActiveTab('overview')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'overview'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setActiveTab('doctors')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'doctors'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                All Doctors ({allDoctors.length})
              </button>
              <button
                onClick={() => setActiveTab('patients')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'patients'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                All Patients ({allPatients.length})
              </button>
              <button
                onClick={() => setActiveTab('verification')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'verification'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Verification ({pendingDoctors.length})
              </button>
            </nav>
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-2xl font-semibold mb-4">Quick Overview</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-lg font-medium text-gray-700 mb-3">Recent Pending Doctors</h3>
                  {pendingDoctors.length === 0 ? (
                    <p className="text-gray-500">No pending doctors</p>
                  ) : (
                    <div className="space-y-2">
                      {pendingDoctors.slice(0, 5).map(doctor => (
                        <div key={doctor.id} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                          <div>
                            <p className="font-medium">{doctor.name}</p>
                            <p className="text-sm text-gray-600">{doctor.specialty}</p>
                          </div>
                          <button
                            onClick={() => setActiveTab('verification')}
                            className="text-blue-600 hover:text-blue-800 text-sm"
                          >
                            Review →
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-medium text-gray-700 mb-3">Recent Patients</h3>
                  {allPatients.length === 0 ? (
                    <p className="text-gray-500">No patients registered</p>
                  ) : (
                    <div className="space-y-2">
                      {allPatients.slice(0, 5).map(patient => (
                        <div key={patient.id} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                          <div>
                            <p className="font-medium">{patient.name}</p>
                            <p className="text-sm text-gray-600">{patient.email}</p>
                          </div>
                          <span className="text-xs text-gray-500">
                            {format(parseISO(patient.created_at), 'MMM dd')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'doctors' && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-semibold">All Doctors</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => fetchAllData()}
                  className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
                >
                  Refresh
                </button>
              </div>
            </div>
            
            {allDoctors.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No doctors found</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">ID</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Specialty</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">City</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {allDoctors.map(doctor => (
                      <tr key={doctor.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm text-gray-900">{doctor.id}</td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">{doctor.name}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{doctor.email || 'N/A'}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{doctor.specialty}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{doctor.city}</td>
                        <td className="px-4 py-3 text-sm">{getStatusBadge(doctor.approval_status)}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {format(parseISO(doctor.created_at), 'MMM dd, yyyy')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'patients' && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-semibold">All Patients</h2>
              <button
                onClick={() => fetchAllData()}
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
              >
                Refresh
              </button>
            </div>
            
            {allPatients.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No patients found</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">ID</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Phone</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Address</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {allPatients.map(patient => (
                      <tr key={patient.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm text-gray-900">{patient.id}</td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">{patient.name}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{patient.email}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{patient.phone || 'N/A'}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{patient.address || 'N/A'}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {format(parseISO(patient.created_at), 'MMM dd, yyyy')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'verification' && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="mb-6">
              <h2 className="text-2xl font-semibold mb-2">Doctor Verification</h2>
              <p className="text-gray-600">
                {pendingDoctors.length} doctor{pendingDoctors.length !== 1 ? 's' : ''} waiting for approval
              </p>
            </div>

            {pendingDoctors.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-600 text-lg">No pending doctor registrations</p>
                <p className="text-gray-500 mt-2">All doctors have been reviewed.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {pendingDoctors.map(doctor => (
                  <div key={doctor.id} className="border rounded-lg p-6 bg-gray-50">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1">
                        <h3 className="text-xl font-semibold text-gray-800">{doctor.name}</h3>
                        <p className="text-blue-600 font-medium">{doctor.specialty}</p>
                        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-sm text-gray-600">Location</p>
                            <p className="font-medium">{doctor.city}</p>
                            <p className="text-sm text-gray-500">{doctor.clinic_address}</p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Email</p>
                            <p className="font-medium">{doctor.email || 'N/A'}</p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Experience</p>
                            <p className="font-medium">{doctor.experience_years} years</p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Consultation Duration</p>
                            <p className="font-medium">{doctor.avg_consult_minutes} minutes</p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Registered</p>
                            <p className="font-medium">
                              {format(parseISO(doctor.created_at), 'MMM dd, yyyy')}
                            </p>
                          </div>
                        </div>
                        {doctor.bio && (
                          <div className="mt-4">
                            <p className="text-sm text-gray-600 mb-1">Bio</p>
                            <p className="text-gray-700">{doctor.bio}</p>
                          </div>
                        )}
                        {doctor.disease_keywords && (
                          <div className="mt-3">
                            <p className="text-sm text-gray-600 mb-1">Specialties / Keywords</p>
                            <p className="text-gray-700">{doctor.disease_keywords}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex gap-3">
                      <button
                        onClick={() => handleApprove(doctor.id)}
                        className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => setSelectedDoctor(doctor)}
                        className="px-6 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Rejection Modal */}
      {selectedDoctor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h2 className="text-xl font-bold mb-4">Reject Doctor Registration</h2>
            <p className="text-gray-600 mb-4">
              Please provide a reason for rejecting <strong>{selectedDoctor.name}</strong>
            </p>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter rejection reason..."
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 mb-4"
              required
            />
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setSelectedDoctor(null)
                  setRejectionReason('')
                }}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={() => handleReject(selectedDoctor.id)}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
