import { cn } from "@/lib/utils";
import type { SimCase, SimState } from "@/lib/sim";

const FONT = "Epilogue, sans-serif";
const MONO = "IBM Plex Mono, monospace";

/**
 * Top-down (supine). Anatomical right is on the viewer's left.
 * Patient sits on the right so tubing has a clear lane from the console.
 */
const RIJ = { x: 456, y: 76 };
const RFV = { x: 468, y: 236 };
const RFA = { x: 444, y: 224 };
const PUMP = { x: 86, y: 72 };
const OXY = { x: 44, y: 168 };

export function CircuitDiagram({
  state,
  mode,
  config,
  compact = false,
}: {
  state: SimState;
  mode: "VV" | "VA";
  config?: SimCase["config"];
  compact?: boolean;
}) {
  const v = state.values;
  const f = state.flags;
  const flow = v.flow ?? 0;
  const vav = !!(f.vavMode || config === "vav");
  const vva = !!(f.vvaMode || config === "vva");
  const hybrid = vav || vva;
  const avalon = config === "avalon" || f.avalon;
  const stopped = flow < 0.15 || !!f.pumpFail || (!!f.airAlarm && !f.airCleared);
  const chatter = state.alarms.includes("CHATTER / SUCTION");
  const flowMs = `${Math.max(0.45, 2.4 - flow * 0.28)}s`;
  const gateOpen = clamp01((v.gateVen ?? 70) / 100);

  const drainAtIj = avalon;
  const returnIj = avalon || mode === "VV" || hybrid;
  const returnFa = mode === "VA" || hybrid;
  const drainFv = !avalon;
  const title = avalon ? "Avalon DLC" : vav ? "V-AV" : vva ? "V-VA" : `${mode} · fem–${mode === "VA" ? "fem" : "IJ"}`;

  return (
    <div className="console-grid overflow-hidden rounded-2xl border border-console-border shadow-lg">
      <div className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-b border-console-border px-4", compact ? "py-2" : "py-3")}>
        <div className="max-w-md">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-console-muted">{title}</h2>
          <p className="mt-1 text-2xs leading-relaxed text-console-subtle">{caption(avalon, vav, vva, mode)}</p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-2xs text-console-subtle">
          <Readout label="Q" value={`${flow.toFixed(1)} L`} />
          {hybrid && (
            <>
              <Readout label="Qart" value={(v.qArt ?? 0).toFixed(1)} />
              <Readout label="Qven" value={(v.qVen ?? 0).toFixed(1)} />
              <Readout label="Clamp" value={`${Math.round(v.gateVen ?? 70)}%`} />
            </>
          )}
        </div>
      </div>

      <svg
        viewBox="0 0 640 300"
        className={cn("w-full", compact ? "h-48 sm:h-56" : "h-auto")}
        role="img"
        aria-label={`${title} cannulation, patient viewed from above, anatomical right on the left`}
        style={{ ["--flow-ms" as string]: flowMs }}
      >
        <rect width="640" height="300" fill="transparent" />

        <Console pumpFail={!!f.pumpFail} oxyFail={!!f.oxyFail} />
        <PatientBody />

        {/* Drain */}
        <g className={cn(chatter && "chatter-shake")}>
          {drainAtIj ? (
            <Tube
              d={`M${RIJ.x - 8} ${RIJ.y - 8} C 300 36, 180 28, ${PUMP.x + 4} ${PUMP.y - 18}`}
              tone="venous"
              stopped={stopped}
            />
          ) : (
            <Tube
              d={`M${RFV.x - 10} ${RFV.y} C 280 252, 150 196, ${PUMP.x + 22} ${PUMP.y + 4}`}
              tone="venous"
              stopped={stopped}
            />
          )}
        </g>

        {/* Pump down into membrane */}
        <Tube
          d={`M${PUMP.x} ${PUMP.y + 22} C ${PUMP.x} 118, ${OXY.x + 50} 132, ${OXY.x + 50} ${OXY.y}`}
          tone="venous"
          stopped={stopped}
        />

        {/* Returns leave the oxygenator to the right, stay in the open lane */}
        {returnFa && (
          <Tube
            d={`M${OXY.x + 94} ${OXY.y + 44} C 210 244, 310 248, ${RFA.x - 10} ${RFA.y + 2}`}
            tone="art"
            stopped={stopped || (vva && (v.qArt ?? 0) < 0.25)}
            width={vva ? 5 : 6}
          />
        )}

        {returnIj && (
          <Tube
            d={
              avalon
                ? `M${OXY.x + 94} ${OXY.y + 16} C 230 92, 340 84, ${RIJ.x - 8} ${RIJ.y + 8}`
                : `M${OXY.x + 94} ${OXY.y + 16} C 240 84, 350 72, ${RIJ.x - 8} ${RIJ.y}`
            }
            tone={avalon || mode === "VV" ? "art" : "primary"}
            stopped={stopped || (vav && (v.qVen ?? 0) < 0.25)}
            width={hybrid && !avalon ? 5 : 6}
          />
        )}

        {hybrid && (
          <g>
            <GateGlyph open={gateOpen} x={vva ? 268 : 292} y={vva ? 214 : 96} />
            <text
              x={vva ? 268 : 292}
              y={vva ? 204 : 88}
              textAnchor="middle"
              className="fill-vital-warn"
              fontSize="12"
              fontFamily={FONT}
            >
              Hoffman
            </text>
          </g>
        )}

        {/* Sites — labels sit to the patient's left (viewer's right) so they never sit on tubing */}
        {returnIj && (
          <Site
            x={RIJ.x}
            y={RIJ.y}
            label={avalon ? "R IJ · Avalon" : "R IJ"}
            lx={RIJ.x - 18}
            ly={RIJ.y - 18}
            align="end"
          />
        )}
        {drainFv && <Site x={RFV.x} y={RFV.y} label="R FV" lx={RFV.x - 18} ly={RFV.y + 18} align="end" />}
        {returnFa && <Site x={RFA.x} y={RFA.y} label="R FA" lx={RFA.x - 18} ly={RFA.y - 16} align="end" />}

        {avalon && (
          <text
            x="528"
            y="118"
            className={f.jetOff ? "fill-vital-warn" : "fill-console-subtle"}
            fontSize="12"
            fontFamily={FONT}
          >
            {f.jetOff ? "Return jet off TV" : "Return jet → TV"}
          </text>
        )}

        {(mode === "VA" || hybrid) && (
          <>
            <text x="508" y="148" className="fill-spo2" fontSize="12" fontFamily={MONO}>
              RH {Math.round(v.spo2Upper ?? v.spo2 ?? 0)}%
            </text>
            <text x="508" y="268" className="fill-art" fontSize="12" fontFamily={MONO}>
              Legs {Math.round(v.spo2 ?? 0)}%
            </text>
          </>
        )}

        {f.airAlarm && !f.airCleared && (
          <text x="44" y="148" className="fill-vital-crit" fontSize="12" fontFamily={FONT}>
            Air
          </text>
        )}
        {f.limbIschemia && returnFa && (
          <text x="508" y="286" className="fill-vital-crit" fontSize="12" fontFamily={FONT}>
            Limb threat
          </text>
        )}
        {f.lvDistend && !f.lvUnloaded && (
          <text x="508" y="168" className="fill-vital-warn" fontSize="12" fontFamily={FONT}>
            LV loaded
          </text>
        )}

        <text x="420" y="24" className="fill-console-subtle" fontSize="11" fontFamily={FONT}>
          Pt right
        </text>
        <text x="620" y="24" textAnchor="end" className="fill-console-subtle" fontSize="11" fontFamily={FONT}>
          Pt left
        </text>
      </svg>

      <div className="grid grid-cols-3 gap-px border-t border-console-border bg-console-border font-mono">
        <Stat label="Pump" value={`${Math.round(v.rpm ?? 0)}`} unit="rpm" alarm={!!f.pumpFail} />
        <Stat label="Membrane" value={`${Math.round(v.deltaP ?? 0)}`} unit="ΔP" alarm={!!f.oxyFail} />
        <Stat
          label="Gas"
          value={`${((v.fdo2 ?? 0.8) * 100).toFixed(0)}/${(v.sweep ?? 0).toFixed(0)}`}
          unit="FdO₂ / sweep"
        />
      </div>
    </div>
  );
}

