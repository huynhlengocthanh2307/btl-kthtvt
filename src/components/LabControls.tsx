import React, { useId } from 'react';

interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  formatValue?: (val: number) => string;
  helperText?: string;
  onChange: (value: number) => void;
}

export const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  formatValue,
  helperText,
  onChange,
}) => {
  const id = useId();
  const display = formatValue ? formatValue(value) : String(value);

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-700 leading-tight">
          {label}
        </label>
        <div className="font-mono tabular-nums text-xs font-semibold text-slate-900 whitespace-nowrap shrink-0">
          <span>{display}</span>
          {unit ? <span className="ml-1 font-normal text-slate-500">{unit}</span> : null}
        </div>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      />
      {helperText ? (
        <p className="text-[11px] text-slate-500 leading-snug">{helperText}</p>
      ) : null}
    </div>
  );
};

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  columns?: 2 | 3 | 4;
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  columns,
}: SegmentedControlProps<T>) {
  const gridCols =
    columns === 2
      ? 'grid-cols-2'
      : columns === 3
        ? 'grid-cols-3'
        : columns === 4
          ? 'grid-cols-4'
          : 'flex flex-wrap';

  return (
    <div className="space-y-1.5" role="group" aria-label={label}>
      <div className="text-xs font-medium text-slate-700">{label}</div>
      <div className={`grid ${gridCols} gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80`}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              aria-pressed={active}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-600 ${
                active
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200/90'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface MetricReadoutProps {
  label: string;
  value: string;
  unit?: string;
  subtext?: string;
  tone?: 'neutral' | 'nominal' | 'warning' | 'critical';
}

export const MetricReadout: React.FC<MetricReadoutProps> = ({
  label,
  value,
  unit,
  subtext,
  tone = 'neutral',
}) => {
  const toneClass =
    tone === 'nominal'
      ? 'text-emerald-700'
      : tone === 'warning'
        ? 'text-amber-700'
        : tone === 'critical'
          ? 'text-rose-700'
          : 'text-slate-500';

  return (
    <div className="px-3.5 py-3 bg-white border border-slate-200 rounded-lg">
      <div className="text-[11px] font-medium text-slate-500 leading-tight">{label}</div>
      <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
        <span className="text-lg font-semibold text-slate-900">{value}</span>
        {unit ? <span className="text-xs text-slate-500">{unit}</span> : null}
      </div>
      {subtext ? (
        <div className={`mt-1 text-[11px] font-medium leading-tight ${toneClass}`}>{subtext}</div>
      ) : null}
    </div>
  );
};
