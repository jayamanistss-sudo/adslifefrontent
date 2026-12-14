import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import { Send, Loader2, ExternalLink, CheckCircle2 } from 'lucide-react';
import { api, endpoints } from '../utils/api';

interface TelegramStatus {
  available: boolean;
  bot_username: string | null;
  linked: boolean;
  tg_username: string | null;
  tg_name: string | null;
  linked_at: string | null;
  alerts_enabled: boolean;
  daily_summary_enabled: boolean;
}

const POLL_MS = 3000;

function Switch({ on, onChange, label, disabled }: {
  readonly on: boolean; readonly onChange: () => void; readonly label: string; readonly disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      role="switch"
      aria-checked={on}
      aria-label={label}
      className="relative w-10 rounded-full transition-colors flex-shrink-0 ring-1 ring-inset ring-black/10 disabled:opacity-60"
      style={{ height: '22px', background: on ? 'var(--primary)' : 'var(--border)' }}
    >
      <span
        className="absolute left-0 top-[2px] w-[18px] h-[18px] rounded-full bg-white shadow-md transition-transform"
        style={{ transform: on ? 'translateX(20px)' : 'translateX(2px)' }}
      />
    </button>
  );
}

/**
 * Vendor dashboard card for the Telegram assistant: connect (QR / link),
 * alert + daily-summary switches, disconnect. Hidden entirely while the bot
 * isn't configured on the server.
 */
export default function TelegramAssistantCard() {
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [link, setLink] = useState<{ url: string; expiresAt: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const pollRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) window.clearInterval(pollRef.current);
    pollRef.current = null;
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await api.get(endpoints.telegramStatus);
      if (r.data.success) setStatus(r.data.data);
      return r.data.success ? (r.data.data as TelegramStatus) : null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let alive = true;
    api.get(endpoints.telegramStatus)
      .then((r) => { if (alive && r.data.success) setStatus(r.data.data); })
      .catch(() => {});
    return () => { alive = false; stopPolling(); };
  }, [stopPolling]);

  const connect = async () => {
    setBusy(true);
    try {
      const r = await api.post(endpoints.telegramLink);
      if (!r.data.success) throw new Error(r.data.error);
      const { url, expires_in } = r.data.data as { url: string; expires_in: number };
      const expiresAt = Date.now() + expires_in * 1000;
      setLink({ url, expiresAt });
      stopPolling();
      // Wait for the owner to tap Start in Telegram.
      pollRef.current = window.setInterval(async () => {
        if (Date.now() > expiresAt) { stopPolling(); setLink(null); return; }
        const s = await load();
        if (s?.linked) {
          stopPolling();
          setLink(null);
          toast.success('Telegram connected');
        }
      }, POLL_MS);
    } catch (err) {
      const e = err as { response?: { data?: { error?: string } }; message?: string };
      toast.error(e.response?.data?.error ?? e.message ?? 'Could not create the link');
    } finally {
      setBusy(false);
    }
  };

  const cancelConnect = () => { stopPolling(); setLink(null); };

  const toggle = async (key: 'alerts_enabled' | 'daily_summary_enabled') => {
    if (!status) return;
    const next = !status[key];
    setStatus({ ...status, [key]: next });
    try {
      const r = await api.put(endpoints.telegramSettings, { [key]: next });
      if (r.data.success) setStatus(r.data.data);
    } catch {
      setStatus({ ...status, [key]: !next });
      toast.error('Could not save the setting');
    }
  };

  const disconnect = async () => {
    setBusy(true);
    try {
      await api.delete(endpoints.telegramLink);
      setConfirmDisconnect(false);
      await load();
      toast.success('Telegram disconnected');
    } catch {
      toast.error('Could not disconnect');
    } finally {
      setBusy(false);
    }
  };

  if (!status?.available) return null;
  const botUrl = status.bot_username ? `https://t.me/${status.bot_username}` : null;

  return (
    <div className="card p-4 mb-5" data-testid="telegram-assistant-card">
      <div className="flex flex-wrap items-start gap-3">
        <div className="tone tone-blue w-9 h-9 rounded-full flex-shrink-0">
          <Send size={17} />
        </div>
        <div className="flex-1 min-w-[200px]">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-medium text-[var(--text)]">Telegram assistant</p>
            {status.linked && (
              <span className="badge badge-accent"><CheckCircle2 size={12} /> Connected</span>
            )}
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {status.linked
              ? <>Connected to {status.tg_name ?? 'your Telegram'}{status.tg_username ? ` (@${status.tg_username})` : ''}. Send the bot a photo to post an offer, type a customer's code to check it, and get your shop alerts there.</>
              : <>Post offers by sending a photo, check customer codes and get alerts for new followers, reviews and approvals — right from Telegram.</>}
          </p>
        </div>

        {!status.linked && !link && (
          <button onClick={connect} disabled={busy} className="btn btn-primary btn-sm">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Connect Telegram
          </button>
        )}
        {status.linked && botUrl && (
          <a href={botUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
            <ExternalLink size={14} /> Open in Telegram
          </a>
        )}
      </div>

      {link && !status.linked && (
        <div className="mt-4 flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-[var(--border)] p-4">
          <div className="bg-white p-2 rounded-lg">
            <QRCodeSVG value={link.url} size={132} />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <p className="text-sm text-[var(--text)]">
              Scan with your phone camera, or open the link — then tap <b>Start</b> in Telegram.
            </p>
            <div className="flex flex-wrap gap-2 mt-3 justify-center sm:justify-start">
              <a href={link.url} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                <ExternalLink size={14} /> Open Telegram
              </a>
              <button onClick={cancelConnect} className="btn btn-ghost btn-sm">Cancel</button>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-3 flex items-center gap-1.5 justify-center sm:justify-start">
              <Loader2 size={12} className="animate-spin" /> Waiting for Telegram… the link works for 15 minutes.
            </p>
          </div>
        </div>
      )}

      {status.linked && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] px-3 py-2.5">
            <span className="text-sm text-[var(--text)]">
              Shop alerts
              <span className="block text-xs text-[var(--text-muted)]">Followers, reviews, approvals, offers ending</span>
            </span>
            <Switch on={status.alerts_enabled} onChange={() => toggle('alerts_enabled')} label="Shop alerts on Telegram" />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] px-3 py-2.5">
            <span className="text-sm text-[var(--text)]">
              Daily summary
              <span className="block text-xs text-[var(--text-muted)]">Every evening at 8:30 PM</span>
            </span>
            <Switch on={status.daily_summary_enabled} onChange={() => toggle('daily_summary_enabled')} label="Daily summary on Telegram" />
          </label>
          <div className="sm:col-span-2 flex items-center gap-2 justify-end">
            {confirmDisconnect ? (
              <>
                <span className="text-xs text-[var(--text-secondary)]">Stop the assistant for this shop?</span>
                <button onClick={disconnect} disabled={busy} className="btn btn-danger btn-sm">Disconnect</button>
                <button onClick={() => setConfirmDisconnect(false)} className="btn btn-ghost btn-sm">Keep</button>
              </>
            ) : (
              <button onClick={() => setConfirmDisconnect(true)} className="btn btn-ghost btn-sm text-[var(--danger)]">
                Disconnect
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
