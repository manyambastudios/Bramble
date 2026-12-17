/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Reusable UI Foundation Primitives
 * Adheres strictly to Bramble Visual & UI System Guide v1.0
 */

import React, { createContext, useContext, useState, useCallback } from 'react';
import { Search, X, AlertCircle, CheckCircle2, Info, Inbox } from 'lucide-react';

// --- Button ---
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-[10px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#20392E] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#20392E] text-[#F4F1E8] hover:bg-[#132E22]',
    secondary: 'bg-[#C7D2B7]/60 text-[#20392E] hover:bg-[#C7D2B7]',
    outline: 'bg-white border border-[#DCDDD3] text-[#242824] hover:bg-[#F4F1E8]',
    ghost: 'bg-transparent text-[#536B5E] hover:text-[#20392E] hover:bg-[#C7D2B7]/30',
    danger: 'bg-[#B91C1C] text-white hover:bg-[#991B1B]',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'h-9 px-3 text-[13px]',
    md: 'h-10 px-4 text-[14px]',
    lg: 'min-h-[48px] px-5 text-[15px]',
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

// --- IconButton ---
export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'ghost' | 'outline' | 'filled';
}

export const IconButton: React.FC<IconButtonProps> = ({
  label,
  size = 'md',
  variant = 'ghost',
  className = '',
  children,
  ...props
}) => {
  const sizes = {
    sm: 'w-9 h-9',
    md: 'w-10 h-10',
    lg: 'min-w-[48px] min-h-[48px]',
  };
  const variants = {
    ghost: 'bg-transparent text-[#536B5E] hover:text-[#20392E] hover:bg-[#C7D2B7]/35',
    outline: 'bg-white border border-[#DCDDD3] text-[#242824] hover:bg-[#F4F1E8]',
    filled: 'bg-[#20392E] text-[#F4F1E8] hover:bg-[#132E22]',
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center rounded-[10px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#20392E] shrink-0 cursor-pointer ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

// --- Card ---
export const Card: React.FC<
  React.HTMLAttributes<HTMLDivElement> & {
    tone?: 'default' | 'soft' | 'forest';
    padding?: 'none' | 'sm' | 'md' | 'lg';
  }
> = ({ tone = 'default', padding = 'md', className = '', children, ...props }) => {
  const tones = {
    default: 'bg-white border border-[#DCDDD3] text-[#242824]',
    soft: 'bg-[#F4F1E8]/80 border border-[#DCDDD3] text-[#242824]',
    forest: 'bg-[#20392E] border border-[#132E22] text-[#F4F1E8]',
  };
  const pads = {
    none: '',
    sm: 'p-4',
    md: 'p-5',
    lg: 'p-6',
  };
  return (
    <div
      className={`rounded-[16px] ${tones[tone]} ${pads[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

// --- Badge (Strictly reserved for status & filter chips) ---
export const Badge: React.FC<{
  tone?: 'neutral' | 'forest' | 'moss' | 'amber' | 'red' | 'blue';
  className?: string;
  children: React.ReactNode;
}> = ({ tone = 'neutral', className = '', children }) => {
  const tones = {
    neutral: 'bg-[#F4F1E8] text-[#536B5E] border border-[#DCDDD3]',
    forest: 'bg-[#20392E] text-[#F4F1E8] border border-[#20392E]',
    moss: 'bg-[#C7D2B7]/65 text-[#132E22] border border-[#9EAF91]/40',
    amber: 'bg-amber-50 text-amber-900 border border-amber-200',
    red: 'bg-red-50 text-red-900 border border-red-200',
    blue: 'bg-sky-50 text-sky-900 border border-sky-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-semibold leading-5 whitespace-nowrap ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

// --- Avatar ---
export const Avatar: React.FC<{
  initials: string;
  tone?: 'forest' | 'sage' | 'lime';
  size?: 'sm' | 'md' | 'lg';
}> = ({ initials, tone = 'forest', size = 'md' }) => {
  const tones = {
    forest: 'bg-[#20392E] text-[#F4F1E8]',
    sage: 'bg-[#C7D2B7] text-[#132E22]',
    lime: 'bg-[#A7D129] text-[#132E22]',
  };
  const sizes = {
    sm: 'w-8 h-8 text-[12px]',
    md: 'w-10 h-10 text-[13px]',
    lg: 'w-12 h-12 text-[15px]',
  };
  return (
    <div
      className={`rounded-full font-bold flex items-center justify-center shrink-0 select-none ${tones[tone]} ${sizes[size]}`}
    >
      {initials.slice(0, 2).toUpperCase()}
    </div>
  );
};

// --- TextField ---
export const TextField: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label?: string; helper?: string }
> = ({ label, helper, className = '', id, ...props }) => {
  const inputId = id || React.useId();
  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label htmlFor={inputId} className="block text-[13px] font-semibold text-[#242824]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full h-10 px-3.5 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] text-[#242824] placeholder:text-[#536B5E]/70 focus:outline-none focus:border-[#20392E] transition-colors ${className}`}
        {...props}
      />
      {helper && <p className="text-[12px] text-[#536B5E]">{helper}</p>}
    </div>
  );
};

// --- SearchField ---
export const SearchField: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  size?: 'md' | 'lg';
  className?: string;
}> = ({
  value,
  onChange,
  placeholder = 'Search...',
  onSubmit,
  size = 'md',
  className = '',
}) => {
  const h = size === 'lg' ? 'min-h-[48px] text-[15px]' : 'h-10 text-[14px]';
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
      className={`relative flex items-center w-full ${className}`}
    >
      <Search
        size={18}
        strokeWidth={1.75}
        className="absolute left-3.5 text-[#536B5E] pointer-events-none"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full ${h} pl-10 pr-10 rounded-[12px] bg-white border border-[#DCDDD3] text-[#242824] placeholder:text-[#536B5E]/70 focus:outline-none focus:border-[#20392E] transition-colors`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 p-1.5 rounded-lg text-[#536B5E] hover:text-[#20392E] hover:bg-[#F4F1E8] cursor-pointer"
        >
          <X size={15} strokeWidth={1.75} />
        </button>
      )}
    </form>
  );
};