function caption(avalon: boolean, vav: boolean, vva: boolean, mode: "VV" | "VA") {
  if (avalon) return "Single right-IJ dual-lumen cannula. Both drain and return meet at the neck.";
  if (vav) return "Drain R FV. Returns: R FA + R IJ. Hoffman on the IJ limb sets the split.";
  if (vva) return "Drain R FV. Returns: R IJ + R FA. Hoffman on the arterial limb sets the split.";
  if (mode === "VA") return "Fem–fem VA. Drain right femoral vein, return right femoral artery.";
  return "Fem–IJ VV. Drain right femoral vein, return right internal jugular.";
}

function PatientBody() {
  return (
    <g>
      <ellipse cx="508" cy="46" rx="26" ry="28" className="fill-console-2 stroke-console-border" strokeWidth="1.6" />
      <rect x="496" y="70" width="24" height="16" className="fill-console-2 stroke-console-border" strokeWidth="1.6" />
      <rect x="478" y="84" width="60" height="90" rx="16" className="fill-console-2 stroke-console-border" strokeWidth="1.6" />
      <path d="M480 100 L448 138" className="stroke-console-border" strokeWidth="8" strokeLinecap="round" />
      <path d="M536 100 L580 138" className="stroke-console-border" strokeWidth="8" strokeLinecap="round" />
      <rect x="484" y="170" width="48" height="24" rx="10" className="fill-console-2 stroke-console-border" strokeWidth="1.6" />
      <path d="M496 192 L486 268" className="stroke-console-border" strokeWidth="9" strokeLinecap="round" />
      <path d="M520 192 L530 268" className="stroke-console-border" strokeWidth="9" strokeLinecap="round" />
    </g>
  );
}

