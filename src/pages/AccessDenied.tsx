import { ShieldAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function AccessDenied() {
  const navigate = useNavigate();
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-8 text-center">
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
        style={{ background: "var(--danger-light, rgba(239,68,68,0.1))" }}
      >
        <ShieldAlert size={28} style={{ color: "var(--danger)" }} />
      </div>
      <h2 className="text-xl font-bold text-[var(--text)] mb-2">Access denied</h2>
      <p className="text-sm text-[var(--text-muted)] mb-6 max-w-sm">
        You don't have permission to view this page. If you think this is a mistake, ask an admin to update your role's permissions.
      </p>
      <button onClick={() => navigate("/admin/dashboard")} className="btn btn-primary">
        Back to Admin Panel
      </button>
    </div>
  );
}
