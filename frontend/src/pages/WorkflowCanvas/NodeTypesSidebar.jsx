import { NODE_STYLES, NODE_TYPE_ORDER } from "./nodeStyles";

const iconProps = {
  xmlns: "http://www.w3.org/2000/svg",
  fill: "none",
  viewBox: "0 0 24 24",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  className: "w-4 h-4",
};

// Small glyph per node type so palette chips read at a glance.
const NODE_ICONS = {
  start: (
    <svg {...iconProps}>
      <path d="M6 4l14 8-14 8V4z" />
    </svg>
  ),
  approval: (
    <svg {...iconProps}>
      <path d="M9 12l2 2 4-4" />
      <circle cx="12" cy="12" r="9" />
    </svg>
  ),
  submit: (
    <svg {...iconProps}>
      <path d="M12 16V5M7 10l5-5 5 5" />
      <path d="M4 19h16" />
    </svg>
  ),
  review: (
    <svg {...iconProps}>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  condition: (
    <svg {...iconProps}>
      <path d="M12 3v6M12 9l-6 6M12 9l6 6M6 15v6M18 15v6" />
    </svg>
  ),
  notify: (
    <svg {...iconProps}>
      <path d="M15 17h5l-1.4-1.4A2 2 0 0118 14.17V11a6 6 0 10-12 0v3.17a2 2 0 01-.6 1.43L4 17h5m6 0a3 3 0 11-6 0" />
    </svg>
  ),
  timer: (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 3" />
    </svg>
  ),
  end: (
    <svg {...iconProps}>
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
  ),
};

export default function NodeTypesSidebar({ onAddNode }) {
  return (
    <aside className="w-36 shrink-0 border-r border-gray-200 bg-white px-2.5 py-4 overflow-y-auto">
      <div className="px-1 mb-1 text-[10px] font-bold uppercase tracking-widest text-gray-400">
        Node types
      </div>
      <p className="px-1 mb-3 text-[11px] text-gray-400 leading-snug">
        Click to append, or drag onto the canvas.
      </p>
      <ul className="space-y-1.5">
        {NODE_TYPE_ORDER.map((type) => {
          const s = NODE_STYLES[type];
          return (
            <li key={type}>
              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-node-type", type);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                onClick={() => onAddNode?.(type)}
                title={`Add ${s.label} node`}
                className="group w-full flex items-center gap-2 px-2 py-1.5 rounded-lg border border-gray-200/80 bg-white text-[11px] font-medium text-gray-700 shadow-card transition-all duration-150 cursor-grab hover:border-indigo-300 hover:bg-indigo-50/40 hover:shadow-card-hover hover:-translate-y-px active:scale-[0.98] active:cursor-grabbing"
              >
                <span
                  className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition ${s.chip}`}
                >
                  {NODE_ICONS[type]}
                </span>
                <span className="flex-1 text-left truncate">{s.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
