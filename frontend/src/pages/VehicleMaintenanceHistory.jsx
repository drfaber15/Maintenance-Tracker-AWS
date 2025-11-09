import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import axiosInstance from "../api/axiosInstance";

export default function VehicleMaintenanceHistory({ vehicleId: propVehicleId, token: propToken }) {
    const params = useParams();
    const routeVehicleId = params?.vehicleId;
    const token = propToken || localStorage.getItem("token") || "";

    // If we got a vehicleId prop or route param, use it and skip selector
    const initialVehicleId = propVehicleId || routeVehicleId || null;

    const [selectedVehicleId, setSelectedVehicleId] = useState(initialVehicleId);
    const [vehicles, setVehicles] = useState([]);
    const [logs, setLogs] = useState([]);
    const [loadingVehicles, setLoadingVehicles] = useState(false);
    const [loadingHistory, setLoadingHistory] = useState(Boolean(initialVehicleId));
    const [error, setError] = useState(null);

    // debug-friendly fetchVehicles
    const fetchVehicles = useCallback(async () => {
        setLoadingVehicles(true);
        setError(null);
        try {
            let res, data;
            if (axiosInstance) {
                // axiosInstance will attach Authorization via interceptor
                res = await axiosInstance.get("/api/vehicles");
                data = res.data;
                console.log("[fetchVehicles] axios status:", res.status, "data:", data);
            } else {
                res = await fetch("/api/vehicles", { headers: token ? { Authorization: `Bearer ${token}` } : {} });
                console.log("[fetchVehicles] fetch status:", res.status);
                const text = await res.text();
                try {
                    data = JSON.parse(text);
                } catch (e) {
                    data = text;
                }
                console.log("[fetchVehicles] raw body:", data);
                if (!res.ok) throw new Error(`Failed to fetch vehicles: ${res.status}`);
            }

            // normalize response safely
            const items = Array.isArray(data) ? data : (data?.vehicles ?? data?.data ?? []);
            setVehicles(items);

            if (!selectedVehicleId && items.length > 0) {
                setSelectedVehicleId(items[0].id ?? items[0].vehicle_id ?? items[0].uuid);
            }
        } catch (err) {
            console.error("[fetchVehicles] error:", err);
            setError(err.message || "Failed to load vehicles");
            setVehicles([]);
        } finally {
            setLoadingVehicles(false);
        }
    }, [selectedVehicleId, token]);

    // Fetch history for selectedVehicleId
    const fetchHistory = useCallback(async (vid) => {
        if (!vid) {
            setLogs([]);
            setLoadingHistory(false);
            return;
        }
        setLoadingHistory(true);
        setError(null);
        const url = `/api/vehicles/${vid}/maintenance_history`;
        try {
            let data;
            if (axiosInstance) {
                const res = await axiosInstance.get(url);
                data = res.data;
            } else {
                const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
                if (!res.ok) throw new Error(`Failed to fetch history: ${res.status}`);
                data = await res.json();
            }
            const items = Array.isArray(data) ? data : (data?.logs ?? data?.data ?? []);
            setLogs(items);
        } catch (err) {
            console.error("Failed to fetch maintenance history", err);
            setError(err.message || "Failed to load maintenance history");
            setLogs([]);
        } finally {
            setLoadingHistory(false);
        }
    }, [token]);

    useEffect(() => {
        // If a vehicle was provided, fetch its history immediately
        if (initialVehicleId) {
            fetchHistory(initialVehicleId);
            return;
        }
        // otherwise fetch vehicles so the user can choose
        fetchVehicles();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialVehicleId, fetchVehicles, fetchHistory]);

    // When user picks a vehicle (dropdown), fetch its history
    useEffect(() => {
        if (!selectedVehicleId) return;
        if (initialVehicleId && selectedVehicleId === initialVehicleId) return;
        fetchHistory(selectedVehicleId);
    }, [selectedVehicleId, initialVehicleId, fetchHistory]);

    // inside VehicleMaintenanceHistory component
    const handleComplete = async (id) => {
        if (!id) {
            console.error("[handleComplete] missing id:", id);
            return alert("Unable to mark complete: missing id");
        }

        if (!window.confirm("Mark this maintenance item complete?")) return;

        // mark UI as completing
        setLogs(prev => prev.map(item => (item.id === id ? { ...item, completing: true } : item)));

        const url = `/api/maintenance_logs/${encodeURIComponent(id)}/complete`;
        console.log("[handleComplete] POST ->", url);

        try {
            if (axiosInstance) {
                const res = await axiosInstance.post(url, null);
                console.log("[handleComplete] axios response:", res.status, res.data);
            } else {
                const res = await fetch(url, {
                    method: "POST",
                    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": "application/json" },
                });
                if (!res.ok) throw new Error(`Request failed: ${res.status}`);
                const data = await res.json();
                console.log("[handleComplete] fetch response:", data);
            }

            // server-authoritative refresh so completed_at and new log show up
            if (selectedVehicleId) {
                await fetchHistory(selectedVehicleId);
            } else {
                // fallback: remove completing flag if we can't refetch
                setLogs(prev => prev.map(item => (item.id === id ? { ...item, completing: false } : item)));
            }
        } catch (err) {
            console.error("[handleComplete] failed:", err);
            alert(err?.response?.data || err.message || "Failed to mark complete");
            setLogs(prev => prev.map(item => (item.id === id ? { ...item, completing: false } : item)));
        }
    };


    // UI states
    if (loadingVehicles) return <div className="p-6 text-gray-300">Loading vehicles…</div>;
    if (loadingHistory) return <div className="p-6 text-gray-300">Loading maintenance history…</div>;
    if (error) return <div className="p-6 text-red-400">Error: {error}</div>;

    // New helpful UI when no vehicles are available
    if (!initialVehicleId && vehicles.length === 0) {
        return (
            <div className="p-6 text-gray-300">
                <p>No vehicles found. Add a vehicle in My Garage or load one manually below.</p>

                <div className="mt-4 max-w-md">
                    <a
                        href="/garage"
                        className="inline-block px-4 py-2 bg-yellow-500 text-black rounded mr-3"
                    >
                        Open My Garage
                    </a>

                    <button
                        onClick={() => fetchVehicles()}
                        className="inline-block px-4 py-2 bg-blue-600 text-white rounded"
                    >
                        Retry fetch
                    </button>

                    {/* Debug section - commented out for production */}
                    {/* <div className="mt-4">
                        <label className="block text-sm text-gray-300 mb-2">Load by vehicle id (debug)</label>
                        <div className="flex">
                            <input
                                type="text"
                                placeholder="paste vehicle id"
                                className="flex-1 px-3 py-2 rounded-l bg-gray-800 text-white"
                                onChange={(e) => setSelectedVehicleId(e.target.value)}
                                value={selectedVehicleId || ""}
                            />
                            <button
                                onClick={() => {
                                    if (!selectedVehicleId) return alert("Paste an id first");
                                    fetchHistory(selectedVehicleId);
                                }}
                                className="px-4 py-2 bg-green-600 text-white rounded-r"
                            >
                                Load
                            </button>
                        </div>
                    </div> */}

                    {error && <div className="mt-4 text-red-400">Error: {error}</div>}
                </div>
            </div>
        );
    }

    if (!logs || logs.length === 0) {
        return (
            <div className="p-6 text-gray-300">
                {!initialVehicleId && (
                    <VehicleSelector
                        vehicles={vehicles}
                        selected={selectedVehicleId}
                        onChange={setSelectedVehicleId}
                        disabled={Boolean(initialVehicleId)}
                    />
                )}
                <div className="mt-4">No maintenance history found for this vehicle.</div>
            </div>
        );
    }

    return (
        <div className="maintenance-history p-4">
            {!initialVehicleId && (
                <VehicleSelector
                    vehicles={vehicles}
                    selected={selectedVehicleId}
                    onChange={setSelectedVehicleId}
                    disabled={Boolean(initialVehicleId)}
                />
            )}

            <h2 className="text-xl font-semibold mb-4">Maintenance History</h2>
            <div className="overflow-x-auto">
                <table className="min-w-full bg-gray-800 text-white rounded shadow-sm">
                    <thead className="bg-gray-700">
                        <tr>
                            <th className="px-4 py-2 text-left">Date</th>
                            <th className="px-4 py-2 text-left">Item</th>
                            <th className="px-4 py-2 text-left">Mileage</th>
                            <th className="px-4 py-2 text-left">Notes</th>
                        </tr>
                    </thead>
                    <tbody>
                        {logs.map(l => (
                            <tr key={l.id} className="border-t border-gray-700">
                                <td className="px-4 py-2 align-top">
                                    {(l.date ?? l.completed_at ?? l.created_at)
                                        ? new Date(l.date ?? l.completed_at ?? l.created_at).toLocaleDateString()
                                        : "—"}
                                </td>
                                <td className="px-4 py-2 align-top">{l.item_name ?? l.name ?? "—"}</td>
                                <td className="px-4 py-2 align-top">{l.mileage ?? "—"}</td>
                                <td
                                    className="px-4 py-2 align-top"
                                    style={{ maxWidth: 300, whiteSpace: "normal", overflowWrap: "break-word" }}
                                >
                                    {l.description ?? l.notes ?? "—"}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

/* ---------- VehicleSelector component ---------- */
/* Small presentational component to choose a vehicle */
function VehicleSelector({ vehicles = [], selected, onChange, disabled }) {
    return (
        <div className="mb-4">
            <label className="block text-sm font-medium text-gray-200 mb-2">Select vehicle</label>
            <select
                value={selected || ""}
                onChange={(e) => onChange(e.target.value)}
                disabled={disabled}
                className="w-full max-w-sm bg-gray-800 text-white px-3 py-2 rounded"
            >
                <option value="" disabled>Choose a vehicle...</option>
                {vehicles.map(v => {
                    const id = v.id ?? v.vehicle_id ?? v.uuid;
                    const label = (v.display_name ?? v.name ?? `${v.year ?? ""} ${v.make ?? ""} ${v.model ?? ""}`.trim()) || id;

                    return <option key={id} value={id}>{label}</option>;
                })}
            </select>
        </div>
    );
}
