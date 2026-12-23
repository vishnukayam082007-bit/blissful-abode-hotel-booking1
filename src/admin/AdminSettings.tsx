import React, { useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../services/api';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';

interface ContactMessage {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'replied';
  created_at: string;
}

export function AdminSettings() {
  const { settings, refreshSettings } = useSettings();
  const { notify } = useToast();

  const [hotelName, setHotelName] = useState(settings.hotel_name);
  const [tagline, setTagline] = useState(settings.tagline);
  const [taxRate, setTaxRate] = useState(settings.tax_rate_percent);
  const [checkInTime, setCheckInTime] = useState(settings.check_in_time);
  const [checkOutTime, setCheckOutTime] = useState(settings.check_out_time);
  const [cancellationHours, setCancellationHours] = useState(settings.cancellation_hours);
  const [contactEmail, setContactEmail] = useState(settings.contact_email);
  const [contactPhone, setContactPhone] = useState(settings.contact_phone);
  const [contactAddress, setContactAddress] = useState(settings.contact_address);
  const [saving, setSaving] = useState(false);

  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(true);

  useEffect(() => {
    setHotelName(settings.hotel_name);
    setTagline(settings.tagline);
    setTaxRate(settings.tax_rate_percent);
    setCheckInTime(settings.check_in_time);
    setCheckOutTime(settings.check_out_time);
    setCancellationHours(settings.cancellation_hours);
    setContactEmail(settings.contact_email);
    setContactPhone(settings.contact_phone);
    setContactAddress(settings.contact_address);
  }, [settings]);

  const loadMessages = useCallback(async () => {
    setLoadingMsgs(true);
    try {
      const res = await apiRequest<{ messages: ContactMessage[] }>('/api/admin/messages');
      setMessages(res.messages);
    } catch {
      // Quietly ignore
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/settings', {
        method: 'PUT',
        body: {
          hotel_name: hotelName,
          tagline,
          tax_rate_percent: Number(taxRate),
          check_in_time: checkInTime,
          check_out_time: checkOutTime,
          cancellation_hours: Number(cancellationHours),
          contact_email: contactEmail,
          contact_phone: contactPhone,
          contact_address: contactAddress,
        },
      });
      await refreshSettings();
      notify(res.message, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateMsgStatus = async (id: number, status: ContactMessage['status']) => {
    try {
      await apiRequest(`/api/admin/messages/${id}`, { method: 'PATCH', body: { status } });
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
      notify('Message status updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  return (
    <div className="space-y-10">
      <header className="border-b border-[#E6DDD0] pb-6">
        <p className="text-xs font-medium text-[#7A583B] mb-1">Configuration</p>
        <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">Hotel Settings &amp; Inbox</h1>
      </header>

      <form onSubmit={handleSave} className="bg-white border border-[#E6DDD0] p-6 sm:p-8 space-y-5 max-w-3xl">
        <h2 className="font-serif text-2xl text-[#2B1E16]">Property Rules &amp; Contact</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#6E6053] mb-1">Hotel Name</label>
            <input value={hotelName} onChange={(e) => setHotelName(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6E6053] mb-1">Tagline</label>
            <input value={tagline} onChange={(e) => setTagline(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6E6053] mb-1">Tax Rate (%)</label>
            <input type="number" min={0} max={40} step="0.5" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="w-full px-3 py-2 text-sm font-mono bg-[#FAF7F2] border border-[#DDD2C2]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6E6053] mb-1">Cancellation Window (Hours)</label>
            <input type="number" min={0} max={720} value={cancellationHours} onChange={(e) => setCancellationHours(e.target.value)} className="w-full px-3 py-2 text-sm font-mono bg-[#FAF7F2] border border-[#DDD2C2]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6E6053] mb-1">Check-in Time</label>
            <input value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6E6053] mb-1">Check-out Time</label>
            <input value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6E6053] mb-1">Reservations Email</label>
            <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6E6053] mb-1">Telephone</label>
            <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#6E6053] mb-1">Street Address</label>
          <input value={contactAddress} onChange={(e) => setContactAddress(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]" />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20] disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      <div className="bg-white border border-[#E6DDD0]">
        <div className="px-6 py-4 border-b border-[#E6DDD0]">
          <h2 className="font-serif text-2xl text-[#2B1E16]">Contact Inquiries ({messages.length})</h2>
        </div>
        {loadingMsgs ? (
          <div className="p-6 text-sm text-[#6E6053]">Loading messages...</div>
        ) : messages.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#6E6053]">No contact messages received yet.</div>
        ) : (
          <div className="divide-y divide-[#EFE8DC]">
            {messages.map((msg) => (
              <div key={msg.id} className="p-6 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-[#2B1E16]">{msg.subject}</p>
                    <p className="text-xs text-[#6E6053]">
                      {msg.name} · {msg.email}{msg.phone ? ` · ${msg.phone}` : ''} · {msg.created_at.slice(0, 10)}
                    </p>
                  </div>
                  <select
                    value={msg.status}
                    onChange={(e) => updateMsgStatus(msg.id, e.target.value as ContactMessage['status'])}
                    className="px-2.5 py-1 text-xs bg-[#FAF7F2] border border-[#DDD2C2]"
                  >
                    <option value="new">New</option>
                    <option value="read">Read</option>
                    <option value="replied">Replied</option>
                  </select>
                </div>
                <p className="text-sm text-[#5C4F43] leading-relaxed">{msg.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
