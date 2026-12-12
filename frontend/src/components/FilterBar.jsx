const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "completed", label: "Completed" },
];

export default function FilterBar({ activeFilter, onChange, counts }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex items-center gap-1.5" role="tablist" aria-label="Filter tasks">
        {FILTERS.map(({ key, label }) => {
          const isSelected = activeFilter === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onChange(key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                isSelected
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span>{label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                  isSelected
                    ? "bg-indigo-500 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {counts[key]}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-xs text-slate-500">
        {counts.active === 1
          ? "1 task remaining"
          : `${counts.active} tasks remaining`}
      </p>
    </div>
  );
}
