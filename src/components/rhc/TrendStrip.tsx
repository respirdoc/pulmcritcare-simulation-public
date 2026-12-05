import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RhcState } from "@/lib/rhc";

export function TrendStrip({ state }: { state: RhcState }) {
  const data = state.history.map((p) => ({
    t: Math.round(p.t),
    map: Math.round(p.map),
    co: Number(p.co.toFixed(1)),
    pcwp: Math.round(p.pcwp),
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
        Trend · MAP / CO / PCWP
      </h3>
      <div className="h-36">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
            <XAxis dataKey="t" hide />
            <YAxis yAxisId="map" domain={[20, 120]} hide />
            <YAxis yAxisId="co" domain={[0, 12]} hide />
            <YAxis yAxisId="pcwp" domain={[0, 40]} hide />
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
            <Line
              yAxisId="map"
              type="monotone"
              dataKey="map"
              stroke="var(--color-art)"
              strokeWidth={1.6}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              yAxisId="co"
              type="monotone"
              dataKey="co"
              stroke="var(--color-vital-ok)"
              strokeWidth={1.6}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              yAxisId="pcwp"
              type="monotone"
              dataKey="pcwp"
              stroke="var(--color-venous)"
              strokeWidth={1.6}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
