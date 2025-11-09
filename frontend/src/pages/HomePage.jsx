import React from 'react';
import { Link } from 'react-router-dom';

const HomePage = () => (
  <div className="bg-gray-900 text-white min-h-screen flex flex-col items-center justify-center px-6 py-12">
    <div className="max-w-3xl text-center">
      <h1 className="text-5xl font-extrabold text-yellow-400 mb-4 tracking-wide">
        🛠️ Welcome to the Garage
      </h1>
      <p className="text-lg text-gray-300 mb-8">
        Your personal pit crew is ready. Track maintenance, monitor mileage, and keep your ride race-ready.
      </p>

      <div className="flex flex-col sm:flex-row justify-center gap-6">
        <Link
          to="/garage"
          className="bg-yellow-500 hover:bg-yellow-600 text-gray-900 font-semibold px-6 py-3 rounded shadow transition"
        >
          Enter Your Garage
        </Link>
        <Link
          to="/maintenance"
          className="bg-gray-800 hover:bg-gray-700 text-white border border-gray-600 px-6 py-3 rounded transition"
        >
          Check Upcoming Maintenance
        </Link>
      </div>

      <div className="mt-12 text-sm text-gray-500">
        <p>
          🏎️ Pro tip: Stay ahead of breakdowns — your garage is tuned for peak performance.
        </p>
      </div>
    </div>
  </div>
);

export default HomePage;
