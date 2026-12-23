import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Upload, X } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { apiRequest } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { Room } from '../types';

const ROOM_TYPES = [
  'Standard Room',
  'Deluxe Room',
  'Premium Room',
  'Executive Suite',
  'Family Suite',
] as const;

const DEFAULT_IMAGES = [
  '/src/assets/images/room_standard_suite_1797990463756.jpg',
  '/src/assets/images/room_deluxe_king_1797990465544.jpg',
  '/src/assets/images/room_premium_panoramic_1797990465287.jpg',
  '/src/assets/images/room_executive_suite_1797990463509.jpg',
  '/src/assets/images/room_family_suite_1797990463598.jpg',
];

interface RoomFormState {
  room_code: string;
  name: string;
  room_type: typeof ROOM_TYPES[number];
  description: string;
  price_per_night: number;
  max_guests: number;
  max_adults: number;
  max_children: number;
  bed_type: string;
  area_sqft: number;
  total_units: number;
  amenitiesText: string;
  primary_image: string;
  is_featured: boolean;
  status: 'available' | 'maintenance' | 'inactive';
}

const EMPTY_FORM: RoomFormState = {
  room_code: '',
  name: '',
  room_type: 'Deluxe Room',
  description: '',
  price_per_night: 250,
  max_guests: 2,
  max_adults: 2,
  max_children: 1,
  bed_type: '1 King Bed',
  area_sqft: 420,
  total_units: 4,
  amenitiesText: 'High-Speed Wi-Fi, Rain Shower, Breakfast Included',
  primary_image: DEFAULT_IMAGES[1],
  is_featured: false,
  status: 'available',
};

