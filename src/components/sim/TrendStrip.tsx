import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SimState } from "@/lib/sim";

export function TrendStrip({ state }: { state: SimState }) {
  const data = state.history.map((p) => ({
    t: Math.round(p.t),
    spo2: Math.round(p.spo2),
    map: Math.round(p.map),
    flow: Number(p.flow.toFixed(1)),
  }));

  if (data.length < 2) {
    return (
      <div className="rounded-2xl border border-console-border bg-console px-4 py-6 text-sm text-console-muted">
        Trends appear after the first few ticks.
      </div>
    );
  }

  return (
    <div className="console-grid overflow-hidden rounded-2xl border border-console-border p-3 shadow-lg">
      <h3 className="mb-2 font-mono text-2xs uppercase tracking-widest text-console-subtle">
        Trend · SpO₂ / MAP / Flow
      </h3>
      <div className="h-36">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
            <XAxis dataKey="t" hide />
            <YAxis yAxisId="pct" domain={[40, 100]} hide />
            <YAxis yAxisId="map" domain={[20, 120]} hide />
            <YAxis yAxisId="flow" domain={[0, 8]} hide />
            <Tooltip
              contentStyle={{
                background: "var(--color-console-2)",
                border: "1px solid var(--color-console-border)",
                borderRadius: 12,
                fontSize: 12,
                color: "var(--color-console-fg)",
              }}
              labelFormatter={(t) => `${t}s`}
            />
            <Line yAxisId="pct" type="monotone" dataKey="spo2" stroke="#6aa88a" strokeWidth={1.6} dot={false} isAnimationActive={false} />
            <Line yAxisId="map" type="monotone" dataKey="map" stroke="#c45c5c" strokeWidth={1.6} dot={false} isAnimationActive={false} />
            <Line yAxisId="flow" type="monotone" dataKey="flow" stroke="#7aa8a2" strokeWidth={1.6} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
