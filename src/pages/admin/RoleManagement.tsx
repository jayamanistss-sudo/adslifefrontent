import { useEffect, useState, useCallback, useMemo } from 'react';
import { Plus, Pencil, Trash2, KeyRound, Check } from 'lucide-react';
import { api, endpoints } from '../../utils/api';
import toast from 'react-hot-toast';
import BackButton from '../../components/BackButton';
import { Modal } from '../../components/ui/Modal';
import { usePermissionStore } from '../../store/usePermissionStore';

interface Role { id: number; name: string; description: string | null; employee_count: number }
interface Permission { id: number; module_key: string; module_label: string; action: string }

const ACTIONS = ['view', 'add', 'edit', 'delete', 'export', 'import', 'approve', 'assign'] as const;
const ACTION_LABEL: Record<string, string> = {
  view: 'View', add: 'Add', edit: 'Edit', delete: 'Delete',
  export: 'Export', import: 'Import', approve: 'Approve', assign: 'Assign',
};

export default function RoleManagement() {
  const { can, isSuperAdmin } = usePermissionStore();
  const [roles, setRoles] = useState<Role[]>([]);
  const [catalog, setCatalog] = useState<Permission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [grantedIds, setGrantedIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [matrixLoading, setMatrixLoading] = useState(false);
  const [savingCell, setSavingCell] = useState<number | null>(null);

  const canAdd = isSuperAdmin || can('roles_permissions', 'add');
  const canEdit = isSuperAdmin || can('roles_permissions', 'edit');
  const canDelete = isSuperAdmin || can('roles_permissions', 'delete');
  const canAssign = isSuperAdmin || can('roles_permissions', 'assign');

  // Role create/rename modal
  const [editingRole, setEditingRole] = useState<Partial<Role> | null>(null);
  const [isNewRole, setIsNewRole] = useState(false);
  const [savingRole, setSavingRole] = useState(false);
  const [deleteRoleId, setDeleteRoleId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [roleRes, catalogRes] = await Promise.all([
        api.get(endpoints.rbacRoles),
        api.get(endpoints.permissionsCatalog),
      ]);
      if (roleRes.data.success) {
        setRoles(roleRes.data.data);
        setSelectedRoleId((prev) => prev ?? roleRes.data.data[0]?.id ?? null);
      }
      if (catalogRes.data.success) setCatalog(catalogRes.data.data);
    } catch {
      toast.error('Failed to load roles');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!selectedRoleId) { setGrantedIds(new Set()); return; }
    setMatrixLoading(true);
    api.get(endpoints.rbacRolePermissions(selectedRoleId))
      .then((r) => { if (r.data.success) setGrantedIds(new Set(r.data.data)); })
      .catch(() => toast.error('Failed to load permissions'))
      .finally(() => setMatrixLoading(false));
  }, [selectedRoleId]);

  const modules = useMemo(() => {
    const byModule = new Map<string, { label: string; perms: Map<string, Permission> }>();
    for (const p of catalog) {
      if (!byModule.has(p.module_key)) byModule.set(p.module_key, { label: p.module_label, perms: new Map() });
      byModule.get(p.module_key)!.perms.set(p.action, p);
    }
    return [...byModule.entries()].map(([key, v]) => ({ key, label: v.label, perms: v.perms }));
  }, [catalog]);

  const toggleCell = async (permission: Permission) => {
    if (!selectedRoleId || !canAssign) return;
    const granted = grantedIds.has(permission.id);
    const next = !granted;
    const prev = grantedIds;
    setGrantedIds((s) => {
      const copy = new Set(s);
      if (next) copy.add(permission.id); else copy.delete(permission.id);
      return copy;
    });
    setSavingCell(permission.id);
    try {
      const res = await api.put(endpoints.rbacRolePermissions(selectedRoleId), { permission_id: permission.id, granted: next });
      if (!res.data.success) throw new Error(res.data.error);
    } catch (err: any) {
      setGrantedIds(prev);
      toast.error(err?.response?.data?.message ?? err?.message ?? 'Failed to update permission');
    } finally {
      setSavingCell(null);
    }
  };

  const openNewRole = () => { setEditingRole({ name: '', description: '' }); setIsNewRole(true); };
  const openEditRole = (role: Role) => { setEditingRole({ ...role }); setIsNewRole(false); };

  const saveRole = async () => {
    if (!editingRole?.name?.trim()) { toast.error('Role name is required'); return; }
    setSavingRole(true);
    try {
      const res = isNewRole
        ? await api.post(endpoints.rbacRoles, { name: editingRole.name.trim(), description: editingRole.description })
        : await api.put(endpoints.rbacRoleDetail(editingRole.id!), { name: editingRole.name.trim(), description: editingRole.description });
      if (!res.data.success) throw new Error(res.data.error);
      toast.success(isNewRole ? 'Role created' : 'Role updated');
      setEditingRole(null);
      const wasNew = isNewRole;
      await load();
      if (wasNew) setSelectedRoleId(res.data.data.id);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? err?.message ?? 'Failed to save role');
    } finally {
      setSavingRole(false);
    }
  };

  const confirmDeleteRole = async () => {
    if (!deleteRoleId) return;
    try {
      const res = await api.delete(endpoints.rbacRoleDetail(deleteRoleId));
      if (!res.data.success) throw new Error(res.data.error);
      toast.success('Role deleted');
      if (selectedRoleId === deleteRoleId) setSelectedRoleId(null);
      setDeleteRoleId(null);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? err?.message ?? 'Failed to delete role');
    }
  };

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? null;

  return (
    <div className="pb-8">
      <BackButton to="/admin/dashboard" label="Admin Panel" />
      <div className="page-header mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'var(--primary-light)' }}>
            <KeyRound size={20} style={{ color: 'var(--primary)' }} />
          </div>
          <div>
            <h1 className="page-title">Roles &amp; Permissions</h1>
            <p className="page-subtitle">Create roles and control exactly what each one can view, add, edit, delete, export, import, approve, or assign</p>
          </div>
        </div>
        {canAdd && (
          <button onClick={openNewRole} className="btn btn-primary">
            <Plus size={16} /> New Role
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-5">
        {/* Role list */}
        <div className="card overflow-hidden">
          {loading ? (
            <div className="p-3 space-y-2">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-10 rounded-lg" />)}</div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {roles.map((role) => (
                <button
                  key={role.id}
                  onClick={() => setSelectedRoleId(role.id)}
                  className={`w-full text-left px-4 py-3 transition-colors ${selectedRoleId === role.id ? 'bg-[var(--primary-light)]' : 'hover:bg-[var(--surface-2)]'}`}
                >
                  <p className={`text-sm font-semibold ${selectedRoleId === role.id ? 'text-[var(--primary)]' : 'text-[var(--text)]'}`}>{role.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">{role.employee_count} employee{role.employee_count === 1 ? '' : 's'}</p>
                </button>
              ))}
              {roles.length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">No roles yet</div>
              )}
            </div>
          )}
        </div>

        {/* Permission matrix */}
        <div className="card overflow-hidden">
          {!selectedRole ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">Select or create a role to manage its permissions</div>
          ) : (
            <>
              <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
                <div>
                  <p className="text-sm font-bold text-[var(--text)]">{selectedRole.name}</p>
                  {selectedRole.description && <p className="text-xs text-[var(--text-muted)]">{selectedRole.description}</p>}
                </div>
                <div className="flex items-center gap-1">
                  {canEdit && (
                    <button onClick={() => openEditRole(selectedRole)} title="Rename" className="p-1.5 rounded-lg hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors">
                      <Pencil size={14} />
                    </button>
                  )}
                  {canDelete && (
                    <button onClick={() => setDeleteRoleId(selectedRole.id)} title="Delete role" className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                {matrixLoading ? (
                  <div className="p-6 space-y-2">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-8 rounded-lg" />)}</div>
                ) : (
                  <table className="w-full text-sm min-w-[720px]">
                    <thead>
                      <tr className="text-left text-xs font-semibold text-[var(--text-muted)] border-b border-[var(--border)]">
                        <th className="px-4 py-2.5 sticky left-0 bg-[var(--surface)]">Module</th>
                        {ACTIONS.map((a) => <th key={a} className="px-3 py-2.5 text-center whitespace-nowrap">{ACTION_LABEL[a]}</th>)}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {modules.map((m) => (
                        <tr key={m.key}>
                          <td className="px-4 py-2.5 font-medium text-[var(--text)] sticky left-0 bg-[var(--surface)] whitespace-nowrap">{m.label}</td>
                          {ACTIONS.map((action) => {
                            const perm = m.perms.get(action);
                            if (!perm) return <td key={action} className="px-3 py-2.5 text-center text-[var(--border)]">–</td>;
                            const granted = grantedIds.has(perm.id);
                            const saving = savingCell === perm.id;
                            return (
                              <td key={action} className="px-3 py-2.5 text-center">
                                <button
                                  disabled={!canAssign || saving}
                                  onClick={() => toggleCell(perm)}
                                  aria-pressed={granted}
                                  className={`inline-flex items-center justify-center w-6 h-6 rounded-md border transition-colors ${saving ? 'opacity-50' : ''} ${
                                    granted ? 'bg-[var(--primary)] border-[var(--primary)] text-white' : 'border-[var(--border)] hover:border-[var(--primary)]/50'
                                  } ${!canAssign ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                                >
                                  {granted && <Check size={13} strokeWidth={3} />}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {editingRole && (
        <Modal
          onClose={() => setEditingRole(null)}
          maxWidth="max-w-md"
          title={isNewRole ? 'New Role' : 'Rename Role'}
          footer={
            <>
              <button onClick={() => setEditingRole(null)} className="btn btn-secondary flex-1 py-2.5">Cancel</button>
              <button onClick={saveRole} disabled={savingRole} className="btn btn-primary flex-1 py-2.5">
                {savingRole ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <div>
              <label className="modal-label">Name *</label>
              <input
                type="text"
                value={editingRole.name ?? ''}
                onChange={(e) => setEditingRole({ ...editingRole, name: e.target.value })}
                className="input rounded-lg"
                placeholder="e.g. Support Staff"
              />
            </div>
            <div>
              <label className="modal-label">Description</label>
              <input
                type="text"
                value={editingRole.description ?? ''}
                onChange={(e) => setEditingRole({ ...editingRole, description: e.target.value })}
                className="input rounded-lg"
                placeholder="Optional — what this role is for"
              />
            </div>
          </div>
        </Modal>
      )}

      {deleteRoleId && (
        <Modal
          onClose={() => setDeleteRoleId(null)}
          maxWidth="max-w-sm"
          title="Delete Role?"
          titleAccentClassName="bg-red-500"
          footer={
            <>
              <button onClick={() => setDeleteRoleId(null)} className="btn btn-secondary flex-1 py-2.5">Cancel</button>
              <button onClick={confirmDeleteRole} className="btn btn-danger flex-1 py-2.5">Delete</button>
            </>
          }
        >
          <p className="text-sm text-[var(--text-secondary)]">
            This removes the role from any employees it's assigned to. This can't be undone.
          </p>
        </Modal>
      )}
    </div>
  );
}
