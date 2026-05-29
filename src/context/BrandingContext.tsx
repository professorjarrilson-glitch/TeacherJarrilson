import React, { createContext, useContext, useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Branding } from '../types';
import { useAuth } from './AuthContext';

export interface BrandTheme {
  primaryBg: string;
  primaryText: string;
  primaryHoverBg: string;
  primaryFocusRing: string;
  primaryBgLight: string;
  primaryTextLight: string;
  primaryBorderLight: string;
  primaryBorder: string;
  primaryTextDark: string;
  activeColorName: string;
}

const colorThemes: Record<string, BrandTheme> = {
  indigo: {
    primaryBg: 'bg-indigo-600',
    primaryText: 'text-indigo-600',
    primaryHoverBg: 'hover:bg-indigo-700',
    primaryFocusRing: 'focus:ring-indigo-500',
    primaryBgLight: 'bg-indigo-50',
    primaryTextLight: 'text-indigo-600',
    primaryBorderLight: 'border-indigo-100',
    primaryBorder: 'border-indigo-600',
    primaryTextDark: 'text-indigo-900',
    activeColorName: 'indigo'
  },
  blue: {
    primaryBg: 'bg-blue-600',
    primaryText: 'text-blue-600',
    primaryHoverBg: 'hover:bg-blue-700',
    primaryFocusRing: 'focus:ring-blue-500',
    primaryBgLight: 'bg-blue-50',
    primaryTextLight: 'text-blue-600',
    primaryBorderLight: 'border-blue-100',
    primaryBorder: 'border-blue-600',
    primaryTextDark: 'text-blue-950',
    activeColorName: 'blue'
  },
  emerald: {
    primaryBg: 'bg-emerald-600',
    primaryText: 'text-emerald-600',
    primaryHoverBg: 'hover:bg-emerald-700',
    primaryFocusRing: 'focus:ring-emerald-500',
    primaryBgLight: 'bg-emerald-50',
    primaryTextLight: 'text-emerald-700',
    primaryBorderLight: 'border-emerald-100',
    primaryBorder: 'border-emerald-600',
    primaryTextDark: 'text-emerald-950',
    activeColorName: 'emerald'
  },
  violet: {
    primaryBg: 'bg-violet-600',
    primaryText: 'text-violet-600',
    primaryHoverBg: 'hover:bg-violet-700',
    primaryFocusRing: 'focus:ring-violet-500',
    primaryBgLight: 'bg-violet-50',
    primaryTextLight: 'text-violet-600',
    primaryBorderLight: 'border-violet-100',
    primaryBorder: 'border-violet-600',
    primaryTextDark: 'text-violet-950',
    activeColorName: 'violet'
  },
  rose: {
    primaryBg: 'bg-rose-600',
    primaryText: 'text-rose-600',
    primaryHoverBg: 'hover:bg-rose-700',
    primaryFocusRing: 'focus:ring-rose-500',
    primaryBgLight: 'bg-rose-50',
    primaryTextLight: 'text-rose-600',
    primaryBorderLight: 'border-rose-100',
    primaryBorder: 'border-rose-600',
    primaryTextDark: 'text-rose-950',
    activeColorName: 'rose'
  },
  amber: {
    primaryBg: 'bg-amber-500',
    primaryText: 'text-amber-600',
    primaryHoverBg: 'hover:bg-amber-600',
    primaryFocusRing: 'focus:ring-amber-500',
    primaryBgLight: 'bg-amber-50',
    primaryTextLight: 'text-amber-800',
    primaryBorderLight: 'border-amber-100',
    primaryBorder: 'border-amber-500',
    primaryTextDark: 'text-amber-950',
    activeColorName: 'amber'
  }
};

interface BrandingContextType {
  branding: Branding;
  theme: BrandTheme;
  loading: boolean;
  updateBranding: (newBranding: Partial<Branding>) => Promise<void>;
}

const BrandingContext = createContext<BrandingContextType>({
  branding: { appName: 'LinguaFlow', updatedBy: '', updatedAt: 0 },
  theme: colorThemes.indigo,
  loading: true,
  updateBranding: async () => {}
});

export const useBranding = () => useContext(BrandingContext);

export const BrandingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { appUser } = useAuth();
  const [branding, setBranding] = useState<Branding>({
    appName: 'LinguaFlow',
    primaryColor: 'indigo',
    updatedBy: 'system',
    updatedAt: Date.now()
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Listen to real-time changes in settings/branding
    const brandingRef = doc(db, 'settings', 'branding');
    const unsub = onSnapshot(brandingRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Branding;
        setBranding({
          appName: data.appName || 'LinguaFlow',
          logoUrl: data.logoUrl || '',
          primaryColor: data.primaryColor || 'indigo',
          secondaryColor: data.secondaryColor || '',
          updatedBy: data.updatedBy || 'teacher',
          updatedAt: data.updatedAt || Date.now()
        });
      } else {
        // Doc doesn't exist yet, we stick to defaults
        setBranding({
          appName: 'LinguaFlow',
          primaryColor: 'indigo',
          logoUrl: '',
          updatedBy: 'system',
          updatedAt: Date.now()
        });
      }
      setLoading(false);
    }, (err) => {
      console.error('Error fetching branding settings:', err);
      setLoading(false);
    });

    return unsub;
  }, []);

  const updateBranding = async (newBranding: Partial<Branding>) => {
    const brandingRef = doc(db, 'settings', 'branding');
    const updatedPayload = {
      appName: newBranding.appName ?? branding.appName,
      logoUrl: newBranding.logoUrl ?? branding.logoUrl ?? '',
      primaryColor: newBranding.primaryColor ?? branding.primaryColor ?? 'indigo',
      secondaryColor: newBranding.secondaryColor ?? branding.secondaryColor ?? '',
      updatedBy: appUser?.name || 'teacher',
      updatedAt: Date.now()
    };
    await setDoc(brandingRef, updatedPayload);
    setBranding(updatedPayload);
  };

  const activeTheme = colorThemes[branding.primaryColor || 'indigo'] || colorThemes.indigo;

  return (
    <BrandingContext.Provider value={{
      branding,
      theme: activeTheme,
      loading,
      updateBranding
    }}>
      {children}
    </BrandingContext.Provider>
  );
};
