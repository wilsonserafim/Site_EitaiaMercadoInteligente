import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  Sparkles,
  RefreshCw,
  Link2,
  Clock,
  ShoppingCart,
  Layers,
  ChevronDown,
  ChevronUp,
  PlusCircle,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export default function PadraoConsumoCard({ produtos, notas }) {
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [expandedGroup, setExpandedGroup] = useState(null);
  const queryClient = useQueryClient();

  const analisarPadrao = async () => {
    setLoading(true);
    setResultado(null);

    // Build purchase sessions (per nota)
    const sessoes = {};
    produtos.forEach((p) => {
      if (!p.nota_id) return;
      if (!sessoes[p.nota_id]) sessoes[p.nota_id] = { data: p.data_compra, itens: [] };
      sessoes[p.nota_id].itens.push(p.nome_produto?.toLowerCase().trim());
    });

    // Frequency map
    const freqMap = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key) return;
      if (!freqMap[key]) freqMap[key] = { nome: p.nome_produto, datas: [] };
      if (p.data_compra) freqMap[key].datas.push(p.data_compra);
    });

    const prodFreq = Object.values(freqMap)
      .map((p) => {
        const datas = p.datas.sort();
        let cicloDias = null;
        if (datas.length >= 2) {
          const diffs = [];
          for (let i = 1; i < datas.length; i++) {
            const diff = (new Date(datas[i]) - new Date(datas[i - 1])) / 86400000;
            if (diff > 0) diffs.push(diff);
          }
          cicloDias = diffs.length > 0 ? Math.round(diffs.reduce((a, b) => a + b) / diffs.length) : null;
        }
        return { nome: p.nome, vezes: p.datas.length, cicloDias, ultimaCompra: datas[datas.length - 1] };
      })
      .filter((p) => p.vezes >= 2)
      .sort((a, b) => b.vezes - a.vezes)
      .slice(0, 20);

    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Você é um analista de comportamento de consumo de supermercado no Brasil.

Com base nos dados de compras abaixo, identifique:
1. Grupos de produtos frequentemente comprados juntos (market basket analysis)
2. Ciclos de recompra de cada produto (de quantos em quantos dias)
3. Produtos que provavelmente precisam ser repostos em breve (baseado no ciclo)
4. Padrões interessantes de consumo
5. Sugestões para otimizar a lista de compras

Sessões de compra (produtos comprados juntos):
${JSON.stringify(Object.values(sessoes).slice(0, 20), null, 2)}

