import { Fragment, useState } from 'react';
import { Link, Outlet, useLocation, useParams } from 'react-router-dom';
import { Bars3Icon, XMarkIcon } from '@heroicons/react/24/outline';

export default function SidebarLayout({ onLogout, user }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const params = useParams();
  const vehicleId = params?.vehicleId;

  const baseLinks = [
    { name: 'Home', path: '/', label: 'Home' },
    { name: 'My Garage', path: '/garage', label: 'My Garage' },
    { name: 'Maintenance', path: '/maintenance', label: 'Maintenance' },
  ];

  // If we're on a vehicle route, point history at that vehicle; otherwise use global history page
  const historyPath = vehicleId ? `/vehicles/${vehicleId}/maintenance` : '/maintenance-history';

  const navLinks = [
    ...baseLinks,
    { name: 'MaintenanceHistory', path: historyPath, label: 'Maintenance History' },
  ];

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname === path || location.pathname.startsWith(path + '/') || location.pathname.startsWith(path);
  };

  return (
    <div className="flex min-h-screen bg-gray-900 text-white">
      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-full bg-gray-800 w-64 p-6 transition-transform ${open ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 z-40`}
        aria-label="Primary"
      >
        <h1 className="text-2xl font-bold mb-6">Maintenance Tracker 🔧</h1>

        <nav className="space-y-2" aria-label="Main navigation">
          {navLinks.map(link => (
            <Link
              key={link.name}
              to={link.path}
              className={`flex items-center px-3 py-2 rounded-md font-medium transition-colors ${
                isActive(link.path) ? 'bg-blue-600 text-white' : 'text-gray-200 hover:bg-gray-700 hover:text-white'
              }`}
              onClick={() => setOpen(false)}
              aria-current={isActive(link.path) ? 'page' : undefined}
            >
              <span className="ml-1">{link.label}</span>
            </Link>
          ))}
        </nav>
      </aside>

      {/* Hamburger (mobile) */}
      <button
        className="absolute top-4 left-4 z-50 md:hidden p-2 rounded-md bg-gray-800"
        onClick={() => setOpen(!open)}
        aria-label={open ? 'Close sidebar' : 'Open sidebar'}
      >
        {open ? <XMarkIcon className="h-6 w-6 text-white" /> : <Bars3Icon className="h-6 w-6 text-white" />}
      </button>

      {/* Logout button */}
      <button
        onClick={onLogout}
        className="fixed top-4 right-8 z-50 bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded shadow-md transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2"
      >
        Logout
      </button>

      {/* Main Content */}
      <main className="flex-1 ml-0 md:ml-64 p-8">
        <Outlet />
      </main>
    </div>
  );
}