function Console({ pumpFail, oxyFail }: { pumpFail: boolean; oxyFail: boolean }) {
  return (
    <g>
      <text x="96" y="28" textAnchor="middle" className="fill-console-subtle" fontSize="11" fontFamily={FONT}>
        Console
      </text>

      <circle
        cx={PUMP.x}
        cy={PUMP.y}
        r="22"
        className={cn("fill-console-2", pumpFail ? "stroke-crit" : "stroke-primary")}
        strokeWidth="2"
      />
      <circle cx={PUMP.x} cy={PUMP.y} r="7" className="fill-primary/30" />
      <path
        d={`M${PUMP.x} ${PUMP.y - 13} L${PUMP.x + 5} ${PUMP.y} L${PUMP.x} ${PUMP.y + 13} L${PUMP.x - 5} ${PUMP.y} Z`}
        className={pumpFail ? "fill-vital-crit/80" : "fill-primary"}
      />
      <text x={PUMP.x} y={PUMP.y + 40} textAnchor="middle" className="fill-console-muted" fontSize="12" fontFamily={FONT}>
        Pump
      </text>

      <rect
        x={OXY.x}
        y={OXY.y}
        width="94"
        height="56"
        rx="8"
        className={cn("fill-console-2", oxyFail ? "stroke-crit" : "stroke-primary")}
        strokeWidth="2"
      />
      {[16, 34, 52, 70].map((x) => (
        <line
          key={x}
          x1={OXY.x + x}
          y1={OXY.y + 10}
          x2={OXY.x + x}
          y2={OXY.y + 46}
          className={oxyFail ? "stroke-crit/50" : "stroke-primary/40"}
          strokeWidth="2"
        />
      ))}
      <text
        x={OXY.x + 47}
        y={OXY.y + 74}
        textAnchor="middle"
        className="fill-console-muted"
        fontSize="12"
        fontFamily={FONT}
      >
        Membrane
      </text>

      {/* Gas blender hangs off the oxygenator — not in the blood path */}
      <rect x="150" y="176" width="40" height="28" rx="5" className="fill-console-2 stroke-co2" strokeWidth="1.4" />
      <line x1="138" y1="190" x2="150" y2="190" className="stroke-co2" strokeWidth="2" strokeDasharray="3 3" />
      <text x="170" y="220" textAnchor="middle" className="fill-console-muted" fontSize="11" fontFamily={FONT}>
        Gas
      </text>
    </g>
  );
}

function Tube({
  d,
  tone,
  stopped,
  width = 6,
}: {
  d: string;
  tone: "venous" | "art" | "primary";
  stopped: boolean;
  width?: number;
}) {
  return (
    <path
      d={d}
      className={cn(
        tone === "venous" && "stroke-venous",
        tone === "art" && "stroke-art",
        tone === "primary" && "stroke-primary",
        stopped ? "flow-line is-stopped" : "flow-line",
      )}
      fill="none"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function Site({
  x,
  y,
  label,
  lx,
  ly,
  align = "start",
}: {
  x: number;
  y: number;
  label: string;
  lx: number;
  ly: number;
  align?: "start" | "end" | "middle";
}) {
  return (
    <g>
      <circle cx={x} cy={y} r="8" className="fill-console" />
      <circle cx={x} cy={y} r="5" className="fill-console-fg" />
      <text x={lx} y={ly} textAnchor={align} className="fill-console-fg" fontSize="13" fontFamily={FONT}>
        {label}
      </text>
    </g>
  );
}

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <span>
      {label} <span className="tabular text-console-fg">{value}</span>
    </span>
  );
}

function Stat({
  label,
  value,
  unit,
  alarm,
}: {
  label: string;
  value: string;
  unit: string;
  alarm?: boolean;
}) {
  return (
    <div className="bg-console-2 px-3 py-2.5">
      <div className={cn("text-2xs uppercase tracking-wide", alarm ? "text-vital-crit" : "text-console-subtle")}>
        {label}
        <span className="ml-1.5 font-normal opacity-70">{unit}</span>
      </div>
      <div className={cn("mt-1 text-lg font-medium tabular leading-none", alarm ? "text-vital-crit" : "text-console-fg")}>
        {value}
      </div>
    </div>
  );
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function GateGlyph({ open, x, y }: { open: number; x: number; y: number }) {
  const gap = 4 + open * 10;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-8" y="0" width="16" height="22" rx="2" className="fill-console-2 stroke-warn" strokeWidth="1.5" />
      <line x1="-5" y1={4} x2="5" y2={4 + (12 - gap) * 0.4} className="stroke-warn" strokeWidth="1.6" />
      <line x1="-5" y1={18} x2="5" y2={18 - (12 - gap) * 0.4} className="stroke-warn" strokeWidth="1.6" />
    </g>
  );
}