Frequência de compra por produto:
${JSON.stringify(prodFreq, null, 2)}`,
      response_json_schema: {
        type: "object",
        properties: {
          grupos_combinados: {
            type: "array",
            items: {
              type: "object",
              properties: {
                nome_grupo: { type: "string" },
                produtos: { type: "array", items: { type: "string" } },
                frequencia_combinada: { type: "number" },
                descricao: { type: "string" },
              },
            },
          },
          ciclos_recompra: {
            type: "array",
            items: {
              type: "object",
              properties: {
                produto: { type: "string" },
                ciclo_dias: { type: "number" },
                ultima_compra: { type: "string" },
                proxima_compra_estimada: { type: "string" },
                status: { type: "string", enum: ["no_prazo", "comprando_em_breve", "atrasado"] },
              },
            },
          },
          insights: {
            type: "array",
            items: { type: "string" },
          },
          score_otimizacao: { type: "number" },
        },
      },
    });

    setResultado(res);
    setLoading(false);
  };

  const addToLista = async (produtos_grupo) => {
    const itens = produtos_grupo.map((nome) => ({
      nome_produto: nome,
      quantidade_sugerida: 1,
      unidade: "UN",
      ultimo_preco: 0,
      menor_preco: 0,
      melhor_local: "",
      marcado: false,
    }));
    await base44.entities.ListaCompras.create({
      nome: `Grupo sugerido pela IA`,
      itens,
      total_estimado: 0,
      status: "ativa",
    });
    queryClient.invalidateQueries({ queryKey: ["listas"] });
    toast.success("Grupo adicionado à lista de compras!");
  };

  const statusStyle = {
    no_prazo: "bg-emerald-500/10 text-emerald-400",
    comprando_em_breve: "bg-yellow-500/10 text-yellow-400",
    atrasado: "bg-red-500/10 text-red-400",
  };
  const statusLabel = {
    no_prazo: "No prazo",
    comprando_em_breve: "Repor em breve",
    atrasado: "Repor agora",
  };

  return (
    <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500/20 to-amber-500/20 flex items-center justify-center">
          <Layers className="w-5 h-5 text-orange-400" />
        </div>
        <div>
          <h3 className="text-base font-bold text-white">Analisador de Padrão de Consumo</h3>
          <p className="text-xs text-slate-500">Produtos combinados, ciclos e previsão de reposição</p>
        </div>
      </div>

      {!resultado && !loading && (
        <div className="text-center py-8">
          <div className="w-16 h-16 rounded-2xl bg-orange-500/10 flex items-center justify-center mx-auto mb-4">
            <Layers className="w-8 h-8 text-orange-400/50" />
          </div>
          <p className="text-sm text-slate-400 mb-6 max-w-xs mx-auto">
            Identifique ciclos de consumo, produtos sempre comprados juntos e quando repor o estoque.
          </p>
          <Button
            onClick={analisarPadrao}
            disabled={produtos.length < 6}
            className="bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 rounded-xl px-8 mx-auto"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            Analisar Padrão de Consumo
          </Button>
          {produtos.length < 6 && (
            <p className="text-xs text-slate-500 mt-3">Importe mais notas para análise completa</p>
          )}
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-2 border-orange-500/20 border-t-orange-500 animate-spin" />
            <Layers className="w-5 h-5 text-orange-400 absolute inset-0 m-auto" />
          </div>
          <p className="text-sm text-slate-400">Identificando padrões de consumo...</p>
        </div>
      )}

      {resultado && (
        <div className="space-y-6">
          {/* Score */}
          {resultado.score_otimizacao != null && (
            <div className="flex items-center justify-between p-4 rounded-xl bg-[#1C2235]">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Score de Otimização</p>
                <p className="text-sm text-slate-300 mt-0.5">Quão otimizado está seu padrão de compras</p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-orange-400">{resultado.score_otimizacao}</p>
                <p className="text-xs text-slate-500">/100</p>
              </div>
            </div>
          )}

          {/* Grupos combinados */}
          {resultado.grupos_combinados?.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Link2 className="w-4 h-4 text-orange-400" />
                <h4 className="text-sm font-semibold text-slate-300">Produtos Frequentemente Combinados</h4>
              </div>
              <div className="space-y-2">
                {resultado.grupos_combinados.slice(0, 4).map((g, idx) => {
                  const isOpen = expandedGroup === idx;
                  return (
                    <div key={idx} className="rounded-xl bg-[#1C2235] border border-transparent hover:border-[#2E3650] transition-colors overflow-hidden">
                      <button
                        onClick={() => setExpandedGroup(isOpen ? null : idx)}
                        className="w-full text-left p-3 flex items-center gap-3"
                      >
                        <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center text-xs font-bold text-orange-400 shrink-0">
                          {g.frequencia_combinada || idx + 1}x
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white">{g.nome_grupo}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {g.produtos?.slice(0, 3).join(" • ")}
                            {g.produtos?.length > 3 && ` +${g.produtos.length - 3}`}
                          </p>
                        </div>
                        {isOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                      </button>
                      {isOpen && (
                        <div className="px-3 pb-3 space-y-2">
                          <p className="text-xs text-slate-400">{g.descricao}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {g.produtos?.map((p) => (
                              <span key={p} className="text-xs px-2 py-1 rounded-lg bg-orange-500/10 text-orange-300 border border-orange-500/10">
                                {p}
                              </span>
                            ))}
                          </div>
                          <Button
                            size="sm"
                            onClick={() => addToLista(g.produtos)}
                            className="w-full bg-orange-600/20 hover:bg-orange-600/30 text-orange-400 border border-orange-500/20 rounded-lg text-xs"
                          >
                            <PlusCircle className="w-3 h-3 mr-1.5" /> Adicionar à lista
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Ciclos de recompra */}
          {resultado.ciclos_recompra?.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Clock className="w-4 h-4 text-blue-400" />
                <h4 className="text-sm font-semibold text-slate-300">Ciclos de Recompra</h4>
              </div>
              <div className="space-y-2">
                {resultado.ciclos_recompra.slice(0, 6).map((c, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-3 rounded-xl bg-[#1C2235]">
                    <RefreshCw className="w-4 h-4 text-slate-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">{c.produto}</p>
                      <p className="text-xs text-slate-500">
                        A cada ~{c.ciclo_dias} dias • Próxima: {c.proxima_compra_estimada || "—"}
                      </p>
                    </div>
                    <span className={`text-[10px] px-2 py-1 rounded-full font-medium shrink-0 ${statusStyle[c.status] || ""}`}>
                      {statusLabel[c.status] || c.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Insights */}
          {resultado.insights?.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-4 h-4 text-violet-400" />
                <h4 className="text-sm font-semibold text-slate-300">Insights da IA</h4>
              </div>
              <div className="space-y-2">
                {resultado.insights.map((insight, idx) => (
                  <div key={idx} className="flex items-start gap-2 p-3 rounded-xl bg-violet-500/5 border border-violet-500/10">
                    <span className="text-violet-400 text-xs mt-0.5 font-bold">{idx + 1}.</span>
                    <p className="text-xs text-slate-300 leading-relaxed">{insight}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Button
            onClick={analisarPadrao}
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