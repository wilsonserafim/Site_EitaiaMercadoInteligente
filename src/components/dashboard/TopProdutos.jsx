import React from "react";
import { Package } from "lucide-react";

export default function TopProdutos({ produtos }) {
  return (
    <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-6">
      <h3 className="text-sm font-semibold text-slate-300 mb-4">Produtos Mais Comprados</h3>
      {produtos.length > 0 ? (
        <div className="space-y-3">
          {produtos.map((p, idx) => (
            <div key={p.nome} className="flex items-center gap-3 p-3 rounded-xl bg-[#1C2235]/50 hover:bg-[#1C2235] transition-colors">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-xs font-bold text-emerald-400">
                {idx + 1}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-200 truncate">{p.nome}</p>
                <p className="text-xs text-slate-500">{p.vezes}x comprado</p>
              </div>
              <p className="text-sm font-semibold text-emerald-400">
                R$ {p.precoMedio.toFixed(2)}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="h-40 flex flex-col items-center justify-center text-slate-500">
          <Package className="w-8 h-8 mb-2 opacity-40" />
          <p className="text-sm">Nenhum produto encontrado</p>
        </div>
      )}
    </div>
  );
}