export function AdminRooms() {
  const { notify } = useToast();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [form, setForm] = useState<RoomFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingForId, setUploadingForId] = useState<number | null>(null);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ rooms: Room[] }>('/api/rooms?includeAll=true&limit=50');
      setRooms(res.rooms);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load rooms.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const openCreate = () => {
    setEditingRoom(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (room: Room) => {
    setEditingRoom(room);
    setForm({
      room_code: room.room_code,
      name: room.name,
      room_type: room.room_type,
      description: room.description,
      price_per_night: room.price_per_night,
      max_guests: room.max_guests,
      max_adults: room.max_adults,
      max_children: room.max_children,
      bed_type: room.bed_type,
      area_sqft: room.area_sqft,
      total_units: room.total_units,
      amenitiesText: room.amenities.join(', '),
      primary_image: room.primary_image,
      is_featured: room.is_featured,
      status: room.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const amenities = form.amenitiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      room_code: form.room_code,
      name: form.name,
      room_type: form.room_type,
      description: form.description,
      price_per_night: Number(form.price_per_night),
      max_guests: Number(form.max_guests),
      max_adults: Number(form.max_adults),
      max_children: Number(form.max_children),
      bed_type: form.bed_type,
      area_sqft: Number(form.area_sqft),
      total_units: Number(form.total_units),
      amenities: amenities.length > 0 ? amenities : ['High-Speed Wi-Fi'],
      primary_image: form.primary_image,
      is_featured: form.is_featured,
      status: form.status,
    };

    try {
      if (editingRoom) {
        await apiRequest(`/api/rooms/${editingRoom.id}`, { method: 'PUT', body: payload });
        notify('Room updated successfully.', 'success');
      } else {
        await apiRequest('/api/rooms', { method: 'POST', body: payload });
        notify('New room created successfully.', 'success');
      }
      setModalOpen(false);
      await loadRooms();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save room.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (room: Room) => {
    try {
      const res = await apiRequest<{ message: string }>(`/api/rooms/${room.id}`, { method: 'DELETE' });
      notify(res.message, 'success');
      await loadRooms();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete room.', 'error');
    }
  };

  const handleImageUpload = async (roomId: number, file: File) => {
    setUploadingForId(roomId);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('caption', 'Uploaded room photograph');
      formData.append('setPrimary', 'true');
      await apiRequest(`/api/rooms/${roomId}/images`, {
        method: 'POST',
        body: formData,
      });
      notify('Room image uploaded and set as primary.', 'success');
      await loadRooms();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setUploadingForId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DDD0] pb-6">
        <div>
          <p className="text-xs font-medium text-[#7A583B] mb-1">Inventory Management</p>
          <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">Rooms &amp; Suites</h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2C20]"
        >
          <Plus className="w-4 h-4" />
          Add New Room
        </button>
      </header>

      {loading ? (
        <div className="h-64 bg-white border border-[#E6DDD0] animate-pulse" />
      ) : (
        <div className="bg-white border border-[#E6DDD0] overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF7F2] text-xs text-[#6E6053] border-b border-[#E6DDD0]">
              <tr>
                <th className="py-3 px-4 font-medium">Room</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium text-right">Rate / Night</th>
                <th className="py-3 px-4 font-medium text-right">Units</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DC]">
              {rooms.map((room) => (
                <tr key={room.id} className="hover:bg-[#FAF7F2]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <SafeImage src={room.primary_image} alt={room.name} className="w-16 h-12 object-cover shrink-0 bg-[#F2ECE2]" />
                      <div>
                        <p className="font-medium text-[#2B1E16]">{room.name}</p>
                        <p className="font-mono text-xs text-[#6E6053]">{room.room_code}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[#5C4F43] whitespace-nowrap">{room.room_type}</td>
                  <td className="py-3 px-4 font-mono text-xs text-right tabular-nums text-[#2B1E16]">
                    ${Number(room.price_per_night).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-right tabular-nums text-[#5C4F43]">
                    {room.total_units}
                  </td>
                  <td className="py-3 px-4 text-xs capitalize text-[#2B1E16]">
                    {room.status}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <label className="cursor-pointer p-2 text-[#5C4F43] hover:text-[#2B1E16] border border-[#E6DDD0]" title="Upload image">
                        <Upload className="w-3.5 h-3.5" />
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploadingForId === room.id}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleImageUpload(room.id, f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => openEdit(room)}
                        className="p-2 text-[#5C4F43] hover:text-[#2B1E16] border border-[#E6DDD0]"
                        aria-label={`Edit ${room.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(room)}
                        className="p-2 text-[#9B2C2C] hover:bg-[#FFF5F5] border border-[#E8C5C5]"
                        aria-label={`Delete ${room.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1E150F]/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#E6DDD0] max-w-2xl w-full p-6 sm:p-8 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#EFE8DC] mb-6">
              <h2 className="font-serif text-3xl text-[#2B1E16]">
                {editingRoom ? 'Edit Room' : 'Add New Room'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#6E6053] hover:text-[#2B1E16]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#6E6053] mb-1">Room Code</label>
                  <input
                    required
                    value={form.room_code}
                    onChange={(e) => setForm({ ...form, room_code: e.target.value })}
                    placeholder="BA-STD-102"
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FAF7F2] border border-[#DDD2C2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E6053] mb-1">Category</label>
                  <select
                    value={form.room_type}
                    onChange={(e) => setForm({ ...form, room_type: e.target.value as typeof ROOM_TYPES[number] })}
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                  >
                    {ROOM_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6E6053] mb-1">Room Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Olive Courtyard Suite"
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6E6053] mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#6E6053] mb-1">Price / Night</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.price_per_night}
                    onChange={(e) => setForm({ ...form, price_per_night: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FAF7F2] border border-[#DDD2C2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E6053] mb-1">Inventory Units</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.total_units}
                    onChange={(e) => setForm({ ...form, total_units: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FAF7F2] border border-[#DDD2C2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E6053] mb-1">Max Guests</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.max_guests}
                    onChange={(e) => setForm({ ...form, max_guests: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FAF7F2] border border-[#DDD2C2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E6053] mb-1">Area (sq ft)</label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={form.area_sqft}
                    onChange={(e) => setForm({ ...form, area_sqft: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FAF7F2] border border-[#DDD2C2]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#6E6053] mb-1">Bed Type</label>
                  <input
                    required
                    value={form.bed_type}
                    onChange={(e) => setForm({ ...form, bed_type: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E6053] mb-1">Max Adults</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.max_adults}
                    onChange={(e) => setForm({ ...form, max_adults: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FAF7F2] border border-[#DDD2C2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E6053] mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as RoomFormState['status'] })}
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                  >
                    <option value="available">Available</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6E6053] mb-1">Amenities (comma-separated)</label>
                <input
                  required
                  value={form.amenitiesText}
                  onChange={(e) => setForm({ ...form, amenitiesText: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6E6053] mb-1">Primary Image URL or Asset Path</label>
                <input
                  required
                  value={form.primary_image}
                  onChange={(e) => setForm({ ...form, primary_image: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF7F2] border border-[#DDD2C2]"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#2B1E16] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                  className="accent-[#2B1E16]"
                />
                Feature this room on the Home Page
              </label>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#EFE8DC]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 border border-[#D8CBB8] text-xs font-medium text-[#2B1E16]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2C20] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingRoom ? 'Update Room' : 'Create Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
