import type { ReactNode } from 'react';

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="dash-header flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="page-title" style={{ margin: 0 }}>{title}</h1>
        {sub && <p className="page-subtitle">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Kpi({ color, icon, label, value, sub }: { color: string; icon: ReactNode; label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className={`kpi c-${color}`}>
      <div className={`kpi-ico i-${color}`}>{icon}</div>
      <div className="kpi-lbl">{label}</div>
      <div className="kpi-val">{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="card p-8 text-center text-sm" style={{ color: 'var(--gh-muted)' }}>{text}</div>;
}
