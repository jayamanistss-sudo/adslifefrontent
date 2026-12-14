import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Fallback while a page's code downloads (see utils/lazyPage). Shows nothing
 * for the first 200 ms so fast loads don't flash a spinner.
 */
export default function PageLoading({ fullScreen = false }: { readonly fullScreen?: boolean }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 200);
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      className={`flex items-center justify-center ${fullScreen ? 'min-h-screen bg-[var(--bg)]' : 'min-h-[50vh]'}`}
      role="status"
      aria-live="polite"
    >
      {visible && (
        <span className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
          <Loader2 size={18} className="animate-spin" /> Loading…
        </span>
      )}
    </div>
  );
}
