import React from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const COLORS = ["#10B981", "#3B82F6", "#8B5CF6", "#F59E0B", "#EF4444", "#EC4899", "#06B6D4"];

const CustomTooltip = ({ active, payload }) => {
  if (active && payload?.length) {
    return (
      <div className="bg-[#1C2235] border border-[#2E3650] rounded-xl px-4 py-3 shadow-xl">
        <p className="text-xs text-slate-400">{payload[0].name}</p>
        <p className="text-sm font-bold text-white">
          R$ {payload[0].value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
        </p>
      </div>
    );
  }
  return null;
};

export default function SupermercadoChart({ data }) {
  return (
    <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-6">
      <h3 className="text-sm font-semibold text-slate-300 mb-6">Gastos por Supermercado</h3>
      {data.length > 0 ? (
        <div className="flex flex-col md:flex-row items-center gap-6">
          <div className="h-52 w-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={4} dataKey="total">
                  {data.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex-1 space-y-2">
            {data.slice(0, 5).map((item, idx) => (
              <div key={item.name} className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                <span className="text-sm text-slate-400 flex-1 truncate">{item.name}</span>
                <span className="text-sm font-medium text-white">
                  R$ {item.total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="h-52 flex items-center justify-center text-slate-500 text-sm">
          Nenhum dado disponível
        </div>
      )}
    </div>
  );
}