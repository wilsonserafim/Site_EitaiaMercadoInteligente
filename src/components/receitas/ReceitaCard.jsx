import React, { useState } from "react";
import { ChefHat, ShoppingCart, ChevronDown, ChevronUp, CheckCircle2, XCircle, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ReceitaCard({ receita, onAdicionarFaltantes }) {
  const [expandido, setExpandido] = useState(false);

  const possuiTodos = receita.faltantes.length === 0;
  const pct = Math.round(((receita.ingredientes.length - receita.faltantes.length) / receita.ingredientes.length) * 100);

  return (
    <div className={`bg-[#161B28] border rounded-2xl overflow-hidden transition-all ${
      possuiTodos ? "border-emerald-500/30" : "border-[#1E2538]"
    }`}>
      {/* Header */}
      <button
        onClick={() => setExpandido(!expandido)}
        className="w-full text-left p-5 hover:bg-[#1C2235] transition-colors"
      >
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            possuiTodos ? "bg-emerald-500/15" : "bg-[#1C2235]"
          }`}>
            <ChefHat className={`w-5 h-5 ${possuiTodos ? "text-emerald-400" : "text-slate-500"}`} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-white">{receita.nome}</h3>
              {possuiTodos && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
                  ✓ Pronta para fazer!
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{receita.descricao}</p>
            <div className="flex items-center gap-3 mt-2">
              <div className="flex-1 h-1.5 bg-[#1E2538] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${possuiTodos ? "bg-emerald-500" : "bg-blue-500"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-xs text-slate-400 shrink-0">{pct}% disponível</span>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-sm font-bold text-emerald-400">R$ {receita.custoTotal.toFixed(2)}</p>
            <p className="text-[10px] text-slate-500 mt-0.5">{receita.porcoes} porção(ões)</p>
          </div>
        </div>
      </button>

      {/* Detalhes expandíveis */}
      {expandido && (
        <div className="border-t border-[#1E2538] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {receita.ingredientes.map((ing, i) => {
              const falta = receita.faltantes.some((f) => f.nome === ing.nome);
              return (
                <div key={i} className={`flex items-center gap-2 p-2.5 rounded-xl ${
                  falta ? "bg-red-500/5 border border-red-500/10" : "bg-emerald-500/5 border border-emerald-500/10"
                }`}>
                  {falta
                    ? <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                    : <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  }
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-white truncate">{ing.nome}</p>
                    <p className="text-[10px] text-slate-500">{ing.quantidade} {ing.unidade}</p>
                  </div>
                  {ing.custo > 0 && (
                    <span className="text-[10px] text-slate-500 shrink-0">R$ {ing.custo.toFixed(2)}</span>
                  )}
                </div>
              );
            })}
          </div>

          {receita.faltantes.length > 0 && (
            <Button
              onClick={() => onAdicionarFaltantes(receita.faltantes)}
              className="w-full bg-blue-600 hover:bg-blue-700 rounded-xl text-sm"
            >
              <ShoppingCart className="w-4 h-4 mr-2" />
              Adicionar {receita.faltantes.length} faltante{receita.faltantes.length !== 1 ? "s" : ""} à Lista de Compras
            </Button>
          )}
        </div>
      )}

      {/* Toggle */}
      <div className="px-5 pb-3 flex justify-center">
        <button onClick={() => setExpandido(!expandido)} className="text-slate-600 hover:text-slate-400 transition-colors">
          {expandido ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}