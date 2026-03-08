import React, { useMemo } from "react";
import { Bell, TrendingUp, RefreshCw, Zap } from "lucide-react";
import { differenceInDays, parseISO } from "date-fns";
import { Link } from "react-router-dom";
import { createPageUrl } from "../../utils";

export default function AlertasAtivosCard({ produtos }) {
  const alertas = useMemo(() => {
    const result = [];

    // 1. Produtos com aumento recente de preço (>5%)
    const prodMap = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key) return;
      if (!prodMap[key]) prodMap[key] = { nome: p.nome_produto, compras: [] };
      prodMap[key].compras.push({
        data: p.data_compra,
        preco: p.valor_unitario || p.valor_total || 0,
      });
    });

    Object.values(prodMap).forEach((p) => {
      const sorted = p.compras
        .filter((c) => c.preco > 0 && c.data)
        .sort((a, b) => new Date(a.data) - new Date(b.data));
      if (sorted.length < 2) return;

      const primeiroPreco = sorted[0].preco;
      const ultimoPreco = sorted[sorted.length - 1].preco;
      const variacao = ((ultimoPreco - primeiroPreco) / primeiroPreco) * 100;

      if (variacao > 5) {
        result.push({
          tipo: "aumento",
          produto: p.nome,
          variacao: variacao.toFixed(1),
          preco_inicial: primeiroPreco,
          preco_atual: ultimoPreco,
          icon: TrendingUp,
          cor: "text-red-400",
          bg: "bg-red-500/10",
          borda: "border-red-500/20",
          msg: `Subiu ${variacao.toFixed(1)}% (R$ ${primeiroPreco.toFixed(2)} → R$ ${ultimoPreco.toFixed(2)})`,
        });
      }
    });

    // 2. Produtos para repor (última compra > 25 dias)
    Object.values(prodMap).forEach((p) => {
      if (p.compras.length < 2) return;
      const sorted = p.compras.filter((c) => c.data).sort((a, b) => new Date(b.data) - new Date(a.data));
      const ultimaCompra = sorted[0]?.data;
      if (!ultimaCompra) return;

      const diasDesde = differenceInDays(new Date(), parseISO(ultimaCompra));
      if (diasDesde > 25) {
        result.push({
          tipo: "reposicao",
          produto: p.nome,
          diasDesde,
          icon: RefreshCw,
          cor: "text-yellow-400",
          bg: "bg-yellow-500/10",
          borda: "border-yellow-500/20",
          msg: `Não comprado há ${diasDesde} dias`,
        });
      }
    });

    return result.slice(0, 8);
  }, [produtos]);

  if (alertas.length === 0) return null;

  return (
    <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-yellow-400" />
          <h3 className="text-sm font-semibold text-white">Alertas Ativos</h3>
          <span className="w-5 h-5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
            {alertas.length}
          </span>
        </div>
      </div>
      <div className="space-y-2">
        {alertas.map((alerta, idx) => {
          const Icon = alerta.icon;
          return (
            <div
              key={idx}
              className={`flex items-center gap-3 p-3 rounded-xl border ${alerta.bg} ${alerta.borda}`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${alerta.cor}`} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white truncate">{alerta.produto}</p>
                <p className={`text-xs ${alerta.cor}`}>{alerta.msg}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}