import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

interface ModalProps {
  /** Omit to make the modal non-dismissible (no close button, Esc, or overlay-click) —
   *  used for blocking gates like RequirePhoneModal where skipping isn't allowed. */
  onClose?: () => void;
  /** Renders the standard `.modal-header` (title + accent underline + close button).
   *  Omit for freeform content that doesn't use the header/body/footer layout. */
  title?: React.ReactNode;
  /** Color of the small underline bar beneath the title — defaults to the
   *  brand primary; pass e.g. `'bg-red-500'` for destructive confirmations
   *  so the accent itself signals "this is a delete", not just the footer button. */
  titleAccentClassName?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: string;
  /** Extra classes on `.modal-content`, e.g. a custom border-radius. */
  contentClassName?: string;
  zIndex?: number;
  /** Skip the header/body/footer slot wrapping (and the `title`/`footer`
   *  props) entirely, rendering `children` directly inside `.modal-content`.
   *  For callers with full-bleed custom sections that don't fit the 3-slot
   *  shape — e.g. a multi-step wizard with its own step-indicator bar
   *  between header and body — where wrapping everything in `.modal-body`'s
   *  padding would inset sections that need to span edge-to-edge. */
  raw?: boolean;
}

export function Modal({ onClose, title, titleAccentClassName = 'bg-[var(--primary)]', footer, children, maxWidth = 'max-w-lg', contentClassName, zIndex, raw }: ModalProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const dismissible = !!onClose;

  useEffect(() => {
    if (!dismissible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      // Minimal focus trap — cycle Tab/Shift+Tab within the modal content
      // rather than letting focus escape to the page behind the overlay.
      if (e.key !== 'Tab') return;
      const root = contentRef.current;
      if (!root) return;
      const focusable = root.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [dismissible, onClose]);

  return createPortal(
    <div
      className="modal-overlay"
      style={zIndex ? { zIndex } : undefined}
      onMouseDown={(e) => { if (dismissible && e.target === e.currentTarget) onClose(); }}
    >
      <div ref={contentRef} className={cn('modal-content', maxWidth, contentClassName)} role="dialog" aria-modal="true">
        {raw ? children : (
          <>
            {title && (
              <div className="modal-header">
                <div className="flex flex-col">
                  <h2 className="modal-title">{title}</h2>
                  <span className={cn('block w-8 h-[2.5px] rounded-full mt-1', titleAccentClassName)} />
                </div>
                {dismissible && (
                  <button onClick={onClose} className="modal-close" aria-label="Close">
                    <X size={18} />
                  </button>
                )}
              </div>
            )}
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
