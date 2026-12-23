const BOOKING_STYLES: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pending', color: 'text-[#8C5B1A]' },
  confirmed: { label: 'Confirmed', color: 'text-[#2D5A3D]' },
  checked_in: { label: 'Checked In', color: 'text-[#264E70]' },
  checked_out: { label: 'Checked Out', color: 'text-[#5C4F43]' },
  cancelled: { label: 'Cancelled', color: 'text-[#9B2C2C]' },
};

const PAYMENT_STYLES: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pay at Hotel', color: 'text-[#8C5B1A]' },
  awaiting_payment: { label: 'Awaiting Payment', color: 'text-[#8C5B1A]' },
  completed: { label: 'Paid', color: 'text-[#2D5A3D]' },
  refunded: { label: 'Refunded', color: 'text-[#5C4F43]' },
  failed: { label: 'Void / Failed', color: 'text-[#9B2C2C]' },
};

export function BookingStatusLabel({ status }: { status: string }) {
  const entry = BOOKING_STYLES[status] || { label: status, color: 'text-[#5C4F43]' };
  return <span className={`text-xs font-medium whitespace-nowrap ${entry.color}`}>{entry.label}</span>;
}

export function PaymentStatusLabel({ status }: { status: string }) {
  const entry = PAYMENT_STYLES[status] || { label: status, color: 'text-[#5C4F43]' };
  return <span className={`text-xs font-medium whitespace-nowrap ${entry.color}`}>{entry.label}</span>;
}
