import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import DoctorLanding from './pages/DoctorLanding'
import PatientLanding from './pages/PatientLanding'
import DoctorProfile from './pages/DoctorProfile'
import DoctorDashboard from './pages/DoctorDashboard'
import PatientAppointments from './pages/PatientAppointments'
import ReschedulePage from './pages/ReschedulePage'
import TelemedicineMock from './pages/TelemedicineMock'
import AdminDashboard from './pages/AdminDashboard'

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/doctors" element={<DoctorLanding />} />
        <Route path="/patients" element={<PatientLanding />} />
        <Route path="/doctor/:id" element={<DoctorProfile />} />
        <Route path="/doctor/:id/dashboard" element={<DoctorDashboard />} />
        <Route path="/patient/:patient_id/appointments" element={<PatientAppointments />} />
        <Route path="/reschedule/:appointment_id" element={<ReschedulePage />} />
        <Route path="/video/:appointment_id" element={<TelemedicineMock />} />
        <Route path="/admin" element={<AdminDashboard />} />
      </Routes>
    </Router>
  )
}

export default App

