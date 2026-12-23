import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../services/api';
import type { HotelSettings } from '../types';

const DEFAULT_SETTINGS: HotelSettings = {
  hotel_name: 'Blissful Abode',
  tagline: 'Your Comfort, Our Priority.',
  tax_rate_percent: '12',
  currency_symbol: '$',
  currency_code: 'USD',
  check_in_time: '3:00 PM',
  check_out_time: '11:00 AM',
  cancellation_hours: '24',
  contact_email: 'reservations@blissfulabode.com',
  contact_phone: '+1 (415) 890-4210',
  contact_address: '428 Olive Grove Terrace, Carmel Valley, CA 93924',
  payment_gateway_configured: 'false',
  payment_gateway_provider: 'none',
};

interface SettingsContextValue {
  settings: HotelSettings;
  taxRatePercent: number;
  refreshSettings: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  taxRatePercent: 12,
  refreshSettings: async () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<HotelSettings>(DEFAULT_SETTINGS);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await apiRequest<{ settings: Partial<HotelSettings> }>('/api/settings');
      setSettings((prev) => ({ ...prev, ...res.settings }));
    } catch {
      // Keep default settings if unreachable temporarily
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const taxRatePercent = Number.isFinite(Number(settings.tax_rate_percent))
    ? Number(settings.tax_rate_percent)
    : 12;

  return (
    <SettingsContext.Provider value={{ settings, taxRatePercent, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
