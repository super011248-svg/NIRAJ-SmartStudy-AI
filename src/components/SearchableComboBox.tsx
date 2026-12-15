import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface ComboOption {
  value: string;
  label: string;
  meta?: string;
}

interface SearchableComboBoxProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: ComboOption[];
  placeholder?: string;
  disabled?: boolean;
  allowCustom?: boolean;
  customHint?: string;
  required?: boolean;
  emptyText?: string;
}

export const SearchableComboBox: React.FC<SearchableComboBoxProps> = ({
  label,
  value,
  onChange,
  options,
  placeholder = 'Search or select...',
  disabled = false,
  allowCustom = false,
  customHint = 'Use typed value',
  required = false,
  emptyText = 'No matching results',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.meta && opt.meta.toLowerCase().includes(q))
    );
  }, [options, query]);

  const exactMatch = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return options.some((o) => o.value.toLowerCase() === q || o.label.toLowerCase() === q);
  }, [options, query]);

  const handleOpen = () => {
    if (disabled) return;
    setOpen(true);
    setQuery('');
    window.setTimeout(() => inputRef.current?.focus(), 20);
  };

  const handleSelect = (val: string) => {
    onChange(val);
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative space-y-1">
      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>

      <div
        onClick={handleOpen}
        className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm flex items-center justify-between gap-2 transition cursor-pointer ${
          disabled
            ? 'bg-slate-100 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed'
            : open
              ? 'bg-white dark:bg-[#101319] border-indigo-500 ring-2 ring-indigo-500/20'
              : 'bg-slate-50 dark:bg-[#101319] border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
        }`}
      >
        <span
          className={`truncate ${
            value ? 'text-slate-900 dark:text-white font-medium' : 'text-slate-400'
          }`}
        >
          {value || placeholder}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {value && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
                setQuery('');
              }}
              className="p-0.5 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label={`Clear ${label}`}
            >
              <X size={14} />
            </button>
          )}
          <ChevronDown
            size={15}
            className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </div>
      </div>

      {open && !disabled && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (filtered.length > 0) {
                      handleSelect(filtered[0].value);
                    } else if (allowCustom && query.trim()) {
                      handleSelect(query.trim());
                    }
                  } else if (e.key === 'Escape') {
                    setOpen(false);
                  }
                }}
                placeholder={`Type to search ${label.toLowerCase()}...`}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#101319] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            {allowCustom && query.trim().length >= 2 && !exactMatch && (
              <button
                type="button"
                onClick={() => handleSelect(query.trim())}
                className="w-full px-3 py-2 text-left text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800"
              >
                <span>
                  {customHint}: &ldquo;{query.trim()}&rdquo;
                </span>
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60">
                  Custom
                </span>
              </button>
            )}

            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">
                {emptyText}
                {allowCustom && (
                  <span className="block mt-1 text-[11px] text-slate-500">
                    Type at least 2 letters and press Enter to enter manually.
                  </span>
                )}
              </div>
            ) : (
              filtered.map((opt, idx) => {
                const selected = opt.value.toLowerCase() === value.toLowerCase();
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                      selected
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.meta && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                          {opt.meta}
                        </span>
                      )}
                      {selected && <Check size={13} className="text-indigo-600 dark:text-indigo-400" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
