import React, { useState } from "react";
import { AlertTriangle, Minus, Plus, Settings, Trash2, Check, X } from "lucide-react";

export default function DespensaItem({ item, onUpdate, onDelete }) {
  const [editando, setEditando] = useState(false);
  const [qtdMinima, setQtdMinima] = useState(item.quantidade_minima ?? 1);
  const abaixoMinimo = (item.quantidade_atual ?? 0) <= (item.quantidade_minima ?? 1);

  const alterarQtd = (delta) => {
    const nova = Math.max(0, (item.quantidade_atual ?? 0) + delta);
    onUpdate(item.id, { quantidade_atual: nova });
  };

  const salvarMinimo = () => {
    onUpdate(item.id, { quantidade_minima: Number(qtdMinima) });
    setEditando(false);
  };

  return (
    <div className={`p-4 rounded-xl border transition-all ${
      abaixoMinimo
        ? "bg-red-500/5 border-red-500/20"
        : "bg-[#161B28] border-[#1E2538] hover:border-[#2E3650]"
    }`}>
      <div className="flex items-start gap-3">
        {abaixoMinimo && (
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-white truncate">{item.nome_produto}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {item.unidade || "UN"}
            {item.ultimo_preco > 0 && ` • R$ ${item.ultimo_preco.toFixed(2)}`}
            {item.data_ultima_compra && ` • Comprado em ${new Date(item.data_ultima_compra).toLocaleDateString("pt-BR")}`}
          </p>
          {abaixoMinimo && (
            <p className="text-xs text-red-400 mt-1 font-medium">
              Abaixo do mínimo ({item.quantidade_minima ?? 1} {item.unidade || "UN"})
            </p>
          )}
        </div>

        {/* Controle de quantidade */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => alterarQtd(-1)}
            className="w-7 h-7 rounded-lg bg-[#1C2235] hover:bg-[#2E3650] flex items-center justify-center text-slate-400 hover:text-white transition-colors"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="w-8 text-center text-sm font-bold text-white">
            {item.quantidade_atual ?? 0}
          </span>
          <button
            onClick={() => alterarQtd(1)}
            className="w-7 h-7 rounded-lg bg-[#1C2235] hover:bg-[#2E3650] flex items-center justify-center text-slate-400 hover:text-white transition-colors"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Configurar mínimo */}
      <div className="mt-3 flex items-center gap-2">
        {editando ? (
          <>
            <span className="text-xs text-slate-500">Mín:</span>
            <input
              type="number"
              min="0"
              value={qtdMinima}
              onChange={(e) => setQtdMinima(e.target.value)}
              className="w-14 h-6 rounded-lg bg-[#0A0D14] border border-[#2E3650] text-white text-xs text-center focus:outline-none focus:border-emerald-500"
            />
            <button onClick={salvarMinimo} className="p-1 rounded text-emerald-400 hover:bg-emerald-500/20">
              <Check className="w-3 h-3" />
            </button>
            <button onClick={() => setEditando(false)} className="p-1 rounded text-slate-500 hover:bg-slate-500/20">
              <X className="w-3 h-3" />
            </button>
          </>
        ) : (
          <button
            onClick={() => setEditando(true)}
            className="flex items-center gap-1 text-xs text-slate-600 hover:text-slate-400 transition-colors"
          >
            <Settings className="w-3 h-3" />
            Mínimo: {item.quantidade_minima ?? 1}
          </button>
        )}
        <button
          onClick={() => onDelete(item.id)}
          className="ml-auto p-1 rounded text-slate-700 hover:text-red-400 hover:bg-red-500/10 transition-colors"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}