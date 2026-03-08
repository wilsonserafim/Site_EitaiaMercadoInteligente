import React, { useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { BrainCircuit, Sparkles, FileDown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "react-router-dom";
import { createPageUrl } from "../utils";
import { Button } from "@/components/ui/button";
import PageHeader from "../components/common/PageHeader";
import PrevisaoPrecosCard from "../components/ia/PrevisaoPrecosCard";
import SugestoesCompraCard from "../components/ia/SugestoesCompraCard";
import PadraoConsumoCard from "../components/ia/PadraoConsumoCard";
import AlertasAtivosCard from "../components/ia/AlertasAtivosCard";

export default function IAPreditiva() {
  const { data: produtos = [], isLoading: loadingProdutos } = useQuery({
    queryKey: ["produtos"],
    queryFn: () => base44.entities.Produto.list("-data_compra"),
  });

  const { data: notas = [], isLoading: loadingNotas } = useQuery({
    queryKey: ["notas"],
    queryFn: () => base44.entities.NotaFiscal.list("-data_compra"),
  });

  const isLoading = loadingProdutos || loadingNotas;

  // Unique product names for the previsor selector
  const produtosUnicos = useMemo(() => {
    const map = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key) return;
      if (!map[key]) map[key] = { nome: p.nome_produto, count: 0 };
      map[key].count++;
    });
    return Object.values(map)
      .filter((p) => p.count >= 2)
      .sort((a, b) => b.count - a.count);
  }, [produtos]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64 bg-[#1C2235]" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-72 rounded-2xl bg-[#1C2235]" />
          ))}
        </div>
      </div>
    );
  }

  if (produtos.length < 2) {
    return (
      <div>
        <PageHeader
          title="IA Preditiva"
          description="Previsões, sugestões e padrões de consumo com inteligência artificial"
        />
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center mb-6">
            <BrainCircuit className="w-10 h-10 text-violet-400/60" />
          </div>
          <h3 className="text-lg font-semibold text-slate-200 mb-2">Dados insuficientes para análise</h3>
          <p className="text-sm text-slate-500 max-w-md mb-8">
            Para ativar os módulos de IA preditiva, importe pelo menos 2 notas fiscais com produtos.
            Quanto mais dados, mais precisas serão as previsões.
          </p>
          <Link to={createPageUrl("ImportarNota")}>
            <Button className="bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 rounded-xl px-8">
              <FileDown className="w-4 h-4 mr-2" />
              Importar Nota Fiscal
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center">
            <BrainCircuit className="w-5 h-5 text-violet-400" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">IA Preditiva</h1>
            <p className="text-sm text-slate-500">
              Análises inteligentes com base em {produtos.length} registros de {notas.length} notas fiscais
            </p>
          </div>
        </div>
      </div>

      {/* Hero info bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Produtos Rastreados", value: produtosUnicos.length, color: "text-violet-400" },
          { label: "Notas Analisadas", value: notas.length, color: "text-blue-400" },
          { label: "Módulos de IA", value: "3", color: "text-orange-400" },
          { label: "Alertas Ativos", value: "—", color: "text-yellow-400", live: true },
        ].map((item) => (
          <div key={item.label} className="bg-[#161B28] border border-[#1E2538] rounded-xl p-4 text-center">
            <p className={`text-xl font-bold ${item.color}`}>{item.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{item.label}</p>
          </div>
        ))}
      </div>

      {/* Alertas automáticos (sem clique) */}
      <AlertasAtivosCard produtos={produtos} />

      {/* Módulo 1 – Previsor de Preços */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="w-6 h-6 rounded-lg bg-violet-500/20 text-violet-400 text-xs font-bold flex items-center justify-center">1</span>
          <h2 className="text-base font-semibold text-slate-200">Previsor de Preços</h2>
        </div>
        <p className="text-xs text-slate-500 mb-4 ml-8">
          Selecione um produto e veja a estimativa de preços para os próximos meses com análise de tendência.
        </p>
        <PrevisaoPrecosCard produtosUnicos={produtosUnicos} produtos={produtos} />
      </div>

      {/* Módulos 2 e 3 em grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-6 h-6 rounded-lg bg-blue-500/20 text-blue-400 text-xs font-bold flex items-center justify-center">2</span>
            <h2 className="text-base font-semibold text-slate-200">Sugestões de Compra Otimizada</h2>
          </div>
          <p className="text-xs text-slate-500 mb-4 ml-8">
            Descubra o melhor período do mês para comprar cada produto e economize.
          </p>
          <SugestoesCompraCard produtos={produtos} notas={notas} />
        </div>

        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-6 h-6 rounded-lg bg-orange-500/20 text-orange-400 text-xs font-bold flex items-center justify-center">3</span>
            <h2 className="text-base font-semibold text-slate-200">Analisador de Padrão de Consumo</h2>
          </div>
          <p className="text-xs text-slate-500 mb-4 ml-8">
            Identifique produtos combinados, ciclos de recompra e otimize sua rotina de compras.
          </p>
          <PadraoConsumoCard produtos={produtos} notas={notas} />
        </div>
      </div>

      {/* Footer note */}
      <div className="flex items-start gap-3 p-4 rounded-xl bg-[#161B28] border border-[#1E2538]">
        <Sparkles className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-500 leading-relaxed">
          As previsões são geradas por IA com base no seu histórico de compras. A precisão aumenta com o volume de dados.
          Quanto mais notas fiscais importadas, melhores serão as análises e recomendações.
        </p>
      </div>
    </div>
  );
}