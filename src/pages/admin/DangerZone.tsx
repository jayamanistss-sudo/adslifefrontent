import { useEffect, useState, useCallback, useMemo } from 'react';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';
import { api, endpoints } from '../../utils/api';
import toast from 'react-hot-toast';
import BackButton from '../../components/BackButton';
import { Modal } from '../../components/ui/Modal';
import { usePermissionStore } from '../../store/usePermissionStore';
import AccessDenied from '../AccessDenied';

interface TableRow {
  table_name: string;
  row_count: number;
  is_config: boolean;
}

const CONFIRM_PHRASE = 'TRUNCATE';

export default function DangerZone() {
  const { isSuperAdmin } = usePermissionStore();
  const [tables, setTables] = useState<TableRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get(endpoints.dangerZoneTables);
      if (r.data.success) setTables(r.data.data);
    } catch {
      toast.error('Failed to load tables');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (isSuperAdmin) load(); }, [isSuperAdmin, load]);

  const totalSelectedRows = useMemo(
    () => tables.filter((t) => selected.has(t.table_name)).reduce((sum, t) => sum + t.row_count, 0),
    [tables, selected],
  );

  if (!isSuperAdmin) return <AccessDenied />;

  const toggle = (name: string) => {
    setSelected((s) => {
      const copy = new Set(s);
      if (copy.has(name)) copy.delete(name); else copy.add(name);
      return copy;
    });
  };

  const selectAll = () => setSelected(new Set(tables.map((t) => t.table_name)));
  const selectNone = () => setSelected(new Set());
  const selectNonConfig = () => setSelected(new Set(tables.filter((t) => !t.is_config).map((t) => t.table_name)));

  const runTruncate = async () => {
    if (confirmText !== CONFIRM_PHRASE) return;
    setRunning(true);
    try {
      const res = await api.post(endpoints.dangerZoneTruncate, {
        tables: [...selected],
        confirm: confirmText,
      });
      if (!res.data.success) throw new Error(res.data.error);
      toast.success(res.data.message ?? 'Tables truncated');
      setConfirmOpen(false);
      setConfirmText('');
      setSelected(new Set());
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? err?.message ?? 'Truncate failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="pb-8">
      <BackButton to="/admin/dashboard" label="Admin Panel" />

      <div className="page-header mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-red-500/10">
            <AlertTriangle size={20} className="text-red-500" />
          </div>
          <div>
            <h1 className="page-title">Danger Zone</h1>
            <p className="page-subtitle">Permanently empty database tables — this cannot be undone</p>
          </div>
        </div>
        <button onClick={load} disabled={loading} className="btn btn-secondary btn-sm">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="bg-red-500/5 border border-red-500/20 rounded-2xl p-4 mb-5 flex gap-3 text-sm text-[var(--text-secondary)]">
        <AlertTriangle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
        <span>
          Truncating a table permanently deletes every row in it, with no backup and no undo. Tables marked <span className="badge badge-accent text-[10px]">config</span> are
          app catalog data (categories, plans, settings) — emptying them will break parts of the app until re-seeded.
          Truncating <code className="font-mono text-xs">users</code> always keeps your own login row so you can't lock yourself out.
        </span>
      </div>

      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <button onClick={selectAll} className="btn btn-secondary btn-sm">Select all</button>
        <button onClick={selectNonConfig} className="btn btn-secondary btn-sm">Select all except config</button>
        <button onClick={selectNone} className="btn btn-secondary btn-sm">Clear selection</button>
        <div className="flex-1" />
        <button
          onClick={() => setConfirmOpen(true)}
          disabled={selected.size === 0}
          className="btn btn-danger btn-sm"
        >
          <Trash2 size={14} /> Truncate {selected.size > 0 ? `${selected.size} table${selected.size === 1 ? '' : 's'}` : ''}
        </button>
      </div>

      <div className="card overflow-hidden overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-2">{[1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-9 rounded-lg" />)}</div>
        ) : (
          <table className="w-full text-sm min-w-[480px]">
            <thead>
              <tr className="text-left text-xs font-semibold text-[var(--text-muted)] border-b border-[var(--border)]">
                <th className="px-4 py-2.5 w-10"></th>
                <th className="px-4 py-2.5">Table</th>
                <th className="px-4 py-2.5 text-right">Rows</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {tables.map((t) => (
                <tr
                  key={t.table_name}
                  className={`cursor-pointer hover:bg-[var(--surface-2)] ${selected.has(t.table_name) ? 'bg-red-500/5' : ''}`}
                  onClick={() => toggle(t.table_name)}
                >
                  <td className="px-4 py-2">
                    <input type="checkbox" checked={selected.has(t.table_name)} onChange={() => toggle(t.table_name)} onClick={(e) => e.stopPropagation()} />
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-[var(--text)]">
                    {t.table_name}
                    {t.is_config && <span className="badge badge-accent text-[10px] ml-2">config</span>}
                  </td>
                  <td className="px-4 py-2 text-right text-[var(--text-muted)]">{t.row_count.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {confirmOpen && (
        <Modal
          onClose={() => { setConfirmOpen(false); setConfirmText(''); }}
          maxWidth="max-w-md"
          title={<span className="text-red-600">Truncate {selected.size} table{selected.size === 1 ? '' : 's'}?</span>}
          titleAccentClassName="bg-red-500"
          footer={
            <>
              <button onClick={() => { setConfirmOpen(false); setConfirmText(''); }} className="btn btn-secondary flex-1 py-2.5">Cancel</button>
              <button
                onClick={runTruncate}
                disabled={confirmText !== CONFIRM_PHRASE || running}
                className="btn btn-danger flex-1 py-2.5"
              >
                {running ? 'Truncating…' : 'Truncate permanently'}
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="max-h-40 overflow-y-auto rounded-xl border border-[var(--border)] p-3 space-y-1">
              {[...selected].map((name) => {
                const t = tables.find((x) => x.table_name === name);
                return (
                  <div key={name} className="flex justify-between text-xs font-mono">
                    <span className="text-[var(--text)]">{name}</span>
                    <span className="text-[var(--text-muted)]">{(t?.row_count ?? 0).toLocaleString()} rows</span>
                  </div>
                );
              })}
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              This permanently deletes <strong>{totalSelectedRows.toLocaleString()} rows</strong> across {selected.size} table{selected.size === 1 ? '' : 's'}.
              No backup will be taken. Type <span className="font-mono font-bold text-red-600">{CONFIRM_PHRASE}</span> to confirm.
            </p>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={CONFIRM_PHRASE}
              className="input font-mono"
              autoFocus
            />
          </div>
        </Modal>
      )}
    </div>
  );
}
