import { useRef, useEffect, useState } from 'react';
import { MapPin, ChevronDown, Check } from 'lucide-react';

const RADIUS_OPTIONS = [
  { value: 0,    label: 'All areas' },
  { value: 0.5,  label: 'Within 0.5 km' },
  { value: 1,    label: 'Within 1 km' },
  { value: 5,    label: 'Within 5 km' },
  { value: 10,   label: 'Within 10 km' },
  { value: 25,   label: 'Within 25 km' },
  { value: 50,   label: 'Within 50 km' },
  { value: 100,  label: 'Within 100 km' },
];

const MENU_W = 224;
const MENU_H = 32 + RADIUS_OPTIONS.length * 40 + 16; // label + items + padding

/** Where the fixed menu goes for a chip: below it, or above when there's no room. */
function anchorFor(btn: HTMLButtonElement | null) {
  const r = btn?.getBoundingClientRect();
  if (!r) return null;
  const left = Math.max(8, Math.min(r.left, window.innerWidth - MENU_W - 8));
  // Open upwards when there's no room below (leaving space for the mobile
  // bottom navigation bar) but there is above.
  const roomBelow = window.innerHeight - 88 - r.bottom;
  const top = roomBelow < MENU_H && r.top > MENU_H + 72 ? r.top - 4 - MENU_H : r.bottom + 4;
  return { top, left };
}

interface Props {
  readonly radius: number;
  readonly onChange: (r: number) => void;
}

/**
 * Distance filter chip. The menu is `position: fixed` under the chip so it
 * isn't clipped when the chip sits in a horizontally scrolling toolbar.
 */
export default function NearbyDropdown({ radius, onChange }: Props) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = pos !== null;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const tgt = e.target as Node;
      if (btnRef.current?.contains(tgt) || menuRef.current?.contains(tgt)) return;
      setPos(null);
    };
    // Keep the menu attached to the chip while the page or the chip row scrolls
    const follow = () => setPos(anchorFor(btnRef.current));
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPos(null); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', follow, { passive: true, capture: true });
    window.addEventListener('resize', follow);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', follow, { capture: true });
      window.removeEventListener('resize', follow);
    };
  }, [open]);

  const toggle = () => setPos(open ? null : anchorFor(btnRef.current));

  const selected = RADIUS_OPTIONS.find((o) => o.value === radius) ?? RADIUS_OPTIONS[0];
  const active = radius > 0;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`gchip ${active ? 'selected' : ''}`}
      >
        {active ? <Check size={16} /> : <MapPin size={16} />}
        {active ? selected.label : 'Distance'}
        <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {pos && (
        <div
          ref={menuRef}
          role="menu"
          className="console-menu fixed"
          style={{ top: pos.top, left: pos.left, width: MENU_W }}
        >
          <div className="console-menu-label">Distance from you</div>
          {RADIUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="menuitemradio"
              aria-checked={radius === opt.value}
              className="console-menu-item"
              onClick={() => { onChange(opt.value); setPos(null); }}
            >
              <span className="flex-1">{opt.label}</span>
              {radius === opt.value && <Check size={16} className="!text-[var(--primary)]" />}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
