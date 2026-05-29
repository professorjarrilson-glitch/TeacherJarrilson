import React from 'react';
import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import { BookOpen, LogOut, LayoutDashboard, Settings, Bell } from 'lucide-react';

export function Layout() {
  const { appUser, logout } = useAuth();
  const { branding, theme } = useBranding();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <header className="h-20 bg-white border-b border-slate-200 sticky top-0 z-10 flex items-center">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center">
            <Link to="/" className="flex items-center gap-3 group">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 overflow-hidden ${theme.primaryBg}`}>
                {branding.logoUrl ? (
                  <img src={branding.logoUrl} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <BookOpen className="w-5 h-5 text-white" />
                )}
              </div>
              <span className={`font-bold text-xl text-slate-800 tracking-tight transition-colors`}>
                {branding.appName}
              </span>
            </Link>

            <div className="flex items-center gap-4">
              {appUser?.role === 'student' && (
                <button className={`p-2 text-slate-400 rounded-lg hover:bg-slate-50 flex relative transition-colors hover:${theme.primaryText}`}>
                  <Bell className="w-6 h-6" />
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-white"></span>
                </button>
              )}
              
              <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
                <div className="flex flex-col text-right">
                  <span className="text-sm font-bold text-slate-900">{appUser?.name}</span>
                  <span className={`text-xs capitalize font-bold ${theme.primaryText}`}>{appUser?.role}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                  title="Log out"
                >
                  <LogOut className="w-6 h-6" />
                </button>
              </div>
            </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
