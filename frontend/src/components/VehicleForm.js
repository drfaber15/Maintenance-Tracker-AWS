import React, { useState } from 'react';
import axiosInstance from '../api/axiosInstance';

function VehicleForm({ onVehicleAdded }) {
  const [formData, setFormData] = useState({
    make: '',
    model: '',
    year: '',
    vin: '',
  });

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const isFormValid = (() => {
    const make = formData.make.trim();
    const model = formData.model.trim();
    const year = formData.year.toString().trim();
    const parsedYear = parseInt(year, 10);
    const currentYear = new Date().getFullYear();

    return (
      make &&
      model &&
      year &&
      !isNaN(parsedYear) &&
      parsedYear >= 1886 &&
      parsedYear <= currentYear + 1
    );
  })();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isFormValid) {
      alert('Please enter a valid make, model, and year');
      return;
    }

    try {
      const payload = {
        make: formData.make.trim(),
        model: formData.model.trim(),
        year: parseInt(formData.year.trim(), 10),
        vin: formData.vin.trim(),
      };

      const res = await axiosInstance.post('/vehicles', payload);
      onVehicleAdded(res.data);
      setFormData({ make: '', model: '', year: '', vin: '' });
    } catch (err) {
      console.error('❌ Vehicle creation failed:', err.response || err.message);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <input name="make" value={formData.make} onChange={handleChange} placeholder="Make" className="input" />
      <input name="model" value={formData.model} onChange={handleChange} placeholder="Model" className="input" />
      <input name="year" value={formData.year} onChange={handleChange} placeholder="Year" className="input" />
      <input name="vin" value={formData.vin} onChange={handleChange} placeholder="VIN" className="input" />
      <button
        type="submit"
        className={`btn ${isFormValid ? '' : 'bg-gray-400 text-gray-200 cursor-not-allowed'}`}
        disabled={!isFormValid}
      >
        Add Vehicle
      </button>
    </form>
  );
}

export default VehicleForm;
