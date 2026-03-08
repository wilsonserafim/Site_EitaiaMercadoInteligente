import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ChefHat, Sparkles, Loader2, ShoppingCart, AlertTriangle } from "lucide-react";
import PageHeader from "../components/common/PageHeader";
import EmptyState from "../components/common/EmptyState";
import ReceitaCard from "../components/receitas/ReceitaCard";
import { toast } from "sonner";

export default function Receitas() {
  const [receitas, setReceitas] = useState([]);
  const [gerando, setGerando] = useState(false);
  const [tipoRefeicao, setTipoRefeicao] = useState("variado");
  const queryClient = useQueryClient();

  const { data: despensa = [], isLoading: loadingDespensa } = useQuery({
    queryKey: ["despensa"],
    queryFn: () => base44.entities.Despensa.list("nome_produto"),
  });

  const { data: listas = [] } = useQuery({
    queryKey: ["listas"],
    queryFn: () => base44.entities.ListaCompras.list("-created_date"),
  });

  const produtosDisponiveis = useMemo(
    () => despensa.filter((d) => (d.quantidade_atual ?? 0) > 0).map((d) => ({
      nome: d.nome_produto,
      quantidade: d.quantidade_atual,
      unidade: d.unidade || "UN",
      preco: d.ultimo_preco || 0,
    })),
    [despensa]
  );

  const gerarReceitas = async () => {
    if (produtosDisponiveis.length < 3) {
      toast.error("Adicione pelo menos 3 produtos à despensa para gerar receitas.");
      return;
    }
    setGerando(true);

    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Você é um chef brasileiro especialista em culinária econômica e saudável.
      
Com base nos produtos disponíveis na despensa do usuário, sugira 5 receitas práticas e deliciosas.

PRODUTOS DISPONÍVEIS NA DESPENSA:
${produtosDisponiveis.map((p) => `- ${p.nome} (${p.quantidade} ${p.unidade}, R$ ${p.preco.toFixed(2)} cada)`).join("\n")}

TIPO DE REFEIÇÃO DESEJADO: ${tipoRefeicao}

Para cada receita, forneça:
1. Nome criativo e apetitoso
2. Descrição curta (1 frase)
3. Porções que rende
4. Lista de ingredientes com quantidades e unidades
5. Para cada ingrediente, indique se está na despensa ou é faltante
6. Custo estimado total em R$

IMPORTANTE: Priorize receitas que usem o máximo de ingredientes já disponíveis. Para ingredientes faltantes, estime preços típicos de mercado brasileiro.`,
      response_json_schema: {
        type: "object",
        properties: {
          receitas: {
            type: "array",
            items: {
              type: "object",
              properties: {
                nome: { type: "string" },
                descricao: { type: "string" },
                porcoes: { type: "number" },
                custo_total: { type: "number" },
                ingredientes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      nome: { type: "string" },
                      quantidade: { type: "number" },
                      unidade: { type: "string" },
                      disponivel_na_despensa: { type: "boolean" },
                      custo_estimado: { type: "number" },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    // Cruza ingredientes com despensa para calcular faltantes reais
    const nomesDespensa = new Set(despensa.map((d) => d.nome_produto?.toLowerCase().trim()));
    const receitasProcessadas = (res.receitas || []).map((r) => {
      const ingredientesProcessados = r.ingredientes.map((ing) => ({
        nome: ing.nome,
        quantidade: ing.quantidade,
        unidade: ing.unidade,
        custo: ing.custo_estimado || 0,
        naDesapnsa: nomesDespensa.has(ing.nome?.toLowerCase().trim()) || ing.disponivel_na_despensa,
      }));
      const faltantes = ingredientesProcessados.filter((i) => !i.naDesapnsa);
      const custoTotal = ingredientesProcessados.reduce((s, i) => s + (i.custo || 0), 0);
      return {
        nome: r.nome,
        descricao: r.descricao,
        porcoes: r.porcoes || 2,
        custoTotal: Math.round((r.custo_total || custoTotal) * 100) / 100,
        ingredientes: ingredientesProcessados.map((i) => ({
          nome: i.nome,
          quantidade: i.quantidade,
          unidade: i.unidade,
          custo: i.custo,
        })),
        faltantes: faltantes.map((f) => ({
          nome: f.nome,
          quantidade_sugerida: f.quantidade || 1,
          unidade: f.unidade || "UN",
          ultimo_preco: f.custo || 0,
          menor_preco: f.custo || 0,
          melhor_local: "",
          marcado: false,
        })),
      };
    });

    setReceitas(receitasProcessadas.sort((a, b) => a.faltantes.length - b.faltantes.length));
    setGerando(false);
  };

  const adicionarFaltantesNaLista = async (faltantes) => {
    let lista = listas.find((l) => l.status === "ativa");
    if (!lista) {
      lista = await base44.entities.ListaCompras.create({
        nome: `Lista ${new Date().toLocaleDateString("pt-BR")}`,
        itens: [],
        total_estimado: 0,
        status: "ativa",
      });
    }

    const itensExistentes = lista.itens || [];
    const nomesExistentes = new Set(itensExistentes.map((i) => i.nome_produto?.toLowerCase().trim()));
    const novos = faltantes.filter((f) => !nomesExistentes.has(f.nome?.toLowerCase().trim()));

    if (novos.length === 0) {
      toast.info("Todos os itens já estão na lista de compras.");
      return;
    }

    const itensAtualizados = [...itensExistentes, ...novos];
    const novoTotal = itensAtualizados.reduce((s, i) => s + (i.ultimo_preco || 0) * (i.quantidade_sugerida || 1), 0);
    await base44.entities.ListaCompras.update(lista.id, {
      itens: itensAtualizados,
      total_estimado: Math.round(novoTotal * 100) / 100,
    });

    queryClient.invalidateQueries({ queryKey: ["listas"] });
    toast.success(`${novos.length} item(ns) adicionado(s) à Lista Inteligente!`);
  };

  const TIPOS = [
    { value: "variado", label: "Variado" },
    { value: "café da manhã", label: "Café da manhã" },
    { value: "almoço", label: "Almoço" },
    { value: "jantar", label: "Jantar" },
    { value: "lanche", label: "Lanche" },
    { value: "vegetariano", label: "Vegetariano" },
    { value: "econômico", label: "Econômico" },
  ];

  if (loadingDespensa) {
    return (
      <div className="space-y-4">
        <PageHeader title="Sugestão de Receitas" />
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-[#161B28] animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Sugestão de Receitas" description="Receitas baseadas no que você já tem em casa" />

      {/* Config + botão */}
      <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5 mb-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center">
            <ChefHat className="w-5 h-5 text-orange-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Gerar Receitas com IA</h3>
            <p className="text-xs text-slate-500">
              {produtosDisponiveis.length} produto{produtosDisponiveis.length !== 1 ? "s" : ""} disponível{produtosDisponiveis.length !== 1 ? "is" : ""} na despensa
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          {TIPOS.map((t) => (
            <button
              key={t.value}
              onClick={() => setTipoRefeicao(t.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                tipoRefeicao === t.value
                  ? "bg-orange-500/15 border-orange-500/30 text-orange-400"
                  : "bg-[#1C2235] border-[#1E2538] text-slate-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {despensa.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-amber-400 bg-amber-500/5 border border-amber-500/15 rounded-xl p-3">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Adicione produtos à sua Despensa Virtual primeiro para gerar receitas personalizadas.
          </div>
        ) : (
          <Button
            onClick={gerarReceitas}
            disabled={gerando || produtosDisponiveis.length < 3}
            className="w-full bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 rounded-xl"
          >
            {gerando
              ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Gerando receitas...</>
              : <><Sparkles className="w-4 h-4 mr-2" /> Gerar 5 Receitas</>
            }
          </Button>
        )}
      </div>

      {/* Receitas */}
      {receitas.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-slate-400">
              {receitas.filter((r) => r.faltantes.length === 0).length} prontas para fazer •{" "}
              {receitas.filter((r) => r.faltantes.length > 0).length} precisam de itens extras
            </p>
            <button
              onClick={() => setReceitas([])}
              className="text-xs text-slate-600 hover:text-slate-400 transition-colors"
            >
              Limpar
            </button>
          </div>
          {receitas.map((receita, i) => (
            <ReceitaCard
              key={i}
              receita={receita}
              onAdicionarFaltantes={adicionarFaltantesNaLista}
            />
          ))}
        </div>
      ) : !gerando && despensa.length > 0 ? (
        <EmptyState
          icon={ChefHat}
          title="Nenhuma receita gerada"
          description="Clique em 'Gerar Receitas' para receber sugestões personalizadas com base na sua despensa."
        />
      ) : null}
    </div>
  );
}