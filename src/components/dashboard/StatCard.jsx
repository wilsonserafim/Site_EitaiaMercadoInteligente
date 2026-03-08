import React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

export default function StatCard({ title, value, subtitle, icon: Icon, trend, trendValue, color = "emerald" }) {
  const colorMap = {
    emerald: { bg: "from-emerald-500/10 to-emerald-600/5", icon: "bg-emerald-500/20 text-emerald-400", border: "border-emerald-500/10" },
    blue: { bg: "from-blue-500/10 to-blue-600/5", icon: "bg-blue-500/20 text-blue-400", border: "border-blue-500/10" },
    purple: { bg: "from-purple-500/10 to-purple-600/5", icon: "bg-purple-500/20 text-purple-400", border: "border-purple-500/10" },
    orange: { bg: "from-orange-500/10 to-orange-600/5", icon: "bg-orange-500/20 text-orange-400", border: "border-orange-500/10" },
  };
  const c = colorMap[color];

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${c.bg} border ${c.border} p-6 transition-all hover:scale-[1.02] duration-300`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-500 font-medium">{title}</p>
          <p className="text-2xl md:text-3xl font-bold mt-2 text-white">{value}</p>
          {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
        </div>
        <div className={`p-3 rounded-xl ${c.icon}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
      {trendValue && (
        <div className="flex items-center gap-1.5 mt-4">
          {trend === "up" ? (
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <TrendingDown className="w-3.5 h-3.5 text-red-400" />
          )}
          <span className={`text-xs font-medium ${trend === "up" ? "text-emerald-400" : "text-red-400"}`}>
            {trendValue}
          </span>
          <span className="text-xs text-slate-500">vs mês anterior</span>
        </div>
      )}
    </div>
  );
}