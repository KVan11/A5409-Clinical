import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import MedicineLayout from './components/medicine/layout/MedicineLayout';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Profile from './pages/Profile';
import AllMeasurements from './pages/medicine/AllMeasurements';
import Measurements from './pages/medicine/Measurements';
import MedicineWorkspace from './pages/medicine/MedicineWorkspace';
import Prescription from './pages/medicine/Prescription';
import SubjectOverview from './pages/medicine/SubjectOverview';
import SubjectSearch from './pages/medicine/SubjectSearch';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<Profile />} />
        {/* Khung và menu dựng một lần, đổi trang chỉ thay phần giữa */}
        <Route
          element={
            <MedicineLayout>
              <Outlet />
            </MedicineLayout>
          }
        >
          <Route path="/medicine" element={<MedicineWorkspace />} />
          <Route path="/medicine/subjects" element={<SubjectSearch />} />
          <Route path="/medicine/subjects/:subjectRef" element={<SubjectOverview />} />
          <Route path="/medicine/measurements" element={<Measurements />} />
          <Route path="/medicine/measurements/all" element={<AllMeasurements />} />
          <Route path="/medicine/measurements/:subjectRef" element={<Measurements />} />
          <Route path="/medicine/prescription" element={<Prescription />} />
          <Route path="/medicine/prescription/:subjectRef" element={<Prescription />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;