import React, { useMemo } from "react";
import { RefreshCw, Plus } from "lucide-react";
import { parseISO, differenceInDays } from "date-fns";

export default function SugestoesRecompra({ produtos, onAdicionarItem }) {
  const sugestoes = useMemo(() => {
    const agora = new Date();
    const ultimaCompra = {};

    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key || !p.data_compra) return;
      const d = parseISO(p.data_compra);
      if (!ultimaCompra[key]) {
        ultimaCompra[key] = {
          nome: p.nome_produto,
          unidade: p.unidade || "UN",
          precos: [],
          datas: [],
          estabelecimento: p.estabelecimento,
        };
      }
      ultimaCompra[key].precos.push(p.valor_unitario || 0);
      ultimaCompra[key].datas.push(d);
    });

    return Object.values(ultimaCompra)
      .map((item) => {
        const datasOrdenadas = item.datas.sort((a, b) => a - b);
        const ultima = datasOrdenadas[datasOrdenadas.length - 1];
        const dias = differenceInDays(agora, ultima);

        // Calcula ciclo médio de recompra
        let cicloMedio = 30;
        if (datasOrdenadas.length >= 2) {
          const intervalos = [];
          for (let i = 1; i < datasOrdenadas.length; i++) {
            intervalos.push(differenceInDays(datasOrdenadas[i], datasOrdenadas[i - 1]));
          }
          cicloMedio = Math.round(intervalos.reduce((a, b) => a + b, 0) / intervalos.length);
        }

        const urgencia = dias / cicloMedio; // >= 0.8 = prestes a acabar
        return { ...item, dias, cicloMedio, urgencia, ultimoPreco: item.precos[item.precos.length - 1] };
      })
      .filter((item) => item.urgencia >= 0.75 && item.cicloMedio > 0)
      .sort((a, b) => b.urgencia - a.urgencia)
      .slice(0, 8);
  }, [produtos]);

  if (sugestoes.length === 0) return null;

  return (
    <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-5 mb-6">
      <div className="flex items-center gap-2 mb-4">
        <RefreshCw className="w-4 h-4 text-amber-400" />
        <h3 className="text-sm font-semibold text-amber-300">Prestes a acabar — Recompra sugerida</h3>
        <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-medium">
          {sugestoes.length} produtos
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {sugestoes.map((item) => {
          const pct = Math.min(item.urgencia * 100, 100);
          const cor = pct >= 100 ? "bg-red-500" : pct >= 85 ? "bg-orange-500" : "bg-amber-500";
          return (
            <div key={item.nome} className="flex items-center gap-3 bg-[#161B28] rounded-xl p-3 border border-[#1E2538]">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white font-medium truncate">{item.nome}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {item.dias}d sem comprar • ciclo ~{item.cicloMedio}d
                </p>
                <div className="w-full h-1 bg-[#1E2538] rounded-full mt-1.5 overflow-hidden">
                  <div className={`h-full rounded-full ${cor}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
              <button
                onClick={() => onAdicionarItem(item)}
                className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 transition-colors shrink-0"
                title="Adicionar à lista"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}