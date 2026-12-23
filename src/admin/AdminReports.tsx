import { useEffect, useState, useCallback } from 'react';
import { Download } from 'lucide-react';
import { apiRequest, downloadProtectedCsv } from '../services/api';
import { useToast } from '../context/ToastContext';

const REPORT_TYPES = [
  { id: 'daily_bookings', label: 'Daily Bookings' },
  { id: 'monthly_revenue', label: 'Monthly Revenue' },
  { id: 'yearly_revenue', label: 'Yearly Revenue' },
  { id: 'room_occupancy', label: 'Room Occupancy' },
  { id: 'customer_bookings', label: 'Customer Bookings' },
  { id: 'payments', label: 'Payment Ledger' },
] as const;

interface ReportData {
  title: string;
  type: string;
  headers: string[];
  rows: Record<string, unknown>[];
}

export function AdminReports() {
  const { notify } = useToast();
  const [selectedType, setSelectedType] = useState<string>('monthly_revenue');
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<ReportData>(`/api/admin/reports/${selectedType}`);
      setReport(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load report.', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedType, notify]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleDownloadCsv = async () => {
    try {
      await downloadProtectedCsv(
        `/api/admin/reports/${selectedType}?format=csv`,
        `blissful-abode-${selectedType}.csv`
      );
      notify('CSV report downloaded.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to export CSV.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DDD0] pb-6">
        <div>
          <p className="text-xs font-medium text-[#7A583B] mb-1">Analytics &amp; Exports</p>
          <h1 className="font-serif text-4xl font-medium text-[#2B1E16]">Hotel Reports</h1>
        </div>
        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2B1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2C20]"
        >
          <Download className="w-3.5 h-3.5" />
          Download CSV
        </button>
      </header>

      <div className="flex flex-wrap items-center gap-1 bg-[#F2ECE2] border border-[#E6DDD0] p-1 w-fit">
        {REPORT_TYPES.map((rt) => (
          <button
            key={rt.id}
            type="button"
            onClick={() => setSelectedType(rt.id)}
            className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              selectedType === rt.id ? 'bg-white text-[#2B1E16]' : 'text-[#5C4F43] hover:text-[#2B1E16]'
            }`}
          >
            {rt.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E6DDD0] overflow-x-auto">
        {loading || !report ? (
          <div className="p-8 text-sm text-[#6E6053]">Generating report...</div>
        ) : (
          <>
            <div className="px-6 py-4 border-b border-[#E6DDD0]">
              <h2 className="font-serif text-2xl text-[#2B1E16]">{report.title}</h2>
              <p className="text-xs text-[#6E6053] tabular-nums">{report.rows.length} row(s)</p>
            </div>
            {report.rows.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#6E6053]">No data available for this report yet.</div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF7F2] text-xs text-[#6E6053] border-b border-[#E6DDD0]">
                  <tr>
                    {report.headers.map((header) => (
                      <th key={header} className="py-3 px-4 font-medium whitespace-nowrap">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DC]">
                  {report.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#FAF7F2]">
                      {Object.values(row).map((val, cIdx) => (
                        <td key={cIdx} className="py-3 px-4 text-xs text-[#2B1E16] font-mono tabular-nums whitespace-nowrap">
                          {val === null || val === undefined ? '—' : String(val)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>
    </div>
  );
}
