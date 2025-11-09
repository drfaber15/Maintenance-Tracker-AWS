import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AuthForm from './components/AuthForm';
import Dashboard from './pages/Dashboard';
import HomePage from './pages/HomePage';
import GaragePage from './pages/GaragePage';
import MaintenancePage from './pages/MaintenancePage';
import SidebarLayout from './components/SidebarLayout';
import ProtectedRoute from './components/ProtectedRoute';
import axiosInstance from './api/axiosInstance'; // ✅ Centralized Axios
import VehicleMaintenanceHistory from './pages/VehicleMaintenanceHistory';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axiosInstance
      .get('/me')
      .then((res) => {
        setCurrentUser(res.data);
        setIsAuthenticated(true);
        setLoading(false);
      })
      .catch((err) => {
        console.error('❌ /me fetch failed:', err.response || err.message);
        localStorage.removeItem('token');
        setIsAuthenticated(false);
        setLoading(false);
      });
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    setIsAuthenticated(false);
    setCurrentUser(null);
  };

  if (loading) {
    return <p className="text-white p-8">Checking authentication...</p>;
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={
          isAuthenticated ? (
            <Navigate to="/" />
          ) : (
            <AuthForm
              onAuthSuccess={(user) => {
                setCurrentUser(user);
                setIsAuthenticated(true);
              }}
            />
          )
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute isAuthenticated={isAuthenticated}>
            <SidebarLayout user={currentUser} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      >
        <Route index element={<HomePage />} />
        <Route path="garage" element={<GaragePage />} />
        <Route path="maintenance" element={<MaintenancePage />} />
        <Route path="maintenance-history" element={<VehicleMaintenanceHistory />} />
      </Route>
    </Routes>
  );
}

export default App;
