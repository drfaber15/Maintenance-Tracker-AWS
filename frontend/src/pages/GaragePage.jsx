import React, { useState, useEffect } from 'react';
import axiosInstance from '../api/axiosInstance';

function GaragePage() {
    const defaultFormData = { make: '', model: '', year: '', current_mileage: '' };
    const [vehicles, setVehicles] = useState([]);
    const [editingVehicle, setEditingVehicle] = useState(null);
    const [formData, setFormData] = useState(defaultFormData);
    const [showModal, setShowModal] = useState(false);
    const [mileageEditId, setMileageEditId] = useState(null);
    const [mileageInput, setMileageInput] = useState('');
    const [mileageSaving, setMileageSaving] = useState(false);

    useEffect(() => {
        fetchVehicles();
    }, []);

    const fetchVehicles = async () => {
        try {
            const res = await axiosInstance.get('/vehicles');
            setVehicles(res.data);
        } catch (err) {
            // Optionally handle error
        }
    };
    const handleEditMileage = (vehicle) => {
        setMileageEditId(vehicle.id);
        setMileageInput(vehicle.current_mileage ?? '');
    };

    const handleSaveMileage = async (vehicle) => {
        setMileageSaving(true);
        try {
            await axiosInstance.put(`/vehicles/${vehicle.id}`, { current_mileage: Number(mileageInput) });
            setMileageEditId(null);
            setMileageInput('');
            await fetchVehicles();
        } catch (err) {
            // Optionally handle error
        } finally {
            setMileageSaving(false);
        }
    };

    const refreshVehicles = async () => {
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
                current_mileage: Number(formData.current_mileage) || 0,
            };


            if (editingVehicle) {
                await axiosInstance.put(`/vehicles/${editingVehicle.id}`, payload);
                setEditingVehicle(null);
            } else {
                const res = await axiosInstance.post('/vehicles', payload);
                if (res.status === 201 && res.data?.id) {
                    alert('Vehicle added successfully!');
                } else {
                    alert('Something went wrong. Please try again.');
                }
            }

            setFormData(defaultFormData);
            setShowModal(false);
            await refreshVehicles();
        } catch (err) {
            alert('Failed to add vehicle. Check console for details.');
        }
    };

    const handleEdit = (vehicle) => {
        setEditingVehicle(vehicle);
        setFormData({
            make: vehicle.make || '',
            model: vehicle.model || '',
            year: vehicle.year?.toString() || '',
            current_mileage: vehicle.current_mileage?.toString() || '',
        });

        setShowModal(true);
    };

    const handleDelete = async (id) => {
        try {
            await axiosInstance.delete(`/vehicles/${id}`);
            await refreshVehicles();
        } catch (err) {
            // Optionally handle error
        }
    };

    const inputClass =
        'w-full px-4 py-2 rounded bg-white text-black placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-400';


    const isFormValid = (
        formData.make.trim() &&
        formData.model.trim() &&
        formData.year.toString().trim() &&
        formData.current_mileage.toString().trim()
    );

    return (
  <div className="space-y-6 p-8 text-white bg-neutral-900">
    <h1 className="text-3xl font-bold mb-4">My Garage</h1>
    <button
      onClick={() => {
        setEditingVehicle(null);
        setFormData(defaultFormData);
        setShowModal(true);
      }}
      className="bg-blue-600 text-white px-4 py-2 rounded mt-4 hover:bg-blue-700"
    >
      Add Vehicle
    </button>

    {showModal && (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-neutral-900 text-white p-6 rounded shadow-lg max-w-md w-full border border-gray-700">
          <h3 className="text-xl font-semibold mb-4">
            {editingVehicle ? 'Edit Vehicle' : 'Add a New Vehicle'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              name="make"
              value={formData.make || ''}
              onChange={handleChange}
              placeholder="Make"
              className={inputClass}
            />
            <input
              name="model"
              value={formData.model || ''}
              onChange={handleChange}
              placeholder="Model"
              className={inputClass}
            />
            <input
              name="year"
              value={formData.year || ''}
              onChange={handleChange}
              placeholder="Year"
              className={inputClass}
            />
            <input
              name="current_mileage"
              value={formData.current_mileage || ''}
              onChange={handleChange}
              placeholder="Current Mileage"
              type="number"
              min="0"
              className={inputClass}
            />

            <div className="flex justify-between">
              <button
                type="submit"
                className={`px-4 py-2 rounded ${isFormValid ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-600 text-gray-300 cursor-not-allowed'}`}
                disabled={!isFormValid}
              >
                {editingVehicle ? 'Update Vehicle' : 'Add Vehicle'}
              </button>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    )}

    <h3 className="text-xl font-semibold mt-6">Your Vehicles</h3>
    <ul className="space-y-2 max-w-md">
      {Array.isArray(vehicles) &&
        vehicles.map((v, index) =>
          v.id ? (
            <li
              key={`${v.id}-${v.make}-${v.model}-${v.year}`}
              className="rounded-lg p-4 bg-neutral-800 text-white shadow-md border border-gray-700 hover:shadow-lg transition-shadow duration-300"
            >
              <strong>{v.year} {v.make} {v.model}</strong>
              <div className="flex justify-between items-center mt-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium">Mileage:</span>
                  {mileageEditId === v.id ? (
                    <>
                      <input
                        type="number"
                        className="px-2 py-1 rounded border border-gray-600 w-24 text-white bg-neutral-700 placeholder-gray-400"
                        value={mileageInput}
                        onChange={e => setMileageInput(e.target.value)}
                        min="0"
                        disabled={mileageSaving}
                      />
                      <button
                        className="bg-green-600 hover:bg-green-700 text-white px-2 py-1 rounded"
                        onClick={() => handleSaveMileage(v)}
                        disabled={mileageSaving || mileageInput === '' || isNaN(Number(mileageInput))}
                      >
                        {mileageSaving ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        className="bg-gray-600 text-white px-2 py-1 rounded hover:bg-gray-700"
                        onClick={() => {
                          setMileageEditId(null);
                          setMileageInput('');
                        }}
                        disabled={mileageSaving}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <span>{v.current_mileage ?? '—'}</span>
                      {/* 
                      <button
                        className="bg-blue-500 text-white px-2 py-1 rounded"
                        onClick={() => handleEditMileage(v)}
                      >
                        Edit Mileage
                      </button> 
                      */}
                    </>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdit(v)}
                    className="bg-yellow-600 text-white px-2 py-1 rounded hover:bg-yellow-700"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(v.id)}
                    className="bg-red-600 text-white px-2 py-1 rounded hover:bg-red-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ) : (
            <li
              key={`missing-id-${index}`}
              className="border p-4 rounded bg-red-200 text-black border-red-400"
            >
              <strong>⚠️ Vehicle missing ID</strong>
              <pre>{JSON.stringify(v, null, 2)}</pre>
            </li>
          )
        )}
    </ul>
  </div>
);
}

export default GaragePage;
