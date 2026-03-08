import React from "react";
import { Store, Trophy, TrendingDown } from "lucide-react";

export default function RankingSupermercados({ storeComparison }) {
  if (!storeComparison?.length) return null;

  const melhorPreco = storeComparison[0]?.media || 0;

  return (
    <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Trophy className="w-4 h-4 text-amber-400" />
        <h4 className="text-sm font-semibold text-slate-300">Ranking por Supermercado</h4>
      </div>
      <div className="space-y-3">
        {storeComparison.map((s, idx) => {
          const economiaVsMelhor = idx > 0 ? ((s.media - melhorPreco) / melhorPreco * 100).toFixed(1) : null;
          return (
            <div key={s.store} className={`p-3 rounded-xl border transition-all ${
              idx === 0 ? "bg-emerald-500/5 border-emerald-500/20" : "bg-[#1C2235]/50 border-[#1E2538]"
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                  idx === 0 ? "bg-emerald-500/20 text-emerald-400" :
                  idx === 1 ? "bg-blue-500/10 text-blue-400" :
                  "bg-slate-500/10 text-slate-500"
                }`}>
                  {idx + 1}º
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-white truncate">{s.store}</p>
                    {idx === 0 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
                        🏆 Mais barato
                      </span>
                    )}
                    {economiaVsMelhor && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/10 text-red-400">
                        +{economiaVsMelhor}% mais caro
                      </span>
                    )}
                  </div>
                  {/* Barra relativa */}
                  <div className="w-full h-1.5 bg-[#1E2538] rounded-full mt-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${idx === 0 ? "bg-emerald-500" : "bg-slate-500"}`}
                      style={{ width: `${Math.min((melhorPreco / s.media) * 100, 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Min R$ {s.menor.toFixed(2)} • Max R$ {s.maior.toFixed(2)} • {s.compras} compra{s.compras !== 1 ? "s" : ""}
                  </p>
                </div>
                <p className={`text-base font-bold shrink-0 ${idx === 0 ? "text-emerald-400" : "text-white"}`}>
                  R$ {s.media.toFixed(2)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}