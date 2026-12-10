import { useEffect, useState, useCallback } from 'react';
import { Plus, Ban, CheckCircle, UserCog } from 'lucide-react';
import { api, endpoints } from '../../utils/api';
import toast from 'react-hot-toast';
import BackButton from '../../components/BackButton';
import { Modal } from '../../components/ui/Modal';
import { usePermissionStore } from '../../store/usePermissionStore';

interface RoleRef { id: number; name: string }

interface Employee {
  id: number;
  name: string;
  email: string;
  admin_role: string | null;
  is_active: boolean;
  created_at: string;
  roles: RoleRef[];
}

export default function EmployeeOnboarding() {
  const { can, isSuperAdmin } = usePermissionStore();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [roles, setRoles] = useState<RoleRef[]>([]);
  const [loading, setLoading] = useState(true);

  // Create modal
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  // Role-reassignment modal
  const [reassigning, setReassigning] = useState<Employee | null>(null);
  const [reassignRoleIds, setReassignRoleIds] = useState<number[]>([]);

  const canAdd = isSuperAdmin || can('employees', 'add');
  const canAssign = isSuperAdmin || can('employees', 'assign');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, roleRes] = await Promise.all([
        api.get(endpoints.rbacEmployees),
        api.get(endpoints.rbacRoles),
      ]);
      if (empRes.data.success) setEmployees(empRes.data.data);
      if (roleRes.data.success) setRoles(roleRes.data.data);
    } catch {
      toast.error('Failed to load employees');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setName(''); setEmail(''); setPassword(''); setSelectedRoleIds([]);
    setCreating(true);
  };

  const submitCreate = async () => {
    if (!name.trim() || !email.trim() || !password) {
      toast.error('Name, email, and password are required');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post(endpoints.rbacEmployees, {
        name: name.trim(), email: email.trim(), password, role_ids: selectedRoleIds,
      });
      if (!res.data.success) throw new Error(res.data.error);
      toast.success('Employee created');
      setCreating(false);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? err?.message ?? 'Failed to create employee');
    } finally {
      setSaving(false);
    }
  };

  const openReassign = (emp: Employee) => {
    setReassigning(emp);
    setReassignRoleIds(emp.roles.map((r) => r.id));
  };

  const submitReassign = async () => {
    if (!reassigning) return;
    setSaving(true);
    try {
      const res = await api.put(endpoints.rbacEmployeeRoles(reassigning.id), { role_ids: reassignRoleIds });
      if (!res.data.success) throw new Error(res.data.error);
      toast.success('Roles updated');
      setReassigning(null);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? err?.message ?? 'Failed to update roles');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (emp: Employee) => {
    try {
      const res = await api.put(endpoints.adminUserAction(emp.id), { action: emp.is_active ? 'ban' : 'unban' });
      toast.success(res.data.message ?? 'Employee updated');
      load();
    } catch {
      toast.error('Action failed');
    }
  };

  return (
    <div className="pb-8">
      <BackButton to="/admin/dashboard" label="Admin Panel" />
      <div className="page-header mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'var(--primary-light)' }}>
            <UserCog size={20} style={{ color: 'var(--primary)' }} />
          </div>
          <div>
            <h1 className="page-title">Employees</h1>
            <p className="page-subtitle">{employees.length} employee{employees.length === 1 ? '' : 's'} with admin access</p>
          </div>
        </div>
        {canAdd && (
          <button onClick={openCreate} className="btn btn-primary">
            <Plus size={16} /> New Employee
          </button>
        )}
      </div>

      <div className="card overflow-hidden overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="skeleton h-12 rounded-xl" />)}
          </div>
        ) : (
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="text-left text-xs font-semibold text-[var(--text-muted)] border-b border-[var(--border)]">
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Roles</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {employees.map((emp) => (
                <tr key={emp.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[var(--text)]">
                      {emp.name}{emp.admin_role ? <span className="ml-1 text-[10px] text-primary font-normal">({emp.admin_role})</span> : null}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">{emp.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    {emp.admin_role === 'super' ? (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-300">Super Admin</span>
                    ) : emp.roles.length === 0 ? (
                      <span className="text-xs text-[var(--text-muted)]">No roles assigned</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {emp.roles.map((r) => (
                          <span key={r.id} className="text-xs font-medium px-2 py-0.5 rounded-full bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)]">{r.name}</span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${emp.is_active ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-300' : 'bg-red-50 dark:bg-red-950/30 text-red-500 dark:text-red-400'}`}>
                      {emp.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {canAssign && emp.admin_role !== 'super' && (
                        <button
                          onClick={() => openReassign(emp)}
                          title="Manage roles"
                          className="p-1.5 rounded-lg hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
                        >
                          <UserCog size={14} />
                        </button>
                      )}
                      {emp.admin_role !== 'super' && (
                        emp.is_active ? (
                          <button onClick={() => toggleStatus(emp)} title="Disable" className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 transition-colors">
                            <Ban size={14} />
                          </button>
                        ) : (
                          <button onClick={() => toggleStatus(emp)} title="Enable" className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-600 transition-colors">
                            <CheckCircle size={14} />
                          </button>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {employees.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-[var(--text-muted)]">No employees yet</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {creating && (
        <Modal
          onClose={() => setCreating(false)}
          maxWidth="max-w-md"
          title="New Employee"
          footer={
            <>
              <button onClick={() => setCreating(false)} className="btn btn-secondary flex-1 py-2.5">Cancel</button>
              <button onClick={submitCreate} disabled={saving} className="btn btn-primary flex-1 py-2.5">
                {saving ? 'Creating…' : 'Create Employee'}
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <div>
              <label className="modal-label">Name *</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="input rounded-lg" placeholder="Full name" />
            </div>
            <div>
              <label className="modal-label">Email *</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input rounded-lg" placeholder="employee@company.com" />
            </div>
            <div>
              <label className="modal-label">Password *</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input rounded-lg" placeholder="Set an initial password" />
            </div>
            <div>
              <label className="modal-label">Roles</label>
              <div className="flex flex-wrap gap-2">
                {roles.length === 0 && <span className="text-xs text-[var(--text-muted)]">No roles created yet — create one under Roles &amp; Permissions.</span>}
                {roles.map((r) => {
                  const selected = selectedRoleIds.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRoleIds((ids) => selected ? ids.filter((id) => id !== r.id) : [...ids, r.id])}
                      className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors ${
                        selected ? 'border-[var(--primary)] bg-[var(--primary-light)] text-[var(--primary)]' : 'border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--primary)]/40'
                      }`}
                    >
                      {r.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {reassigning && (
        <Modal
          onClose={() => setReassigning(null)}
          maxWidth="max-w-md"
          title="Manage Roles"
          footer={
            <>
              <button onClick={() => setReassigning(null)} className="btn btn-secondary flex-1 py-2.5">Cancel</button>
              <button onClick={submitReassign} disabled={saving} className="btn btn-primary flex-1 py-2.5">
                {saving ? 'Saving…' : 'Save Roles'}
              </button>
            </>
          }
        >
          <p className="text-xs text-[var(--text-muted)] -mt-1 mb-3">{reassigning.name}</p>
          <div className="flex flex-wrap gap-2">
            {roles.length === 0 && <span className="text-xs text-[var(--text-muted)]">No roles created yet.</span>}
            {roles.map((r) => {
              const selected = reassignRoleIds.includes(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReassignRoleIds((ids) => selected ? ids.filter((id) => id !== r.id) : [...ids, r.id])}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors ${
                    selected ? 'border-[var(--primary)] bg-[var(--primary-light)] text-[var(--primary)]' : 'border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--primary)]/40'
                  }`}
                >
                  {r.name}
                </button>
              );
            })}
          </div>
        </Modal>
      )}
    </div>
  );
}
