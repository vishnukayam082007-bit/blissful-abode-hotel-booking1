export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  role: 'customer' | 'admin';
  is_active?: boolean;
  created_at?: string;
}

export interface Room {
  id: number;
  room_code: string;
  name: string;
  room_type: 'Standard Room' | 'Deluxe Room' | 'Premium Room' | 'Executive Suite' | 'Family Suite';
  description: string;
  price_per_night: number;
  max_guests: number;
  max_adults: number;
  max_children: number;
  bed_type: string;
  area_sqft: number;
  total_units: number;
  available_units: number;
  amenities: string[];
  primary_image: string;
  is_featured: boolean;
  status: 'available' | 'maintenance' | 'inactive';
  created_at?: string;
}

export interface RoomImage {
  id: number;
  image_url: string;
  caption: string | null;
  sort_order: number;
}

export interface Review {
  id: number;
  room_id: number | null;
  room_name?: string | null;
  guest_name: string;
  guest_location: string | null;
  rating: number;
  title: string | null;
  comment: string;
  created_at: string;
}

export interface Booking {
  id: number;
  booking_ref: string;
  payment_ref?: string | null;
  user_id: number | null;
  room_id: number;
  room_name?: string;
  room_type?: string;
  primary_image?: string;
  bed_type?: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  check_in: string;
  check_out: string;
  nights: number;
  adults: number;
  children: number;
  num_rooms: number;
  price_per_night: number;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  special_requests: string | null;
  status: 'pending' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled';
  payment_method: 'pay_at_hotel' | 'online_gateway';
  payment_status: 'pending' | 'awaiting_payment' | 'completed' | 'refunded' | 'failed';
  payment_channel?: string | null;
  payment_notes?: string | null;
  cancellation_reason?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  gateway_configured?: boolean;
}

export interface Payment {
  id: number;
  payment_ref: string;
  booking_id: number;
  booking_ref?: string;
  customer_name?: string;
  customer_email?: string;
  room_name?: string;
  amount: number;
  currency: string;
  method: string;
  status: 'pending' | 'awaiting_payment' | 'completed' | 'refunded' | 'failed';
  gateway_payment_id?: string | null;
  notes?: string | null;
  paid_at?: string | null;
  created_at: string;
}

export interface HotelSettings {
  hotel_name: string;
  tagline: string;
  tax_rate_percent: string;
  currency_symbol: string;
  currency_code: string;
  check_in_time: string;
  check_out_time: string;
  cancellation_hours: string;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  payment_gateway_configured: string;
  payment_gateway_provider: string;
}
