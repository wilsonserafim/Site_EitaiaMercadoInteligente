import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays, Sparkles, Loader2, Download, ShoppingCart, ChefHat,
  Sun, Sunset, Moon, Coffee, AlertTriangle, Check, RefreshCw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import PageHeader from "../components/common/PageHeader";
import EmptyState from "../components/common/EmptyState";
import { toast } from "sonner";

const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const REFEICOES = [
  { key: "cafe", label: "Café", icon: Coffee },
  { key: "almoco", label: "Almoço", icon: Sun },
  { key: "lanche", label: "Lanche", icon: Sunset },
  { key: "jantar", label: "Jantar", icon: Moon },
];

const PREFERENCIAS = [
  "Sem restrições", "Vegetariano", "Vegano", "Sem glúten", "Sem lactose",
  "Low carb", "Econômico", "Rápido (< 30 min)",
];

function exportarCSV(cardapio, faltantes) {
  const linhas = ["Cardápio Semanal — Eita Mercado Inteligente\n"];
  linhas.push("DIA,REFEIÇÃO,PRATO\n");
  DIAS.forEach((dia) => {
    REFEICOES.forEach((ref) => {
      const prato = cardapio?.[dia]?.[ref.key] || "";
      if (prato) linhas.push(`${dia},${ref.label},"${prato}"\n`);
    });
  });
  linhas.push("\nLISTA DE COMPRAS CONSOLIDADA\n");
  linhas.push("PRODUTO,QUANTIDADE,UNIDADE,PREÇO ESTIMADO\n");
  faltantes.forEach((f) => {
    linhas.push(`"${f.nome}",${f.quantidade || 1},"${f.unidade || "UN"}","R$ ${(f.preco || 0).toFixed(2)}"\n`);
  });
  const blob = new Blob([linhas.join("")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "cardapio-semanal-eita.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function CardapioSemanal() {
  const [preferencia, setPreferencia] = useState("Sem restrições");
  const [gerando, setGerando] = useState(false);
  const [cardapio, setCardapio] = useState(null);
  const [faltantes, setFaltantes] = useState([]);
  const [diaAtivo, setDiaAtivo] = useState("Segunda");
  const queryClient = useQueryClient();

  const { data: despensa = [], isLoading } = useQuery({
    queryKey: ["despensa"],
    queryFn: () => base44.entities.Despensa.list("nome_produto"),
  });

  const { data: listas = [] } = useQuery({
    queryKey: ["listas"],
    queryFn: () => base44.entities.ListaCompras.list("-created_date"),
  });

  const produtosDisponiveis = useMemo(
    () => despensa.filter((d) => (d.quantidade_atual ?? 0) > 0),
    [despensa]
  );

  const gerarCardapio = async () => {
    if (produtosDisponiveis.length < 3) {
      toast.error("Adicione pelo menos 3 produtos à despensa para gerar o cardápio.");
      return;
    }
    setGerando(true);

    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Você é um nutricionista e chef brasileiro. Crie um cardápio semanal completo (7 dias, 4 refeições por dia) baseado nos produtos disponíveis na despensa.

PRODUTOS NA DESPENSA:
${produtosDisponiveis.map((d) => `- ${d.nome_produto} (${d.quantidade_atual} ${d.unidade || "UN"})`).join("\n")}

PREFERÊNCIA ALIMENTAR: ${preferencia}

REGRAS:
- Priorize ao máximo os ingredientes da despensa
- Varie os pratos durante a semana
- Pratos práticos e realistas para o Brasil
- Para ingredientes faltantes, estime preço de mercado brasileiro

Retorne o cardápio completo e a lista consolidada de todos os ingredientes faltantes (sem duplicatas, somando quantidades).`,
      response_json_schema: {
        type: "object",
        properties: {
          cardapio: {
            type: "object",
            description: "Objeto com dias da semana como chaves",
            additionalProperties: {
              type: "object",
              properties: {
                cafe: { type: "string" },
                almoco: { type: "string" },
                lanche: { type: "string" },
                jantar: { type: "string" },
              },
            },
          },
          ingredientes_faltantes: {
            type: "array",
            items: {
              type: "object",
              properties: {
                nome: { type: "string" },
                quantidade: { type: "number" },
                unidade: { type: "string" },
                preco: { type: "number" },
              },
            },
          },
          total_estimado_compras: { type: "number" },
          observacoes: { type: "string" },
        },
      },
    });

    // Normaliza o cardápio para os dias em português
    const cardapioNorm = {};
    const chavesRetornadas = Object.keys(res.cardapio || {});
    DIAS.forEach((dia, idx) => {
      const chave = chavesRetornadas[idx] || dia;
      cardapioNorm[dia] = res.cardapio?.[chave] || res.cardapio?.[dia] || {};
    });

    setCardapio(cardapioNorm);
    setFaltantes(res.ingredientes_faltantes || []);
    setGerando(false);
  };

  const adicionarFaltantesNaLista = async () => {
    if (faltantes.length === 0) return;
    let lista = listas.find((l) => l.status === "ativa");
    if (!lista) {
      lista = await base44.entities.ListaCompras.create({
        nome: `Compras da Semana — Cardápio`,
        itens: [],
        total_estimado: 0,
        status: "ativa",
      });
    }
    const existentes = new Set((lista.itens || []).map((i) => i.nome_produto?.toLowerCase().trim()));
    const novos = faltantes
      .filter((f) => !existentes.has(f.nome?.toLowerCase().trim()))
      .map((f) => ({
        nome_produto: f.nome,
        quantidade_sugerida: f.quantidade || 1,
        unidade: f.unidade || "UN",
        ultimo_preco: f.preco || 0,
        menor_preco: f.preco || 0,
        melhor_local: "",
        marcado: false,
      }));

    if (novos.length === 0) {
      toast.info("Todos os itens já estão na lista de compras.");
      return;
    }
    const itensAtualizados = [...(lista.itens || []), ...novos];
    const total = itensAtualizados.reduce((s, i) => s + (i.ultimo_preco || 0) * (i.quantidade_sugerida || 1), 0);
    await base44.entities.ListaCompras.update(lista.id, { itens: itensAtualizados, total_estimado: Math.round(total * 100) / 100 });
    queryClient.invalidateQueries({ queryKey: ["listas"] });
    toast.success(`${novos.length} ingrediente(s) adicionado(s) à lista de compras!`);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Cardápio Semanal" />
        {[...Array(3)].map((_, i) => <div key={i} className="h-24 rounded-2xl bg-[#161B28] animate-pulse" />)}
      </div>
    );
  }

  if (despensa.length === 0) {
    return (
      <div>
        <PageHeader title="Cardápio Semanal" />
        <EmptyState
          icon={CalendarDays}
          title="Despensa vazia"
          description="Adicione produtos à Despensa Virtual para gerar um cardápio personalizado."
          actionLabel="Ir para Despensa"
          actionPage="Despensa"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Cardápio Semanal IA" description="Planejamento baseado na sua despensa com lista consolidada">
        {cardapio && (
          <Button
            onClick={() => exportarCSV(cardapio, faltantes)}
            variant="outline"
            className="border-[#1E2538] text-slate-300 rounded-xl gap-2"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </Button>
        )}
      </PageHeader>

      {/* Config */}
      <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-orange-500/10 flex items-center justify-center">
            <ChefHat className="w-4 h-4 text-orange-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Configurar Cardápio</p>
            <p className="text-xs text-slate-500">{produtosDisponiveis.length} produtos disponíveis na despensa</p>
          </div>
        </div>

        <p className="text-xs text-slate-500 mb-2">Preferência alimentar:</p>
        <div className="flex flex-wrap gap-2 mb-4">
          {PREFERENCIAS.map((p) => (
            <button
              key={p}
              onClick={() => setPreferencia(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                preferencia === p
                  ? "bg-orange-500/15 border-orange-500/30 text-orange-400"
                  : "bg-[#1C2235] border-[#1E2538] text-slate-400 hover:text-white"
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <Button
          onClick={gerarCardapio}
          disabled={gerando}
          className="w-full bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 rounded-xl"
        >
          {gerando
            ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Gerando cardápio...</>
            : <><Sparkles className="w-4 h-4 mr-2" />{cardapio ? "Regenerar Cardápio" : "Gerar Cardápio Semanal"}</>
          }
        </Button>
      </div>

      {/* Cardápio */}
      {cardapio && (
        <>
          {/* Navegador de dias */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {DIAS.map((dia) => {
              const temDados = cardapio[dia] && Object.values(cardapio[dia]).some(Boolean);
              return (
                <button
                  key={dia}
                  onClick={() => setDiaAtivo(dia)}
                  className={`flex-shrink-0 px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    diaAtivo === dia
                      ? "bg-orange-500/15 border-orange-500/30 text-orange-400"
                      : "bg-[#161B28] border-[#1E2538] text-slate-400 hover:text-white"
                  }`}
                >
                  {dia.slice(0, 3)}
                  {!temDados && <span className="ml-1 text-slate-600">·</span>}
                </button>
              );
            })}
          </div>

          {/* Refeições do dia ativo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {REFEICOES.map(({ key, label, icon: Icon }) => {
              const prato = cardapio?.[diaAtivo]?.[key];
              return (
                <div key={key} className={`p-4 rounded-2xl border ${prato ? "bg-[#161B28] border-[#1E2538]" : "bg-[#111520] border-[#1E2538]/50 opacity-60"}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className="w-4 h-4 text-orange-400/70" />
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</p>
                  </div>
                  <p className="text-sm text-white font-medium">{prato || "—"}</p>
                </div>
              );
            })}
          </div>

          {/* Lista de faltantes */}
          <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <ShoppingCart className="w-4 h-4 text-emerald-400" />
                <div>
                  <p className="text-sm font-semibold text-white">Lista de Compras Consolidada</p>
                  <p className="text-xs text-slate-500">{faltantes.length} ingrediente(s) para a semana toda</p>
                </div>
              </div>
              {faltantes.length > 0 && (
                <Button
                  onClick={adicionarFaltantesNaLista}
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 rounded-xl text-xs"
                >
                  <ShoppingCart className="w-3.5 h-3.5 mr-1.5" />
                  Adicionar à Lista
                </Button>
              )}
            </div>

            {faltantes.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-emerald-400 bg-emerald-500/5 border border-emerald-500/15 rounded-xl p-3">
                <Check className="w-4 h-4 shrink-0" />
                Sua despensa tem tudo que você precisa para a semana!
              </div>
            ) : (
              <div className="space-y-2">
                {faltantes.map((f, i) => (
                  <div key={i} className="flex items-center justify-between text-sm py-2 border-b border-[#1E2538] last:border-0">
                    <span className="text-slate-300">{f.nome}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500">{f.quantidade} {f.unidade || "UN"}</span>
                      {f.preco > 0 && <span className="text-xs font-medium text-emerald-400">R$ {f.preco.toFixed(2)}</span>}
                    </div>
                  </div>
                ))}
                <div className="flex justify-between pt-2">
                  <span className="text-xs text-slate-500">Total estimado</span>
                  <span className="text-sm font-bold text-white">
                    R$ {faltantes.reduce((s, f) => s + (f.preco || 0) * (f.quantidade || 1), 0).toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}