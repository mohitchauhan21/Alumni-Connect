'use client';
import { ChevronLeft, ChevronRight, Database, Search, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Card, EmptyState, PageHeader, Spinner, useToast } from '@/components/ui';
import { post } from '@/lib/api';
import { useApi } from '@/lib/hooks';

type Res = { total: number; matching: number; page: number; pageSize: number; pages: number; records: { id: string; rollNumber: string; fullName: string; graduationYear: number; degree: string; department: string; source: string }[] };

export default function RecordsPage() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  // Search waits for a pause in typing, and always starts again from page 1.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, loading, reload } = useApi<Res>(`/alumni/records?q=${encodeURIComponent(search)}&page=${page}`);
  const rows = data?.records ?? [];
  const pageSize = data?.pageSize ?? 50;
  const first = data && data.matching ? (data.page - 1) * pageSize + 1 : 0;
  const last = data ? Math.min(data.page * pageSize, data.matching) : 0;

  async function importFile(f: File) {
    setBusy(true);
    try {
      const csv = await f.text();
      const r = await post<{ imported: number; created: number; updated: number }>('/alumni/records/import', { csv });
      toast(`Imported ${r.imported} rows (${r.created} new, ${r.updated} updated)`);
      setPage(1);
      reload();
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  }

  return (
    <>
      <PageHeader icon={Database} eyebrow="Data" title="Institution records" subtitle="The alumni register that verification claims are matched against. Import from your ERP as CSV." />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Card
          title={`Records${data ? ` (${data.total.toLocaleString('en-IN')})` : ''}`}
          actions={
            <label className="relative block">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <input className="input w-56 py-1.5 pl-8" placeholder="Search name or roll no." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search records" />
            </label>
          }
        >
          {loading && !data ? (
            <div className="py-10 text-center">
              <Spinner />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState title={search ? 'No records match your search' : 'No records yet'} body={search ? 'Try a roll number or part of a name.' : 'Import the alumni register as a CSV to get started.'} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="text-left text-xs uppercase text-ink-500">
                    <tr>
                      <th className="py-2 pr-3">Roll no.</th>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Year</th>
                      <th className="py-2 pr-3">Programme</th>
                      <th className="py-2">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="border-t border-ink-100">
                        <td className="py-2 pr-3 font-mono text-xs">{r.rollNumber}</td>
                        <td className="py-2 pr-3">{r.fullName}</td>
                        <td className="py-2 pr-3 tabular-nums">{r.graduationYear}</td>
                        <td className="py-2 pr-3 text-ink-600">
                          {r.degree} {r.department}
                        </td>
                        <td className="py-2 text-xs text-ink-500">{r.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4 text-[13px] text-ink-500">
                <span>
                  Showing <span className="font-medium text-ink-800 tabular-nums">{first}–{last}</span> of <span className="font-medium text-ink-800 tabular-nums">{data!.matching.toLocaleString('en-IN')}</span>
                  {search && ' matching'}
                </span>
                <div className="flex items-center gap-2">
                  <button className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setPage(page - 1)} disabled={page <= 1 || loading} aria-label="Previous page">
                    <ChevronLeft size={14} /> Prev
                  </button>
                  <span className="tabular-nums">
                    Page {data!.page} of {data!.pages}
                  </span>
                  <button className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setPage(page + 1)} disabled={page >= data!.pages || loading} aria-label="Next page">
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </>
          )}
        </Card>

        <Card>
          <input
            ref={file}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importFile(f);
            }}
          />
          <button className="btn-primary w-full" disabled={busy} onClick={() => file.current?.click()}>
            {busy ? <Spinner /> : <Upload size={15} />} Import CSV
          </button>
          <p className="mt-3 text-[12px] leading-relaxed text-ink-500">
            Columns: rollNumber, fullName, graduationYear, degree, department, and optionally dateOfBirth (YYYY-MM-DD). Existing roll numbers are updated.
          </p>
        </Card>
      </div>
    </>
  );
}
