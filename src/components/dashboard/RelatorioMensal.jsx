import React, { useMemo } from "react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { format, subMonths, startOfMonth, endOfMonth, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { TrendingDown, TrendingUp, Minus, BarChart2 } from "lucide-react";

const fmt = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#1C2235] border border-[#1E2538] rounded-xl p-3 text-xs shadow-xl min-w-[160px]">
      <p className="text-slate-400 mb-2 font-medium">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} style={{ color: entry.color }} className="flex justify-between gap-4">
          <span>{entry.name}</span>
          <span className="font-bold">{fmt(entry.value)}</span>
        </p>
      ))}
    </div>
  );
};

export default function RelatorioMensal({ notas, produtos }) {
  const { chartData, comparativo } = useMemo(() => {
    const now = new Date();

    // Preço médio histórico por produto para calcular economia
    const precoMedioHistorico = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key || !p.valor_unitario) return;
      if (!precoMedioHistorico[key]) precoMedioHistorico[key] = { soma: 0, count: 0 };
      precoMedioHistorico[key].soma += p.valor_unitario;
      precoMedioHistorico[key].count++;
    });

    const chartData = [];

    for (let i = 5; i >= 0; i--) {
      const m = subMonths(now, i);
      const inicio = startOfMonth(m);
      const fim = endOfMonth(m);
      const label = format(m, "MMM/yy", { locale: ptBR });

      const notasMes = notas.filter(
        (n) => n.data_compra && parseISO(n.data_compra) >= inicio && parseISO(n.data_compra) <= fim
      );
      const gastoTotal = notasMes.reduce((s, n) => s + (n.valor_total || 0), 0);

      const produtosMes = produtos.filter(
        (p) => p.data_compra && parseISO(p.data_compra) >= inicio && parseISO(p.data_compra) <= fim
      );

      let economia = 0;
      produtosMes.forEach((p) => {
        const key = p.nome_produto?.toLowerCase().trim();
        const hist = precoMedioHistorico[key];
        if (hist && hist.count > 1) {
          const precoMedio = hist.soma / hist.count;
          const diff = (precoMedio - (p.valor_unitario || 0)) * (p.quantidade || 1);
          if (diff > 0) economia += diff;
        }
      });

      chartData.push({
        mes: label,
        Gastos: Math.round(gastoTotal * 100) / 100,
        Economia: Math.round(economia * 100) / 100,
      });
    }

    // Comparativo mês atual vs anterior
    const mesAtual = chartData[chartData.length - 1] || { Gastos: 0, Economia: 0 };
    const mesAnterior = chartData[chartData.length - 2] || { Gastos: 0, Economia: 0 };

    const variacaoGasto =
      mesAnterior.Gastos > 0
        ? (((mesAtual.Gastos - mesAnterior.Gastos) / mesAnterior.Gastos) * 100).toFixed(1)
        : null;
    const variacaoEconomia =
      mesAnterior.Economia > 0
        ? (((mesAtual.Economia - mesAnterior.Economia) / mesAnterior.Economia) * 100).toFixed(1)
        : null;

    return { chartData, comparativo: { mesAtual, mesAnterior, variacaoGasto, variacaoEconomia } };
  }, [notas, produtos]);

  const VarBadge = ({ valor, invertido = false }) => {
    if (valor === null) return <span className="text-slate-500 text-xs">—</span>;
    const num = parseFloat(valor);
    const positivo = invertido ? num < 0 : num > 0;
    const Icon = num === 0 ? Minus : positivo ? TrendingUp : TrendingDown;
    const cor = num === 0 ? "text-slate-400" : positivo ? "text-emerald-400" : "text-red-400";
    return (
      <span className={`flex items-center gap-1 text-xs font-semibold ${cor}`}>
        <Icon className="w-3.5 h-3.5" />
        {num > 0 ? "+" : ""}{valor}%
      </span>
    );
  };

  return (
    <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 flex items-center justify-center">
          <BarChart2 className="w-5 h-5 text-blue-400" />
        </div>
        <div>
          <h3 className="text-base font-bold text-white">Relatório de Performance Mensal</h3>
          <p className="text-xs text-slate-500">Gastos e economia dos últimos 6 meses</p>
        </div>
      </div>

      {/* Comparativo cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[#1C2235] rounded-xl p-4 space-y-1 border border-[#1E2538]">
          <p className="text-xs text-slate-500">Gasto este mês</p>
          <p className="text-lg font-bold text-white">{fmt(comparativo.mesAtual.Gastos)}</p>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-600">vs mês anterior</span>
            {/* Gasto: invertido=true → queda é boa */}
            <VarBadge valor={comparativo.variacaoGasto} invertido={true} />
          </div>
          <p className="text-[10px] text-slate-600">{fmt(comparativo.mesAnterior.Gastos)} mês anterior</p>
        </div>
        <div className="bg-[#1C2235] rounded-xl p-4 space-y-1 border border-[#1E2538]">
          <p className="text-xs text-slate-500">Economia este mês</p>
          <p className="text-lg font-bold text-emerald-400">{fmt(comparativo.mesAtual.Economia)}</p>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-600">vs mês anterior</span>
            {/* Economia: invertido=false → subida é boa */}
            <VarBadge valor={comparativo.variacaoEconomia} invertido={false} />
          </div>
          <p className="text-[10px] text-slate-600">{fmt(comparativo.mesAnterior.Economia)} mês anterior</p>
        </div>
      </div>

      {/* Gráfico de área */}
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradGastos" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradEconomia" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E2538" vertical={false} />
            <XAxis dataKey="mes" tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              tick={{ fill: "#64748B", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
              width={40}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              formatter={(value) => <span className="text-xs text-slate-400">{value}</span>}
              wrapperStyle={{ paddingTop: "8px" }}
            />
            <Area
              type="monotone"
              dataKey="Gastos"
              stroke="#3B82F6"
              strokeWidth={2}
              fill="url(#gradGastos)"
              dot={{ r: 3, fill: "#3B82F6", strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
            <Area
              type="monotone"
              dataKey="Economia"
              stroke="#10B981"
              strokeWidth={2}
              fill="url(#gradEconomia)"
              dot={{ r: 3, fill: "#10B981", strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}