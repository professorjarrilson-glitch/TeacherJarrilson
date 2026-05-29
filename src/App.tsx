/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BrandingProvider, useBranding } from './context/BrandingContext';
import { Layout } from './components/Layout';
import { TeacherDashboard } from './pages/TeacherDashboard';
import { StudentDashboard } from './pages/StudentDashboard';
import { ActivityBuilder } from './pages/ActivityBuilder';
import { ActivityPlayer } from './pages/ActivityPlayer';
import { ActivitySubmissions } from './pages/ActivitySubmissions';
import { Login } from './pages/Login';
import { collection, query, where, getDocs, doc, updateDoc } from 'firebase/firestore';
import { db } from './lib/firebase';
import { BookOpen, ShieldAlert, LogOut } from 'lucide-react';

function BlockedGate({ children }: { children: React.ReactNode }) {
  const { appUser, logout } = useAuth();
  const { theme } = useBranding();

  if (appUser?.blocked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
        <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200 max-w-md w-full text-center space-y-6">
          <div className="flex justify-center">
            <div className="inline-flex p-4 rounded-2xl bg-rose-50 text-rose-600">
              <ShieldAlert className="w-12 h-12" />
            </div>
          </div>
          
          <div>
            <h1 className="text-2xl font-black text-rose-600 tracking-tight">Acesso Suspenso</h1>
            <p className="text-slate-500 text-sm mt-3 leading-relaxed font-semibold">
              Olá, <span className="font-bold text-slate-800">{appUser.name}</span>!
            </p>
            <p className="text-slate-400 text-xs mt-2 leading-relaxed">
              Sua conta foi temporariamente suspensa ou bloqueada pelo administrador da plataforma. Para regularizar seu acesso ou se acredita que ocorreu um erro, entre em contato diretamente com seu professor.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-center">
            <button
              onClick={() => logout()}
              className="inline-flex items-center gap-2 text-sm font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-6 py-3 rounded-xl transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair desta conta</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function ClassCodeGate({ children }: { children: React.ReactNode }) {
  const { appUser, logout } = useAuth();
  const { branding, theme } = useBranding();
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Checking session storage to require code input per login/browser session
  const [sessionVerified, setSessionVerified] = useState(() => {
    return !!sessionStorage.getItem('sessionClassCode');
  });

  if (sessionVerified) {
    return <>{children}</>;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedCode = code.trim().toUpperCase();
    if (trimmedCode.length !== 6) {
      setError('O código da turma deve conter exatamente 6 caracteres.');
      return;
    }

    try {
      setVerifying(true);
      const q = query(collection(db, 'classes'), where('code', '==', trimmedCode));
      const snap = await getDocs(q);
      
      if (snap.empty) {
        setError('Turma não encontrada. Verifique o código e tente novamente.');
        setVerifying(false);
        return;
      }
      
      if (appUser) {
        const userRef = doc(db, 'users', appUser.id);
        await updateDoc(userRef, { classCode: trimmedCode });
      }
      
      sessionStorage.setItem('sessionClassCode', trimmedCode);
      setSessionVerified(true);
    } catch (err) {
      console.error(err);
      setError('Erro ao validar o código. Tente novamente.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 max-w-md w-full text-center space-y-6">
        <div className="flex justify-center">
          <div className={`inline-flex p-4 rounded-2xl ${theme.primaryBgLight} ${theme.primaryTextLight}`}>
            {branding.logoUrl ? (
              <img src={branding.logoUrl} alt="Logo" className="w-12 h-12 object-contain" referrerPolicy="no-referrer" />
            ) : (
              <BookOpen className="w-8 h-8" />
            )}
          </div>
        </div>
        
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Código da Turma Requerido</h1>
          <p className="text-slate-500 text-sm mt-2">
            Olá, <span className="font-bold text-slate-800">{appUser?.name}</span>! Insira o código da turma fornecido pelo seu professor para acessar o portal do <span className="font-bold text-indigo-600" style={{ color: `var(--color-${theme.activeColorName}-600)` }}>{branding.appName}</span>.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 pl-1">Código de Acesso</label>
            <input
              type="text"
              required
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="Digite o código"
              className={`w-full text-center text-slate-950 font-mono font-black tracking-widest text-xl px-4 py-3.5 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-slate-50 focus:bg-white transition`}
            />
          </div>

          {error && (
            <p className="text-red-600 text-xs font-medium bg-red-50 p-2.5 rounded-lg border border-red-100 text-center">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={verifying}
            className={`w-full cursor-pointer text-white font-bold py-3.5 px-4 rounded-xl transition disabled:opacity-50 shadow-sm ${theme.primaryBg} ${theme.primaryHoverBg}`}
          >
            {verifying ? 'Validando...' : 'Entrar na Turma'}
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 flex justify-center">
          <button
            onClick={() => logout()}
            className="text-xs font-bold text-slate-400 hover:text-red-500 transition focus:outline-none cursor-pointer"
          >
            Sair e usar outra conta
          </button>
        </div>
      </div>
    </div>
  );
}

function ProtectedRoute({ children, reqRole }: { children: React.ReactNode, reqRole?: 'teacher' | 'student' }) {
  const { user, appUser, loading } = useAuth();

  if (loading) return <div>Loading...</div>;
  if (!user || !appUser) return <Navigate to="/login" replace />;
  
  return (
    <BlockedGate>
      {reqRole && appUser.role !== reqRole ? (
        <Navigate to="/" replace />
      ) : appUser.role === 'student' ? (
        <ClassCodeGate>{children}</ClassCodeGate>
      ) : (
        children
      )}
    </BlockedGate>
  );
}

function MainSplitter() {
  const { appUser, loading } = useAuth();
  if (loading) return <div>Loading...</div>;
  if (!appUser) return <Navigate to="/login" replace />;

  return (
    <BlockedGate>
      {appUser.role === 'teacher' ? (
        <Navigate to="/admin" replace />
      ) : (
        <Navigate to="/student" replace />
      )}
    </BlockedGate>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrandingProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<MainSplitter />} />
            
            <Route path="/" element={<Layout />}>
              {/* Teacher Routes */}
              <Route path="admin" element={
                <ProtectedRoute reqRole="teacher">
                  <TeacherDashboard />
                </ProtectedRoute>
              } />
              <Route path="admin/activity/new" element={
                <ProtectedRoute reqRole="teacher">
                  <ActivityBuilder />
                </ProtectedRoute>
              } />
              <Route path="admin/activity/:id/edit" element={
                <ProtectedRoute reqRole="teacher">
                  <ActivityBuilder />
                </ProtectedRoute>
              } />
              <Route path="admin/activity/:id/submissions" element={
                <ProtectedRoute reqRole="teacher">
                  <ActivitySubmissions />
                </ProtectedRoute>
              } />

              {/* Student Routes */}
              <Route path="student" element={
                <ProtectedRoute reqRole="student">
                  <StudentDashboard />
                </ProtectedRoute>
              } />
              <Route path="activity/:id" element={
                <ProtectedRoute>
                  <ActivityPlayer />
                </ProtectedRoute>
              } />
            </Route>
          </Routes>
        </BrowserRouter>
      </BrandingProvider>
    </AuthProvider>
  );
}