// --- Select ---
export const Select: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }
> = ({ label, className = '', id, children, ...props }) => {
  const selectId = id || React.useId();
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-[13px] font-semibold text-[#242824]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`h-10 px-3 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] text-[#242824] focus:outline-none focus:border-[#20392E] cursor-pointer ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
};

// --- Switch ---
export const Switch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}> = ({ checked, onChange, label, description, disabled }) => {
  return (
    <label
      className={`flex items-start justify-between gap-4 ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      {(label || description) && (
        <div className="space-y-0.5">
          {label && <span className="block text-[14px] font-semibold text-[#242824]">{label}</span>}
          {description && <span className="block text-[13px] text-[#536B5E]">{description}</span>}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#20392E] cursor-pointer ${
          checked ? 'bg-[#20392E]' : 'bg-[#DCDDD3]'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-150 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
};

// --- Checkbox ---
export const Checkbox: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="w-4 h-4 rounded accent-[#20392E] border-[#DCDDD3] cursor-pointer"
    />
    <span className="text-[14px] text-[#242824]">{label}</span>
  </label>
);

// --- RadioGroup ---
export const RadioGroup: React.FC<{
  name: string;
  value: string;
  onChange: (val: string) => void;
  options: { value: string; label: string; description?: string }[];
}> = ({ name, value, onChange, options }) => (
  <div className="space-y-2" role="radiogroup">
    {options.map((opt) => (
      <label
        key={opt.value}
        className={`flex items-start gap-3 p-3.5 rounded-[12px] border cursor-pointer transition-colors ${
          value === opt.value
            ? 'border-[#20392E] bg-[#C7D2B7]/25'
            : 'border-[#DCDDD3] bg-white hover:bg-[#F4F1E8]/60'
        }`}
      >
        <input
          type="radio"
          name={name}
          value={opt.value}
          checked={value === opt.value}
          onChange={() => onChange(opt.value)}
          className="mt-0.5 accent-[#20392E] cursor-pointer"
        />
        <div>
          <p className="text-[14px] font-semibold text-[#242824]">{opt.label}</p>
          {opt.description && <p className="text-[12px] text-[#536B5E] mt-0.5">{opt.description}</p>}
        </div>
      </label>
    ))}
  </div>
);

// --- Slider ---
export const Slider: React.FC<{
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (val: number) => void;
  label?: string;
  valueLabel?: string;
}> = ({ min, max, step = 5, value, onChange, label, valueLabel }) => (
  <div className="space-y-2 w-full">
    {(label || valueLabel) && (
      <div className="flex items-center justify-between text-[13px]">
        {label && <span className="font-semibold text-[#242824]">{label}</span>}
        {valueLabel && <span className="font-semibold text-[#20392E] tabular-nums">{valueLabel}</span>}
      </div>
    )}
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-2 rounded-lg bg-[#DCDDD3] accent-[#20392E] cursor-pointer"
    />
  </div>
);

// --- Tabs (Filter strip) ---
export const Tabs: React.FC<{
  items: { id: string; label: string; count?: number }[];
  activeId: string;
  onChange: (id: string) => void;
}> = ({ items, activeId, onChange }) => (
  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5" role="tablist">
    {items.map((item) => {
      const active = item.id === activeId;
      return (
        <button
          key={item.id}
          role="tab"
          aria-selected={active}
          onClick={() => onChange(item.id)}
          className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
            active
              ? 'bg-[#20392E] text-[#F4F1E8]'
              : 'bg-white border border-[#DCDDD3] text-[#536B5E] hover:text-[#20392E]'
          }`}
        >
          <span>{item.label}</span>
          {typeof item.count === 'number' && (
            <span className={`ml-1.5 tabular-nums ${active ? 'text-[#C7D2B7]' : 'text-[#536B5E]'}`}>
              {item.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);

// --- Separator ---
export const Separator: React.FC<{ className?: string }> = ({ className = '' }) => (
  <hr className={`border-0 border-t border-[#DCDDD3] ${className}`} />
);

// --- Skeleton ---
export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div className={`rounded-lg bg-[#DCDDD3]/60 ${className}`} aria-hidden="true" />
);

// --- EmptyState ---
export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-10 px-6 bg-[#F4F1E8]/60 border border-[#DCDDD3] rounded-[16px]">
    <div className="w-11 h-11 rounded-[12px] bg-[#C7D2B7]/50 text-[#20392E] flex items-center justify-center mb-3">
      {icon || <Inbox size={20} strokeWidth={1.75} />}
    </div>
    <h3 className="text-[16px] font-semibold text-[#242824]">{title}</h3>
    <p className="text-[13px] text-[#536B5E] max-w-sm mt-1 leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

// --- ErrorState ---
export const ErrorState: React.FC<{
  title: string;
  description: string;
  onRetry?: () => void;
}> = ({ title, description, onRetry }) => (
  <div className="flex flex-col items-center justify-center text-center py-8 px-6 bg-red-50/70 border border-red-200 rounded-[16px]">
    <AlertCircle size={24} strokeWidth={1.75} className="text-red-800 mb-2" />
    <h3 className="text-[15px] font-semibold text-red-950">{title}</h3>
    <p className="text-[13px] text-red-900/80 max-w-sm mt-1">{description}</p>
    {onRetry && (
      <Button variant="outline" size="sm" onClick={onRetry} className="mt-4">
        Try again
      </Button>
    )}
  </div>
);

// --- Dialog ---
export const Dialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, description, children, maxWidthClass = 'max-w-md' }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-[#132E22]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`w-full ${maxWidthClass} bg-[#F4F1E8] border border-[#DCDDD3] rounded-[20px] shadow-xl overflow-hidden`}>
        <div className="px-6 py-4 bg-white border-b border-[#DCDDD3] flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-bold text-[#20392E]">{title}</h2>
            {description && <p className="text-[13px] text-[#536B5E] mt-0.5">{description}</p>}
          </div>
          <IconButton label="Close dialog" size="sm" onClick={onClose}>
            <X size={18} strokeWidth={1.75} />
          </IconButton>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

// --- Drawer ---
export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#132E22]/45" role="dialog" aria-modal="true">
      <div className="flex-1" onClick={onClose} />
      <div className="w-full max-w-lg bg-[#F4F1E8] border-l border-[#DCDDD3] h-full flex flex-col shadow-2xl">
        <div className="px-6 py-4 bg-white border-b border-[#DCDDD3] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-[18px] font-bold text-[#20392E]">{title}</h2>
            {subtitle && <p className="text-[13px] text-[#536B5E]">{subtitle}</p>}
          </div>
          <IconButton label="Close drawer" size="sm" onClick={onClose}>
            <X size={18} strokeWidth={1.75} />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
};

// --- Lightweight Toast Context ---
interface ToastMessage {
  id: string;
  title: string;
  tone: 'success' | 'info' | 'warning';
}

const ToastContext = createContext<{
  pushToast: (title: string, tone?: ToastMessage['tone']) => void;
}>({
  pushToast: () => {},
});

export const useToast = () => useContext(ToastContext);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((title: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-[12px] bg-[#20392E] text-[#F4F1E8] border border-[#132E22] shadow-lg text-[13px] font-medium max-w-sm"
          >
            {t.tone === 'success' ? (
              <CheckCircle2 size={16} strokeWidth={2} className="text-[#A7D129] shrink-0" />
            ) : (
              <Info size={16} strokeWidth={2} className="text-[#C7D2B7] shrink-0" />
            )}
            <span>{t.title}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
