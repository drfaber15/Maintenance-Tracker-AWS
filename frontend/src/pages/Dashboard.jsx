import React, { useState, useEffect } from 'react';
import axiosInstance from '../api/axiosInstance';

console.log('🚨 Dashboard component mounted');

function Dashboard({ user, onLogout }) {
  const defaultFormData = { make: '', model: '', year: '' };
  const [vehicles, setVehicles] = useState([]);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [formData, setFormData] = useState(defaultFormData);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    fetchVehicles();
  }, []);

  const fetchVehicles = async () => {
    try {
      console.log('📡 Fetching vehicles...');
      const res = await axiosInstance.get('/vehicles');
      console.log('✅ Vehicles fetched:', res.data);
      setVehicles(res.data);
    } catch (err) {
      console.error('❌ Fetch vehicles failed');
      if (err.response) {
        console.error('Status:', err.response.status);
        console.error('Data:', err.response.data);
      } else {
        console.error('Error message:', err.message);
      }
    }
  };

  const refreshVehicles = async () => {
    console.log('🔄 Refreshing vehicle list...');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fetchVehicles();
  };

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value || '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    console.log('🚀 handleSubmit triggered');
    console.log('Raw form data:', formData);

    const trimmedMake = formData.make.trim();
    const trimmedModel = formData.model.trim();
    const trimmedYear = formData.year.toString().trim();
    const parsedYear = parseInt(trimmedYear, 10);
    const currentYear = new Date().getFullYear();

    if (
      !trimmedMake ||
      !trimmedModel ||
      !trimmedYear ||
      isNaN(parsedYear) ||
      parsedYear < 1886 ||
      parsedYear > currentYear + 1
    ) {
      alert('Please enter a valid make, model, and year (e.g. 2002)');
      return;
    }

    try {
      const payload = {
        make: trimmedMake,
        model: trimmedModel,
        year: parsedYear,
      };

      if (editingVehicle) {
        console.log('✏️ Updating vehicle:', editingVehicle.id);
        await axiosInstance.put(`/vehicles/${editingVehicle.id}`, payload);
        setEditingVehicle(null);
      } else {
        console.log('➕ Adding new vehicle');
        const res = await axiosInstance.post('/vehicles', payload);
        console.log('📬 Response status:', res.status);
        console.log('📬 Response data:', res.data);

        if (res.status === 201 && res.data?.id) {
          console.log('✅ Vehicle added:', res.data);
          alert('Vehicle added successfully!');
        } else {
          console.warn('⚠️ Unexpected response:', res);
          alert('Something went wrong. Please try again.');
        }
      }

      setFormData(defaultFormData);
      setShowModal(false);
      await refreshVehicles();
    } catch (err) {
      console.error('❌ Vehicle save failed');
      if (err.response) {
        console.error('Status:', err.response.status);
        console.error('Data:', err.response.data);
      } else {
        console.error('Error message:', err.message);
      }
      alert('Failed to add vehicle. Check console for details.');
    }
  };

  const handleEdit = (vehicle) => {
    console.log('✏️ Edit clicked:', vehicle);
    setEditingVehicle(vehicle);
    setFormData({
      make: vehicle.make || '',
      model: vehicle.model || '',
      year: vehicle.year?.toString() || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    console.log('🗑 Attempting to delete vehicle with id:', id);
    try {
      await axiosInstance.delete(`/vehicles/${id}`);
      await refreshVehicles();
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

  const inputClass =
    'w-full px-4 py-2 rounded bg-gray-800 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500';

  const isFormValid = (
    formData.make.trim() &&
    formData.model.trim() &&
    formData.year.toString().trim()
  );

  return (
    <div className="space-y-6 p-8">
      <h2 className="text-2xl font-bold">Welcome, {user?.email}</h2>
      <button onClick={onLogout} className="bg-red-500 text-white px-4 py-2 rounded">Logout</button>

      <button onClick={() => { setEditingVehicle(null); setFormData(defaultFormData); setShowModal(true); }} className="bg-blue-500 text-white px-4 py-2 rounded mt-4">
        Add Vehicle
      </button>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded shadow-lg max-w-md w-full">
            <h3 className="text-xl font-semibold mb-4">
              {editingVehicle ? 'Edit Vehicle' : 'Add a New Vehicle'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input name="make" value={formData.make || ''} onChange={handleChange} placeholder="Make" className={inputClass} />
              <input name="model" value={formData.model || ''} onChange={handleChange} placeholder="Model" className={inputClass} />
              <input name="year" value={formData.year || ''} onChange={handleChange} placeholder="Year" className={inputClass} />
              <div className="flex justify-between">
                <button
                  type="submit"
                  className={`px-4 py-2 rounded ${isFormValid ? 'bg-blue-500 text-white' : 'bg-gray-400 text-gray-200 cursor-not-allowed'}`}
                  disabled={!isFormValid}
                >
                  {editingVehicle ? 'Update Vehicle' : 'Add Vehicle'}
                </button>
                <button type="button" onClick={() => setShowModal(false)} className="bg-gray-500 text-white px-4 py-2 rounded">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <h3 className="text-xl font-semibold mt-6">Your Vehicles</h3>
      <ul className="space-y-2 max-w-md">
        {Array.isArray(vehicles) && vehicles.map((v, index) =>
          v.id ? (
            <li key={`${v.id}-${v.make}-${v.model}-${v.year}`} className="border p-4 rounded bg-white text-black">
              <strong>{v.year} {v.make} {v.model}</strong>
              <div className="space-x-2 mt-2">
                <button onClick={() => handleEdit(v)} className="bg-yellow-500 text-white px-2 py-1 rounded">Edit</button>
                <button onClick={() => handleDelete(v.id)} className="bg-red-500 text-white px-2 py-1 rounded">Delete</button>
              </div>
            </li>
          ) : (
            <li key={`missing-id-${index}`} className="border p-4 rounded bg-red-100 text-black">
              <strong>⚠️ Vehicle missing ID</strong>
              <pre>{JSON.stringify(v, null, 2)}</pre>
            </li>
          )
        )}
      </ul>
    </div>
  );
}

export default Dashboard;
