import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, XCircle, type LucideIcon } from 'lucide-react';

// =====================================================================
// Toast
// =====================================================================
type ToastType = 'success' | 'error' | 'info';
interface ToastItem { id: number; type: ToastType; text: string }

const ToastContext = createContext<(type: ToastType, text: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const push = useCallback((type: ToastType, text: string) => {
    const id = ++seq.current;
    setItems((xs) => [...xs, { id, type, text }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), type === 'error' ? 5000 : 3200);
  }, []);

  const icons: Record<ToastType, LucideIcon> = { success: CheckCircle2, error: XCircle, info: Info };

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => {
          const Icon = icons[t.type];
          return (
            <div key={t.id} className={`toast ${t.type}`} onClick={() => setItems((xs) => xs.filter((x) => x.id !== t.id))}>
              <Icon /> <span className="pre">{t.text}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const push = useContext(ToastContext);
  return {
    success: (text: string) => push('success', text),
    error: (text: string) => push('error', text),
    info: (text: string) => push('info', text),
  };
}

// =====================================================================
// Confirm dialog (window.confirm の代わり)
// =====================================================================
interface ConfirmOptions {
  title: string;
  body?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  icon?: LucideIcon;
}
type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<ConfirmFn>(async () => false);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);

  const confirm = useCallback<ConfirmFn>(
    (opts) => new Promise<boolean>((resolve) => setState({ ...opts, resolve })),
    [],
  );

  function close(v: boolean) {
    state?.resolve(v);
    setState(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <Modal onClose={() => close(false)} sheet>
          {(() => {
            const Icon = state.icon ?? (state.danger ? AlertTriangle : Info);
            return <div className={`modal-icon${state.danger ? ' danger' : ''}`}><Icon /></div>;
          })()}
          <h2>{state.title}</h2>
          {state.body && <div className="body">{state.body}</div>}
          <div className="actions">
            <button className="btn secondary" onClick={() => close(false)}>{state.cancelText ?? 'キャンセル'}</button>
            <button className={`btn${state.danger ? ' danger' : ''}`} onClick={() => close(true)} autoFocus>
              {state.confirmText ?? 'OK'}
            </button>
          </div>
        </Modal>
      )}
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);

// =====================================================================
// Modal
// =====================================================================
export function Modal({
  children, onClose, sheet = false, className = '',
}: { children: ReactNode; onClose: () => void; sheet?: boolean; className?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // body 直下に出す：ページの .fade-in（transform）の中だと、下部タブやヘッダーの裏に隠れてしまう
  return createPortal(
    <div className={`overlay${sheet ? ' sheet' : ''} ${className}`} onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

// =====================================================================
// Small pieces
// =====================================================================
export function EmptyState({ icon: Icon, title, text, children }: {
  icon: LucideIcon; title: string; text?: string; children?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon /></div>
      <h3>{title}</h3>
      {text && <p className="small">{text}</p>}
      {children && <div style={{ marginTop: 16 }}>{children}</div>}
    </div>
  );
}

export function Skeleton({ h = 16, w = '100%', r, style }: { h?: number | string; w?: number | string; r?: number; style?: CSSProperties }) {
  return <div className="skeleton" style={{ height: h, width: w, borderRadius: r, ...style }} />;
}

export function PageSkeleton() {
  return (
    <div className="page">
      <Skeleton h={200} r={24} />
      <div className="home-grid">
        <Skeleton h={320} r={16} />
        <Skeleton h={240} r={16} />
      </div>
    </div>
  );
}

export function ProgressRing({ value, total, size = 84 }: { value: number; total: number; size?: number }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const pct = total > 0 ? Math.min(value / total, 1) : 0;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 84 84">
        <circle className="bg" cx="42" cy="42" r={r} />
        <circle className="fg" cx="42" cy="42" r={r} strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <div className="label">
        <div><strong>{value}</strong><span>/ {total}</span></div>
      </div>
    </div>
  );
}

export function Switch({ checked, onChange, label, hint }: {
  checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: string;
}) {
  return (
    <label className="switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" />
      <span className="label">{label}{hint && <small>{hint}</small>}</span>
    </label>
  );
}

export function BtnSpinner() {
  return <span className="btn-spinner" aria-hidden="true" />;
}
