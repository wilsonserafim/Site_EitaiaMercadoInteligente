import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Loader2, Sparkles, CalendarClock, Tag, Star, ChevronDown, ChevronUp } from "lucide-react";

const PERIOD_LABELS = {
  inicio_mes: { label: "Início do mês", sub: "dias 1–10", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  meio_mes: { label: "Meio do mês", sub: "dias 11–20", color: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20" },
  fim_mes: { label: "Fim do mês", sub: "dias 21–31", color: "bg-purple-500/10 text-purple-400 border-purple-500/20" },
  qualquer: { label: "Qualquer período", sub: "preço estável", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
};

export default function SugestoesCompraCard({ produtos, notas }) {
  const [loading, setLoading] = useState(false);
  const [sugestoes, setSugestoes] = useState(null);
  const [expanded, setExpanded] = useState(null);

  const gerarSugestoes = async () => {
    setLoading(true);
    setSugestoes(null);

    // Build aggregated product + timing data
    const prodMap = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key || !p.data_compra) return;
      if (!prodMap[key]) prodMap[key] = { nome: p.nome_produto, compras: [] };
      const dia = new Date(p.data_compra).getDate();
      prodMap[key].compras.push({
        dia,
        preco: p.valor_unitario || p.valor_total || 0,
        local: p.estabelecimento,
        mes: p.data_compra?.substring(0, 7),
      });
    });

    const top15 = Object.values(prodMap)
      .filter((p) => p.compras.length >= 2)
      .sort((a, b) => b.compras.length - a.compras.length)
      .slice(0, 15);

    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Você é um especialista em padrões de compras de supermercado no Brasil.

Com base nos dados de compra abaixo, identifique:
1. Para cada produto, qual período do mês (início, meio ou fim) o preço costuma ser menor
2. Se há promoções sazonais identificáveis  
3. O potencial de economia comprando no momento certo
4. Dica prática de compra

Dados de compras (dia do mês e preço pago):
${JSON.stringify(top15, null, 2)}

Retorne sugestões para os 8 produtos com maior potencial de economia ao comprar no momento certo.`,
      response_json_schema: {
        type: "object",
        properties: {
          sugestoes: {
            type: "array",
            items: {
              type: "object",
              properties: {
                produto: { type: "string" },
                melhor_periodo: { type: "string", enum: ["inicio_mes", "meio_mes", "fim_mes", "qualquer"] },
                economia_estimada_pct: { type: "number" },
                motivo: { type: "string" },
                dica: { type: "string" },
                urgencia: { type: "string", enum: ["alta", "media", "baixa"] },
              },
            },
          },
          resumo_geral: { type: "string" },
          economia_total_estimada: { type: "number" },
        },
      },
    });

    setSugestoes(res);
    setLoading(false);
  };

  const urgenciaStyle = {
    alta: "bg-red-500/10 text-red-400",
    media: "bg-yellow-500/10 text-yellow-400",
    baixa: "bg-emerald-500/10 text-emerald-400",
  };

  return (
    <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 flex items-center justify-center">
          <CalendarClock className="w-5 h-5 text-blue-400" />
        </div>
        <div>
          <h3 className="text-base font-bold text-white">Sugestões de Compra Otimizada</h3>
          <p className="text-xs text-slate-500">Melhor período do mês para comprar cada produto</p>
        </div>
      </div>

      {!sugestoes && !loading && (
        <div className="text-center py-8">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/10 flex items-center justify-center mx-auto mb-4">
            <CalendarClock className="w-8 h-8 text-blue-400/50" />
          </div>
          <p className="text-sm text-slate-400 mb-6 max-w-xs mx-auto">
            Analise o calendário de preços dos seus produtos e descubra quando comprar mais barato.
          </p>
          <Button
            onClick={gerarSugestoes}
            disabled={produtos.length < 4}
            className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 rounded-xl px-8 mx-auto"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            Analisar Calendário de Compras
          </Button>
          {produtos.length < 4 && (
            <p className="text-xs text-slate-500 mt-3">Importe mais notas para análise completa</p>
          )}
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-2 border-blue-500/20 border-t-blue-500 animate-spin" />
            <CalendarClock className="w-5 h-5 text-blue-400 absolute inset-0 m-auto" />
          </div>
          <p className="text-sm text-slate-400">Mapeando padrões de preço por período...</p>
        </div>
      )}

      {sugestoes && (
        <div className="space-y-4">
          {/* Summary */}
          {sugestoes.economia_total_estimada > 0 && (
            <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wider">Economia Potencial Mensal</p>
                  <p className="text-2xl font-bold text-emerald-400 mt-0.5">
                    R$ {sugestoes.economia_total_estimada?.toFixed(2)}
                  </p>
                </div>
                <Star className="w-8 h-8 text-emerald-400/30" />
              </div>
              {sugestoes.resumo_geral && (
                <p className="text-xs text-slate-400 mt-2 border-t border-emerald-500/10 pt-2">{sugestoes.resumo_geral}</p>
              )}
            </div>
          )}

          {/* Suggestions */}
          <div className="space-y-2">
            {sugestoes.sugestoes?.map((s, idx) => {
              const period = PERIOD_LABELS[s.melhor_periodo] || PERIOD_LABELS.qualquer;
              const isOpen = expanded === idx;
              return (
                <button
                  key={idx}
                  onClick={() => setExpanded(isOpen ? null : idx)}
                  className="w-full text-left p-4 rounded-xl bg-[#1C2235] hover:bg-[#20273D] transition-colors border border-transparent hover:border-[#2E3650]"
                >
                  <div className="flex items-center gap-3">
                    <div className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold shrink-0 ${period.color}`}>
                      {period.label}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">{s.produto}</p>
                      <p className="text-xs text-slate-500">{period.sub}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {s.economia_estimada_pct > 0 && (
                        <span className="text-xs font-bold text-emerald-400">-{s.economia_estimada_pct?.toFixed(0)}%</span>
                      )}
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${urgenciaStyle[s.urgencia] || ""}`}>
                        {s.urgencia}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                  </div>
                  {isOpen && (
                    <div className="mt-3 pt-3 border-t border-[#2E3650] space-y-2">
                      <p className="text-xs text-slate-400">{s.motivo}</p>
                      <div className="flex items-start gap-2 p-2.5 rounded-lg bg-blue-500/5 border border-blue-500/10">
                        <Tag className="w-3.5 h-3.5 text-blue-400 mt-0.5 shrink-0" />
                        <p className="text-xs text-blue-300">{s.dica}</p>
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <Button
            onClick={gerarSugestoes}
            variant="outline"
            size="sm"
            className="w-full border-[#1E2538] text-slate-400 rounded-xl"
          >
            <Sparkles className="w-3.5 h-3.5 mr-2" /> Reanalisar
          </Button>
        </div>
      )}
    </div>
  );
}