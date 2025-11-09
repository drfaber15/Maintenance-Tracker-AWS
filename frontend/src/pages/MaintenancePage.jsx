
import React, { useState, useEffect } from 'react';
import axiosInstance from '../api/axiosInstance';

const mockMaintenance = [
  {
    id: 1,
    vehicle_id: 1,
    task_name: 'Oil Change',
    description: 'Change engine oil and filter',
    interval_miles: 5000,
    last_completed_miles: 45000,
    last_completed_date: '2023-10-01',
  },
  {
    id: 2,
    vehicle_id: 1,
    task_name: 'Tire Rotation',
    description: 'Rotate all four tires',
    interval_miles: 6000,
    last_completed_miles: 42000,
    last_completed_date: '2023-08-15',
  },
  {
    id: 3,
    vehicle_id: 2,
    task_name: 'Brake Inspection',
    description: 'Inspect brake pads and rotors',
    interval_miles: 10000,
    last_completed_miles: 30000,
    last_completed_date: '2023-09-10',
  },
];

function calculateNextDue(last, interval) {
  return Number(last) + Number(interval);
}


export default function MaintenancePage() {
  const [selectedTasks, setSelectedTasks] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  // Fetch vehicles from backend on mount
  useEffect(() => {
    async function fetchVehicles() {
      try {
        const res = await axiosInstance.get('/vehicles');
        setVehicles(res.data);
        if (res.data.length > 0) {
          setSelectedVehicle(res.data[0].id);
        }
      } catch (err) {
        // Optionally handle error
      }
    }
    fetchVehicles();
  }, []);

  const fetchMaintenance = async (vehicleId) => {
    if (!vehicleId) return;
    try {
      const res = await axiosInstance.get(`/maintenance/vehicle/${vehicleId}`);
      const mapped = (res.data || []).map(item => ({
        id: item.id,
        vehicle_id: Number(vehicleId),
        task_name: item.service_type,
        description: item.notes,
        interval_miles: Number(item.interval_miles ?? 0),
        last_completed_miles: Number(item.mileage ?? 0),
        last_completed_date: item.date,
      }));
      setMaintenance(mapped);
    } catch (err) {
      console.error('[fetchMaintenance] failed', err);
    }
  };

  const [currentMileage, setCurrentMileage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    task_name: '',
    description: '',
    interval_miles: '',
    last_completed_miles: '',
    last_completed_date: '',
  });

  // Filter maintenance for selected vehicle
  const vehicleMaintenance = maintenance.filter(m => m.vehicle_id === selectedVehicle);

  // Checklist: due within 500 miles
  const dueSoon = vehicleMaintenance.filter(m => {
    const nextDue = Number(m.last_completed_miles) + Number(m.interval_miles || 0);
    return currentMileage && (nextDue - Number(currentMileage) <= 500);
  });

  useEffect(() => {
    if (!selectedVehicle || vehicles.length === 0) {
      // clear maintenance when no vehicle selected
      setMaintenance([]);
      return;
    }

    const v = vehicles.find(x => x.id === selectedVehicle);
    if (v) setCurrentMileage(v.current_mileage ?? '');

    // call shared fetch
    fetchMaintenance(selectedVehicle);
  }, [selectedVehicle, vehicles]); // fetchMaintenance does not need to be in deps if defined inline above




  const saveCurrentMileage = async () => {
    if (!selectedVehicle) return;
    setIsSaving(true);
    setSaveSuccess(false);
    setSaveError(null);
    try {
      await axiosInstance.put(`/vehicles/${selectedVehicle}`, { current_mileage: Number(currentMileage) });
      // update local vehicles array
      setVehicles(prev => prev.map(v => v.id === selectedVehicle ? { ...v, current_mileage: Number(currentMileage) } : v));
      // show success briefly
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      console.error('Failed to save mileage', err);
      setSaveError(err?.response?.data?.message || 'Failed to save');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFormChange = e => {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  };

  const handleAdd = () => {
    setEditing(null);
    setForm({
      task_name: '',
      description: '',
      interval_miles: '',
      last_completed_miles: '',
      last_completed_date: '',
    });
    setShowForm(true);
  };

  const handleEdit = item => {
    setEditing(item.id);
    setForm({ ...item });
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    try {
      // optimistic local removal (optional)
      setMaintenance(list => list.filter(m => m.id !== id));

      // call backend to delete
      await axiosInstance.delete(`/maintenance/${id}`);

      // refresh from server to ensure consistent state
      await fetchMaintenance(selectedVehicle);
    } catch (err) {
      console.error('Failed to delete maintenance item', err);
      // revert local deletion if desired: re-fetch
      await fetchMaintenance(selectedVehicle);
    }
  };


 const handleConfirmComplete = async () => {
  if (!currentMileage || !selectedVehicle) return;

  const tasksToUpdate = [...selectedTasks];
  if (tasksToUpdate.length === 0) return;

  const newMileage = Number(currentMileage);
  const dateStr = new Date().toISOString().slice(0, 10);

  // optimistic UI update
  setMaintenance(list =>
    list.map(m =>
      tasksToUpdate.includes(m.id)
        ? { ...m, last_completed_miles: newMileage, last_completed_date: dateStr, saving: true }
        : m
    )
  );
  // clear selection in UI
  setSelectedTasks([]);

  const failedIds = [];
  for (const id of tasksToUpdate) {
    try {
      const res = await axiosInstance.put(`/maintenance/${id}`, {
        mileage: newMileage,
        date: dateStr
      });
      console.log(`[handleConfirmComplete] updated ${id}`, res?.status, res?.data);
    } catch (err) {
      console.error(`[handleConfirmComplete] failed id=${id}`, err);
      failedIds.push(id);

      // Try to extract server error message if available
      const msg = err?.response?.data || err?.message || 'Unknown error';
      // Optionally show a toast or alert (non-blocking)
      console.warn(`Failed to update ${id}:`, msg);
    }
  }

  // Refresh authoritative list
  try {
    await fetchMaintenance(selectedVehicle);
  } catch (e) {
    console.error('[handleConfirmComplete] fetchMaintenance failed after updates', e);
  }

  if (failedIds.length > 0) {
    alert(`Failed to mark these items complete: ${failedIds.join(', ')}. Check console/network for details.`);
  }
};




  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!selectedVehicle) {
      console.warn('No selectedVehicle - cannot add maintenance');
      return;
    }

    if (editing) {
      try {
        // local optimistic update for UI
        setMaintenance(list => list.map(m => m.id === editing ? { ...form, id: editing, vehicle_id: selectedVehicle } : m));
        // TODO: implement backend PUT /maintenance/:id to persist edits
        await fetchMaintenance(selectedVehicle);
      } catch (err) {
        console.error('Failed editing maintenance', err);
      }
    } else {
      try {
        const payload = {
          vehicle_id: selectedVehicle,
          service_type: form.task_name,
          mileage: Number(form.last_completed_miles),
          date: form.last_completed_date || new Date().toISOString().slice(0, 10),
          notes: form.description,
          interval_miles: form.interval_miles ? Number(form.interval_miles) : undefined,
        };

        console.log('[handleSubmit] posting payload', payload);
        const res = await axiosInstance.post('/maintenance', payload);
        console.log('[handleSubmit] post response', res?.data);

        // refresh from backend to pick up saved interval_miles and new id
        await fetchMaintenance(selectedVehicle);
      } catch (err) {
        console.error('[handleSubmit] failed to save maintenance task', err);
      }
    }

    setShowForm(false);
    setEditing(null);
  };

  const handleComplete = async (item) => {
  if (!currentMileage || !selectedVehicle) return;
  const newMileage = Number(currentMileage);
  const dateStr = new Date().toISOString().slice(0, 10);

  // optimistic UI update (optional)
  setMaintenance(list => list.map(m =>
    m.id === item.id ? { ...m, last_completed_miles: newMileage, last_completed_date: dateStr } : m
  ));

  try {
    await axiosInstance.put(`/maintenance/${item.id}`, {
      mileage: newMileage,
      date: dateStr
    });
    await fetchMaintenance(selectedVehicle);
  } catch (err) {
    console.error('Failed to persist completion', err);
    await fetchMaintenance(selectedVehicle);
  }
};


  return (
    <div className="p-8 max-w-3xl mx-auto text-white bg-neutral-900">
      <h1 className="text-3xl font-bold mb-6">Maintenance</h1>

      {/* Vehicle selection and mileage */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center md:space-x-6 space-y-4 md:space-y-0">
        <label className="block">
          <span className="font-semibold">Select Vehicle:</span>
          <select
            className="ml-2 px-3 py-2 rounded border border-gray-600 focus:ring-2 focus:ring-blue-400 bg-neutral-700 text-white"
            value={selectedVehicle}
            onChange={e => setSelectedVehicle(Number(e.target.value))}
          >
            {vehicles.map(v => (
              <option key={v.id} value={v.id}>
                {v.year} {v.make} {v.model}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="font-semibold">Current Mileage:</span>
          <input
            type="number"
            className="ml-2 px-3 py-2 rounded border border-gray-600 focus:ring-2 focus:ring-blue-400 w-32 bg-neutral-700 text-white placeholder-gray-400"
            value={currentMileage}
            onChange={e => setCurrentMileage(e.target.value)}
            placeholder="e.g. 45500"
          />
        </label>

        <div className="flex items-center space-x-2">
          <button
            className={`px-4 py-2 rounded border flex items-center gap-2 ${currentMileage ? (isSaving ? 'bg-yellow-500 text-white' : 'bg-green-600 text-white hover:bg-green-700') : 'bg-gray-600 text-gray-300 cursor-not-allowed'}`}
            onClick={saveCurrentMileage}
            disabled={!currentMileage || isSaving}
          >
            {isSaving ? <span className="animate-pulse">Saving...</span> : saveSuccess ? <><span>✓</span><span>Saved</span></> : <span>Save Mileage</span>}
          </button>
          {saveError && <div className="text-sm text-red-400 mt-1">{saveError}</div>}
          <button className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700" onClick={handleAdd}>
            Add Maintenance Item
          </button>
        </div>
      </div>

      {/* Upcoming Service Checklist */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Upcoming Service Checklist</h2>
        <div className="rounded-md border border-gray-700 bg-neutral-800 shadow-md">
          {dueSoon.length === 0 ? (
            <div className="p-4 text-gray-400">No tasks due soon.</div>
          ) : (
            <>
              <table className="w-full text-sm text-white">
                <thead className="bg-neutral-700">
                  <tr>
                    <th className="py-3 px-4 text-left font-semibold">Complete</th>
                    <th className="py-3 px-4 text-left font-semibold">Task</th>
                    <th className="py-3 px-4 text-left font-semibold">Next Due</th>
                  </tr>
                </thead>
                <tbody>
                  {dueSoon.map((item, idx) => (
                    <tr key={item.id} className={idx % 2 === 0 ? 'bg-neutral-700 border-b' : 'bg-neutral-600 border-b'}>
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          className="h-5 w-5 text-blue-400 bg-neutral-900 border-gray-600"
                          checked={selectedTasks.includes(item.id)}
                          onChange={() => {
                            setSelectedTasks(prev =>
                              prev.includes(item.id)
                                ? prev.filter(id => id !== item.id)
                                : [...prev, item.id]
                            );
                          }}
                        />
                      </td>
                      <td className="py-3 px-4 font-semibold">{item.task_name}</td>
                      <td className="py-3 px-4 font-mono">{calculateNextDue(item.last_completed_miles, item.interval_miles)} mi</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {selectedTasks.length > 0 && (
                <div className="p-4 border-t border-gray-700 bg-neutral-700 text-right">
                  <button
                    className={`inline-block px-4 py-2 rounded transition ${currentMileage ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-gray-600 text-gray-300 cursor-not-allowed'}`}
                    onClick={handleConfirmComplete}
                    disabled={!currentMileage}
                  >
                    Mark Selected as Complete
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* All Maintenance Items */}
      <h2 className="text-xl font-semibold mb-2">All Maintenance Items</h2>
      <div className="rounded-md border border-gray-700 bg-neutral-800 shadow-md">
        <table className="w-full text-white text-sm">
          <thead className="bg-neutral-700">
            <tr>
              <th className="py-3 px-4 text-left font-semibold whitespace-nowrap">Task</th>
              <th className="py-3 px-4 text-left font-semibold whitespace-nowrap">Description</th>
              <th className="py-3 px-4 text-left font-semibold whitespace-nowrap">Interval</th>
              <th className="py-3 px-4 text-left font-semibold whitespace-nowrap">Last Done</th>
              <th className="py-3 px-4 text-left font-semibold whitespace-nowrap">Next Due</th>
              <th className="py-3 px-4 text-left font-semibold whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody>
            {vehicleMaintenance.map((item, idx) => (
              <tr key={item.id} className={idx % 2 === 0 ? 'bg-neutral-700 border-b' : 'bg-neutral-600 border-b'}>
                <td className="py-3 px-4 font-semibold align-middle whitespace-nowrap">{item.task_name}</td>
                <td className="py-3 px-4 align-middle whitespace-pre-line">{item.description}</td>
                <td className="py-3 px-4 align-middle whitespace-nowrap">Every {item.interval_miles} mi</td>
                <td className="py-3 px-4 align-middle whitespace-nowrap">
                  <span>{item.last_completed_miles} mi</span>
                  {item.last_completed_date && (
                    <span className="block text-xs text-gray-400 mt-1">{item.last_completed_date}</span>
                  )}
                </td>
                <td className="py-3 px-4 align-middle whitespace-nowrap">{calculateNextDue(item.last_completed_miles, item.interval_miles)} mi</td>
                <td className="py-3 px-4 align-middle whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <button
                      className="px-3 py-1 rounded bg-blue-600 text-white font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-400 transition"
                      onClick={() => handleEdit(item)}
                    >
                      Edit
                    </button>
                    <button
                      className="px-3 py-1 rounded bg-red-600 text-white font-medium hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-400 transition"
                      onClick={() => handleDelete(item.id)}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
          <div className="bg-neutral-900 p-8 rounded-md shadow-md border border-gray-700 w-full max-w-md">
            <h3 className="text-xl font-bold mb-4">{editing ? 'Edit' : 'Add'} Maintenance Item</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                name="task_name"
                value={form.task_name}
                onChange={handleFormChange}
                placeholder="Task Name"
                className="w-full px-4 py-2 rounded border border-gray-600 bg-neutral-700 text-white placeholder-gray-400"
                required
              />
              <input
                name="description"
                value={form.description}
                onChange={handleFormChange}
                placeholder="Description"
                className="w-full px-4 py-2 rounded border border-gray-600 bg-neutral-700 text-white placeholder-gray-400"
              />
              <input
                name="interval_miles"
                type="number"
                value={form.interval_miles}
                onChange={handleFormChange}
                placeholder="Interval (miles)"
                className="w-full px-4 py-2 rounded border border-gray-600 bg-neutral-700 text-white placeholder-gray-400"
                required
              />
              <input
                name="last_completed_miles"
                type="number"
                value={form.last_completed_miles}
                onChange={handleFormChange}
                placeholder="Last Completed Mileage"
                className="w-full px-4 py-2 rounded border border-gray-600 bg-neutral-700 text-white placeholder-gray-400"
                required
              />
              <input
                name="last_completed_date"
                type="date"
                value={form.last_completed_date}
                onChange={handleFormChange}
                className="w-full px-4 py-2 rounded border border-gray-600 bg-neutral-700 text-white placeholder-gray-400"
              />
              <div className="flex justify-between mt-6">
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700"
                >
                  {editing ? 'Update' : 'Add'}
                </button>
                <button
                  type="button"
                  className="px-5 py-2 rounded bg-gray-600 text-white font-semibold hover:bg-gray-700"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}