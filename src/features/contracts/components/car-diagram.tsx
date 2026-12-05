import type { DamageZone } from "../zones";

/**
 * Top view of a car (front at the top), split into tappable zones.
 * Pure component: used interactively in the contract editor (onToggle) and
 * read-only in the printed contract.
 */
type Shape = { zone: DamageZone; d: string; label: [number, number] };

const SHAPES: Shape[] = [
  { zone: "front_bumper", d: "M62 22 Q110 6 158 22 L160 40 L60 40 Z", label: [110, 31] },
  { zone: "hood", d: "M60 42 L160 42 L156 112 L64 112 Z", label: [110, 78] },
  { zone: "windshield", d: "M64 114 L156 114 L148 146 L72 146 Z", label: [110, 131] },
  { zone: "roof", d: "M72 148 L148 148 L148 262 L72 262 Z", label: [110, 205] },
  { zone: "rear_window", d: "M72 264 L148 264 L154 290 L66 290 Z", label: [110, 278] },
  { zone: "trunk", d: "M66 292 L154 292 L158 352 L62 352 Z", label: [110, 322] },
  { zone: "rear_bumper", d: "M62 354 L158 354 L156 372 Q110 388 64 372 Z", label: [110, 365] },
  { zone: "front_left_wing", d: "M40 46 Q44 30 58 26 L58 112 L40 112 Z", label: [49, 80] },
  { zone: "front_left_door", d: "M40 114 L70 114 L70 200 L40 200 Z", label: [55, 157] },
  { zone: "rear_left_door", d: "M40 202 L70 202 L70 282 L40 282 Z", label: [55, 242] },
  { zone: "rear_left_wing", d: "M40 284 L60 284 L60 370 Q44 366 40 352 Z", label: [49, 326] },
  { zone: "front_right_wing", d: "M180 46 Q176 30 162 26 L162 112 L180 112 Z", label: [171, 80] },
  { zone: "front_right_door", d: "M180 114 L150 114 L150 200 L180 200 Z", label: [165, 157] },
  { zone: "rear_right_door", d: "M180 202 L150 202 L150 282 L180 282 Z", label: [165, 242] },
  { zone: "rear_right_wing", d: "M180 284 L160 284 L160 370 Q176 366 180 352 Z", label: [171, 326] },
  { zone: "wheel_front_left", d: "M20 66 h16 a2 2 0 0 1 2 2 v44 a2 2 0 0 1 -2 2 h-16 a2 2 0 0 1 -2 -2 v-44 a2 2 0 0 1 2 -2 Z", label: [28, 90] },
  { zone: "wheel_front_right", d: "M184 66 h16 a2 2 0 0 1 2 2 v44 a2 2 0 0 1 -2 2 h-16 a2 2 0 0 1 -2 -2 v-44 a2 2 0 0 1 2 -2 Z", label: [192, 90] },
  { zone: "wheel_rear_left", d: "M20 290 h16 a2 2 0 0 1 2 2 v44 a2 2 0 0 1 -2 2 h-16 a2 2 0 0 1 -2 -2 v-44 a2 2 0 0 1 2 -2 Z", label: [28, 314] },
  { zone: "wheel_rear_right", d: "M184 290 h16 a2 2 0 0 1 2 2 v44 a2 2 0 0 1 -2 2 h-16 a2 2 0 0 1 -2 -2 v-44 a2 2 0 0 1 2 -2 Z", label: [192, 314] },
];

export function CarDiagram({
  marked,
  labels,
  onToggle,
  className,
}: {
  /** Zones with a damage, in order (their number is shown on the zone). */
  marked: string[];
  labels: Record<string, string>;
  onToggle?: (zone: DamageZone) => void;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 220 400" className={className} role={onToggle ? "group" : "img"} aria-label={labels.diagram}>
      {SHAPES.map((s) => {
        const index = marked.indexOf(s.zone);
        const on = index >= 0;
        const common = {
          d: s.d,
          className: on
            ? "fill-red-100 stroke-red-600 print:fill-red-100"
            : "fill-white stroke-slate-400" + (onToggle ? " hover:fill-gold-50" : ""),
          strokeWidth: on ? 2 : 1.2,
        };
        return (
          <g key={s.zone}>
            {onToggle ? (
              <path
                {...common}
                role="checkbox"
                aria-checked={on}
                aria-label={labels[s.zone] ?? s.zone}
                tabIndex={0}
                style={{ cursor: "pointer" }}
                onClick={() => onToggle(s.zone)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onToggle(s.zone);
                  }
                }}
              >
                <title>{labels[s.zone] ?? s.zone}</title>
              </path>
            ) : (
              <path {...common}>
                <title>{labels[s.zone] ?? s.zone}</title>
              </path>
            )}
            {on && (
              <g pointerEvents="none">
                <circle cx={s.label[0]} cy={s.label[1]} r={9} className="fill-red-600" />
                <text x={s.label[0]} y={s.label[1] + 3.5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">
                  {index + 1}
                </text>
              </g>
            )}
          </g>
        );
      })}
      {/* side mirrors */}
      <path d="M34 120 l6 -4 v12 Z M186 120 l-6 -4 v12 Z" className="fill-slate-300" pointerEvents="none" />
    </svg>
  );
}

/** Fuel level in eighths, as a row of 8 segments. */
export function FuelGauge({ value, label }: { value: number | null; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`${label}: ${value ?? "—"}/8`}>
      <span className="inline-flex gap-0.5" aria-hidden>
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className={`h-3 w-1.5 rounded-sm ${value != null && i < value ? "bg-ink" : "bg-slate-200 ring-1 ring-inset ring-slate-300"}`} />
        ))}
      </span>
      <span className="tabular text-xs">{value != null ? `${value}/8` : "—"}</span>
    </span>
  );
}
