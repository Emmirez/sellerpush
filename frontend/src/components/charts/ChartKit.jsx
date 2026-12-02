import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { EmptyState } from '../ui/States.jsx';
import { formatMoney } from '../../utils/format.js';
import i18n from '../../i18n/index.js';

export const PALETTE = ['#f8c23a', '#3ecf8e', '#7cb8ff', '#f0566a', '#c58cff', '#ff9f43', '#5fd3d0', '#e6d5a8'];
const axis = { stroke: '#5f574c', fontSize: 11, tickLine: false, axisLine: false };

function TooltipBox({ active, payload, label, money = true }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-gold-500/25 bg-ink-800/95 px-3 py-2 text-xs shadow-card">
      {label && <p className="mb-1 font-bold text-sand-300">{label}</p>}
      {payload.map((p) => (
        <p key={p.dataKey || p.name} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />
          <span className="text-sand-400">{p.name}:</span><span className="font-bold num">{money ? formatMoney(p.value, 'USD') : p.value}</span></p>
      ))}
    </div>
  );
}

const yMoney = (v) => formatMoney(v, 'USD', { compact: true });

export function AreaTrend({ data, series, height = 240, money = true }) {
  if (!data?.length) return <EmptyState title={i18n.t('charts.noData')} />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 6, left: -10, bottom: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color || PALETTE[i]} stopOpacity={0.35} /><stop offset="100%" stopColor={s.color || PALETTE[i]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="#ffffff0d" vertical={false} />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} tickFormatter={money ? yMoney : undefined} width={56} />
        <Tooltip content={<TooltipBox money={money} />} />
        {series.map((s, i) => (
          <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color || PALETTE[i]} strokeWidth={2.2} fill={`url(#g-${s.key})`} />
        ))}
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function Bars({ data, series, height = 240, money = true, stacked = false }) {
  if (!data?.length) return <EmptyState title={i18n.t('charts.noData')} />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 6, left: -10, bottom: 0 }}>
        <CartesianGrid stroke="#ffffff0d" vertical={false} />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} tickFormatter={money ? yMoney : undefined} width={56} />
        <Tooltip content={<TooltipBox money={money} />} cursor={{ fill: '#ffffff08' }} />
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color || PALETTE[i]} radius={[6, 6, 0, 0]} stackId={stacked ? 'a' : undefined} maxBarSize={28} />)}
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Lines({ data, series, height = 240, money = true }) {
  if (!data?.length) return <EmptyState title={i18n.t('charts.noData')} />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 6, left: -10, bottom: 0 }}>
        <CartesianGrid stroke="#ffffff0d" vertical={false} />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} tickFormatter={money ? yMoney : undefined} width={56} />
        <Tooltip content={<TooltipBox money={money} />} />
        {series.map((s, i) => <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color || PALETTE[i]} strokeWidth={2.2} dot={false} />)}
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, height = 240, money = true }) {
  if (!data?.length) return <EmptyState title={i18n.t('charts.noData')} />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="none">
          {data.map((d, i) => <Cell key={d.name} fill={PALETTE[i % PALETTE.length]} />)}
        </Pie>
        <Tooltip content={<TooltipBox money={money} />} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
