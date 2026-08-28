import type { ReactNode, Key } from 'react';

export interface CardProps {
  children: ReactNode;
  className?: string;
  id?: string;
  key?: Key;
}

export function Card({ children, className = '', id }: CardProps) {
  return (
    <div
      id={id}
      className={`card-glass rounded-xl p-5 transition-all text-slate-100 ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  icon,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 mb-4 pb-3 border-b border-slate-800/80">
      <div className="flex items-center gap-3">
        {icon && <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400">{icon}</div>}
        <div>
          <h3 className="text-base font-semibold text-slate-100 tracking-tight">{title}</h3>
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
