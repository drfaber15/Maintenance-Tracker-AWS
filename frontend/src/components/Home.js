import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../api/axiosInstance';

function Home({ onLogout }) {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState([]);
  const [formData, setFormData] = useState({ make: '', model: '', year: '' });
  const [editingVehicle, setEditingVehicle] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    console.log('🔐 Token in localStorage:', token);

    axiosInstance
      .get('/vehicles', { withCredentials: true })
      .then((res) => setVehicles(res.data))
      .catch((err) => {
        console.error('❌ Fetch vehicles failed');
        if (err.response) {
          console.error('Status:', err.response.status);
          console.error('Data:', err.response.data);
        } else {
          console.error('Error message:', err.message);
        }
      });
  }, []);

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingVehicle) {
        await axiosInstance.put(`/vehicles/${editingVehicle.id}`, formData, { withCredentials: true });
        setVehicles((prev) =>
          prev.map((v) => (v.id === editingVehicle.id ? { ...v, ...formData } : v))
        );
        setEditingVehicle(null);
      } else {
        const res = await axiosInstance.post('/vehicles', formData, { withCredentials: true });
        const newVehicle = res.data;
        setVehicles((prev) => [...prev, newVehicle]);
      }
      setFormData({ make: '', model: '', year: '' });
    } catch (err) {
      console.error('❌ Vehicle save failed');
      if (err.response) {
        console.error('Status:', err.response.status);
        console.error('Data:', err.response.data);
      } else {
        console.error('Error message:', err.message);
      }
    }
  };

  const handleEdit = (vehicle) => {
    setEditingVehicle(vehicle);
    setFormData({ make: vehicle.make, model: vehicle.model, year: vehicle.year });
  };

  const handleDelete = async (id) => {
    try {
      await axiosInstance.delete(`/vehicles/${id}`, { withCredentials: true });
      setVehicles((prev) => prev.filter((v) => v.id !== id));
    } catch (err) {
      console.error('❌ Delete failed');
      if (err.response) {
        console.error('Status:', err.response.status);
        console.error('Data:', err.response.data);
      } else {
        console.error('Error message:', err.message);
      }
    }
  };

  const handleLogoutClick = () => {
    onLogout();
    navigate('/login');
  };

  const inputClass =
    'w-full px-4 py-2 rounded bg-gray-800 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500';

  const isFormValid = (
    (formData.make || '').toString().trim() &&
    (formData.model || '').toString().trim() &&
    (formData.year || '').toString().trim()
  );

  return (
    <div className="relative text-center p-8 space-y-6">
        {/* Logout button fixed in very top right of viewport */}
        <button
          onClick={handleLogoutClick}
          className="fixed top-4 right-6 bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded shadow-md transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2"
          style={{ zIndex: 50 }}
        >
          Logout
        </button>

      <h2 className="text-3xl font-semibold">Welcome to Maintenance Tracker</h2>
      <p>Track your vehicle maintenance history and upcoming tasks with ease.</p>

      <form onSubmit={handleSubmit} className="space-y-4 mt-8 max-w-md mx-auto">
        <h3 className="text-xl font-semibold">
          {editingVehicle ? 'Edit Vehicle' : 'Add a New Vehicle'}
        </h3>
        <input
          name="make"
          value={formData.make}
          onChange={handleChange}
          placeholder="Make"
          className={inputClass}
        />
        <input
          name="model"
          value={formData.model}
          onChange={handleChange}
          placeholder="Model"
          className={inputClass}
        />
        <input
          name="year"
          value={formData.year}
          onChange={handleChange}
          placeholder="Year"
          className={inputClass}
        />
        <button
          type="submit"
          className={`px-4 py-2 rounded ${isFormValid ? 'bg-blue-500 text-white' : 'bg-gray-400 text-gray-200 cursor-not-allowed'}`}
          disabled={!isFormValid}
        >
          {editingVehicle ? 'Update Vehicle' : 'Add Vehicle'}
        </button>
      </form>

      <h3 className="text-xl font-semibold mt-8">Your Vehicles</h3>
      <ul className="space-y-2 max-w-md mx-auto">
        {vehicles.map((v, index) => (
          <li
            key={v.id || `${v.make}-${v.model}-${v.year}-${index}`}
            className="border p-4 rounded bg-white text-black"
          >
            <strong>{v.year} {v.make} {v.model}</strong>
            <div className="space-x-2 mt-2">
              <button
                onClick={() => handleEdit(v)}
                className="bg-yellow-500 text-white px-2 py-1 rounded"
              >
                Edit
              </button>
              <button
                onClick={() => handleDelete(v.id)}
                className="bg-red-500 text-white px-2 py-1 rounded"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default Home;
