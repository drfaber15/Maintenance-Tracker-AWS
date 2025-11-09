import React, { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Bars3Icon, XMarkIcon, HomeIcon, WrenchScrewdriverIcon, ClipboardDocumentListIcon } from '@heroicons/react/24/outline';

const navLinks = [
  { name: 'Home', path: '/', icon: <HomeIcon className="w-6 h-6 mr-2" /> },
  { name: 'My Garage', path: '/garage', icon: <WrenchScrewdriverIcon className="w-6 h-6 mr-2" /> },
  { name: 'Maintenance', path: '/maintenance', icon: <ClipboardDocumentListIcon className="w-6 h-6 mr-2" /> },
  { name: 'Maintenance History', path: '/maintenance-history', icon: <ClipboardDocumentListIcon className="w-6 h-6 mr-2" /> },
];

const SidebarLayout = ({ user, onLogout }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  // Only render if authenticated
  if (!user) return null;

  // helper to determine active state; use startsWith so nested routes count as active
  const isActive = (path) => {
  // ignore query string or hash
  const current = location.pathname.split(/[?#]/)[0];

  if (path === '/') return current === '/';

  // exact match (e.g., /maintenance) OR nested under the path (e.g., /maintenance/123)
  return current === path || current.startsWith(path + '/');
};

  return (
    <div className="min-h-screen flex bg-gray-100">
      {/* Sidebar */}
      <div>
        {/* Mobile overlay */}
        <div
          className={`fixed inset-0 bg-black bg-opacity-30 z-30 transition-opacity lg:hidden ${sidebarOpen ? 'block' : 'hidden'}`}
          onClick={() => setSidebarOpen(false)}
        />
        <nav
          className={`fixed z-40 top-0 left-0 h-full w-64 bg-white shadow-lg transform transition-transform duration-200 ease-in-out
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
            lg:translate-x-0 lg:static lg:shadow-none`}
        >
          <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200">
            <span className="text-xl font-bold text-gray-800">Maintenance</span>
            <button className="lg:hidden" onClick={() => setSidebarOpen(false)}>
              <XMarkIcon className="w-7 h-7 text-gray-600" />
            </button>
          </div>
          <ul className="mt-6 space-y-2 px-4">
            {navLinks.map(link => (
              <li key={link.name}>
                <Link
                  to={link.path}
                  className={`flex items-center px-4 py-2 rounded-lg font-medium transition-colors
                    ${isActive(link.path) ? 'bg-blue-100 text-blue-700' : 'text-gray-700 hover:bg-gray-100'}`}
                  onClick={() => setSidebarOpen(false)}
                >
                  {link.icon}
                  {link.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {/* Hamburger for mobile */}
      <button
        className="fixed top-4 left-4 z-50 p-2 rounded-md bg-white shadow lg:hidden"
        onClick={() => setSidebarOpen(true)}
        aria-label="Open sidebar"
      >
        <Bars3Icon className="w-7 h-7 text-gray-700" />
      </button>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Top bar with logout */}
        <header className="flex justify-end items-center h-16 px-8 bg-white shadow-sm">
          <button
            onClick={onLogout}
            className="ml-auto px-5 py-2 rounded-full bg-gradient-to-r from-red-500 to-pink-500 text-white font-semibold shadow hover:from-pink-500 hover:to-red-500 focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2 transition"
          >
            Logout
          </button>
        </header>
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default SidebarLayout;
