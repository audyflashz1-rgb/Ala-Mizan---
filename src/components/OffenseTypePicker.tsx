import { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import type { CaseType } from '../types/almizan';
import {
  filterOffenseTypes,
  getOffenseFieldConfig,
  mergeCustomOffenseTypes,
} from '../lib/caseRules';

interface OffenseTypePickerProps {
  caseType: CaseType;
  value: string;
  customTypes: string[];
  onChange: (value: string) => void;
  onAddCustomType: (caseType: CaseType, newType: string) => void;
}

export function OffenseTypePicker({
  caseType,
  value,
  customTypes,
  onChange,
  onAddCustomType,
}: OffenseTypePickerProps) {
  const cfg = getOffenseFieldConfig(caseType);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const allOptions = useMemo(() => {
    if (!cfg) return [];
    return mergeCustomOffenseTypes(cfg.defaults, customTypes);
  }, [cfg, customTypes]);

  const filtered = useMemo(
    () => filterOffenseTypes(allOptions, query),
    [allOptions, query],
  );

  if (!cfg) return null;

  const trimmedQuery = query.trim();
  const exactExists =
    trimmedQuery.length > 0 &&
    allOptions.some((o) => o.toLowerCase() === trimmedQuery.toLowerCase());

  const handleSelect = (opt: string) => {
    onChange(opt);
    setQuery('');
    setOpen(false);
  };

  const handleAddNew = () => {
    if (!trimmedQuery) return;
    onAddCustomType(caseType, trimmedQuery);
    onChange(trimmedQuery);
    setQuery('');
    setOpen(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-[#F5D982]">
          {cfg.label} <span className="text-[#9E9788] font-normal">(اختياري — قابل للبحث والإضافة)</span>
        </label>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex items-center gap-1 text-[11px] text-[#9E9788] hover:text-red-300"
          >
            <X className="w-3 h-3" />
            <span>مسح</span>
          </button>
        )}
      </div>

      {/* Selected value pill */}
      {value && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#D4AF37]/14 border border-[#D4AF37]/40 px-3 py-2 text-xs text-[#F8E39A]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{value}</span>
          </span>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-[11px] underline text-[#F0CB68] hover:text-white whitespace-nowrap"
          >
            تغيير
          </button>
        </div>
      )}

      {/* Search input + Add new */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[#D4AF37] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={cfg.searchPlaceholder}
          aria-label={cfg.label}
          className="w-full bg-[#0B0B0D] border border-[#D4AF37]/25 rounded-xl pr-9 pl-3 py-2.5 text-sm text-[#F7F3E8] placeholder:text-[#787166] min-h-[44px]"
        />
      </div>

      {/* Add brand-new custom type action */}
      {trimmedQuery && !exactExists && (
        <button
          type="button"
          onClick={handleAddNew}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#D4AF37]/16 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/45 text-[#F8E39A] transition-colors min-h-[40px]"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span>
            {cfg.addNewLabelPrefix}: «{trimmedQuery}» (وحفظه في قائمتي)
          </span>
        </button>
      )}

      {/* Filtered options list */}
      {(open || query.length > 0) && (
        <div className="rounded-xl border border-[#D4AF37]/22 bg-[#0B0B0D]/95 p-2 space-y-2">
          <div className="flex items-center justify-between px-1 text-[11px] text-[#9E9788]">
            <span>اختر من التصنيفات ({filtered.length})</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="hover:text-[#F7F3E8]"
            >
              إخفاء القائمة
            </button>
          </div>
          {filtered.length === 0 ? (
            <p className="text-xs text-[#9E9788] px-2 py-2">
              لا يوجد تصنيف مطابق — اضغط الزر أعلاه لإضافة «{trimmedQuery}» وحفظه.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
              {filtered.map((opt) => {
                const selected = value === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelect(opt)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
                      selected
                        ? 'bg-[#D4AF37]/25 border-[#D4AF37]/60 text-[#F8E39A] font-semibold'
                        : 'bg-[#16161C] border-[#D4AF37]/15 text-[#C8BFA8] hover:text-[#F7F3E8] hover:border-[#D4AF37]/40'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
