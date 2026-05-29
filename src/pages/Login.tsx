import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import { Navigate } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

export function Login() {
  const { user, appUser, signIn, loading } = useAuth();
  const { branding, theme } = useBranding();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50 font-sans text-slate-500">Loading...</div>;
  }

  if (user && appUser) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 max-w-sm w-full text-center">
        <div className="flex justify-center mb-6">
          <div className={`inline-flex w-16 h-16 ${theme.primaryBg} text-white rounded-2xl items-center justify-center shadow-sm overflow-hidden p-2`}>
            {branding.logoUrl ? (
              <img src={branding.logoUrl} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <BookOpen className="w-8 h-8" />
            )}
          </div>
        </div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight mb-2">
          {branding.appName}
        </h1>
        <p className="text-slate-500 mb-8 text-sm">Acesse o seu painel de aprendizado</p>
        
        <button
          onClick={signIn}
          className="w-full flex items-center justify-center gap-3 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold py-3 px-4 rounded-xl transition-colors shadow-sm cursor-pointer"
        >
          <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
          <span>Entrar com o Google</span>
        </button>
      </div>
    </div>
  );
}
