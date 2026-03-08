import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  Heart, Sparkles, Loader2, Search, Apple, TrendingUp, TrendingDown,
  Minus, Info, AlertTriangle, CheckCircle2, Flame
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import PageHeader from "../components/common/PageHeader";
import EmptyState from "../components/common/EmptyState";
import { toast } from "sonner";

const NUTRIENTES_CORES = {
  calorias: "text-orange-400",
  proteinas: "text-blue-400",
  carboidratos: "text-yellow-400",
  gorduras: "text-red-400",
  fibras: "text-emerald-400",
  sodio: "text-violet-400",
};

function NutrienteBar({ label, valor, unidade, max, cor }) {
  const pct = max > 0 ? Math.min((valor / max) * 100, 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-slate-400">{label}</span>
        <span className={`text-xs font-semibold ${cor}`}>{valor?.toFixed(1)} {unidade}</span>
      </div>
      <div className="h-1.5 bg-[#1E2538] rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${
          pct > 80 ? "bg-red-500" : pct > 60 ? "bg-yellow-500" : "bg-emerald-500"
        }`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function AnaliseNutricional() {
  const [modo, setModo] = useState("despensa"); // "despensa" | "busca" | "receita"
  const [busca, setBusca] = useState("");
  const [textoReceita, setTextoReceita] = useState("");
  const [analisando, setAnalisando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [substituicoes, setSubstituicoes] = useState([]);
  const [produtoSelecionado, setProdutoSelecionado] = useState(null);

  const { data: despensa = [], isLoading } = useQuery({
    queryKey: ["despensa"],
    queryFn: () => base44.entities.Despensa.list("nome_produto"),
  });

  const { data: produtos = [] } = useQuery({
    queryKey: ["produtos"],
    queryFn: () => base44.entities.Produto.list("-data_compra"),
  });

  const produtosDisponiveis = useMemo(
    () => despensa.filter((d) => (d.quantidade_atual ?? 0) > 0),
    [despensa]
  );

  // Top produtos por gasto para análise rápida
  const topGastos = useMemo(() => {
    const mapa = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key) return;
      if (!mapa[key]) mapa[key] = { nome: p.nome_produto, total: 0 };
      mapa[key].total += p.valor_total || 0;
    });
    return Object.values(mapa).sort((a, b) => b.total - a.total).slice(0, 8);
  }, [produtos]);

  const despensaFiltrada = useMemo(() => {
    if (!busca) return produtosDisponiveis.slice(0, 20);
    return produtosDisponiveis.filter((d) =>
      d.nome_produto?.toLowerCase().includes(busca.toLowerCase())
    ).slice(0, 20);
  }, [produtosDisponiveis, busca]);

  const analisarProduto = async (nome, contexto = "") => {
    setAnalisando(true);
    setResultado(null);
    setSubstituicoes([]);

    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Você é um nutricionista especialista. Analise o valor nutricional do seguinte produto/alimento brasileiro:

PRODUTO/ALIMENTO: ${nome}
${contexto ? `CONTEXTO ADICIONAL: ${contexto}` : ""}

DESPENSA DISPONÍVEL (para sugestões de substituição):
${produtosDisponiveis.slice(0, 20).map((d) => `- ${d.nome_produto}`).join("\n")}

Forneça:
1. Análise nutricional detalhada (por 100g ou porção padrão)
2. Classificação de saudabilidade (1-10)
3. Pontos positivos e negativos
4. Até 3 substituições mais saudáveis usando os produtos da despensa quando possível
5. Dica prática de consumo`,
      response_json_schema: {
        type: "object",
        properties: {
          nome_produto: { type: "string" },
          porcao: { type: "string" },
          calorias: { type: "number" },
          proteinas: { type: "number" },
          carboidratos: { type: "number" },
          gorduras: { type: "number" },
          gorduras_saturadas: { type: "number" },
          fibras: { type: "number" },
          sodio: { type: "number" },
          acucares: { type: "number" },
          nota_saudabilidade: { type: "number" },
          classificacao: { type: "string", enum: ["Excelente", "Bom", "Moderado", "Evitar"] },
          pontos_positivos: { type: "array", items: { type: "string" } },
          pontos_negativos: { type: "array", items: { type: "string" } },
          dica: { type: "string" },
          substituicoes: {
            type: "array",
            items: {
              type: "object",
              properties: {
                nome: { type: "string" },
                motivo: { type: "string" },
                disponivel_despensa: { type: "boolean" },
                ganho_nutricional: { type: "string" },
              },
            },
          },
        },
      },
    });

    setResultado(res);
    setSubstituicoes(res.substituicoes || []);
    setAnalisando(false);
  };

  const analisarReceita = async () => {
    if (!textoReceita.trim()) {
      toast.error("Descreva a receita para analisar.");
      return;
    }
    await analisarProduto(textoReceita, "É uma receita completa. Calcule o nutricional da receita inteira e por porção.");
  };

  const classColors = {
    Excelente: { bg: "bg-emerald-500/10", text: "text-emerald-400", border: "border-emerald-500/20" },
    Bom: { bg: "bg-blue-500/10", text: "text-blue-400", border: "border-blue-500/20" },
    Moderado: { bg: "bg-yellow-500/10", text: "text-yellow-400", border: "border-yellow-500/20" },
    Evitar: { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/20" },
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Análise Nutricional" />
        {[...Array(3)].map((_, i) => <div key={i} className="h-24 rounded-2xl bg-[#161B28] animate-pulse" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Análise Nutricional" description="Nutrição dos produtos da sua despensa e receitas com IA" />

      {/* Modos */}
      <div className="flex gap-2 bg-[#111520] p-1 rounded-xl border border-[#1E2538]">
        {[
          { id: "despensa", label: "🥦 Da Despensa" },
          { id: "busca", label: "🔍 Buscar Produto" },
          { id: "receita", label: "🍽️ Analisar Receita" },
        ].map((m) => (
          <button
            key={m.id}
            onClick={() => { setModo(m.id); setResultado(null); }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${
              modo === m.id ? "bg-emerald-500/15 text-emerald-400" : "text-slate-500 hover:text-slate-300"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Modo despensa */}
      {modo === "despensa" && (
        <>
          {despensa.length === 0 ? (
            <EmptyState
              icon={Apple}
              title="Despensa vazia"
              description="Adicione produtos à despensa para analisar seu perfil nutricional."
              actionLabel="Ir para Despensa"
              actionPage="Despensa"
            />
          ) : (
            <div>
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <Input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar na despensa..."
                  className="bg-[#161B28] border-[#1E2538] text-white pl-10 rounded-xl h-9 placeholder:text-slate-600"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {despensaFiltrada.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => { setProdutoSelecionado(item.nome_produto); analisarProduto(item.nome_produto); }}
                    className={`p-3 rounded-xl border text-left transition-all hover:border-emerald-500/30 hover:bg-emerald-500/5 ${
                      produtoSelecionado === item.nome_produto ? "border-emerald-500/40 bg-emerald-500/10" : "bg-[#161B28] border-[#1E2538]"
                    }`}
                  >
                    <p className="text-xs font-medium text-white leading-tight truncate">{item.nome_produto}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">{item.quantidade_atual} {item.unidade || "UN"}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Modo busca */}
      {modo === "busca" && (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && busca.trim() && analisarProduto(busca)}
              placeholder="Digite o nome do alimento (ex: arroz branco, frango, banana...)"
              className="bg-[#161B28] border-[#1E2538] text-white pl-10 rounded-xl placeholder:text-slate-600"
            />
          </div>
          <Button
            onClick={() => busca.trim() && analisarProduto(busca)}
            disabled={analisando || !busca.trim()}
            className="bg-emerald-600 hover:bg-emerald-700 rounded-xl shrink-0"
          >
            {analisando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          </Button>
        </div>
      )}

      {/* Modo receita */}
      {modo === "receita" && (
        <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
          <p className="text-sm text-slate-300 mb-3">Descreva a receita (ingredientes e quantidades):</p>
          <textarea
            value={textoReceita}
            onChange={(e) => setTextoReceita(e.target.value)}
            placeholder="Ex: Arroz branco 2 xícaras, feijão preto 1 xícara, frango grelhado 200g, azeite 1 colher..."
            className="w-full h-28 bg-[#0A0D14] border border-[#1E2538] text-white text-sm rounded-xl p-3 resize-none placeholder:text-slate-600 focus:outline-none focus:border-emerald-500/40"
          />
          <Button
            onClick={analisarReceita}
            disabled={analisando || !textoReceita.trim()}
            className="w-full mt-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-xl"
          >
            {analisando
              ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Analisando...</>
              : <><Heart className="w-4 h-4 mr-2" />Analisar Nutrição</>
            }
          </Button>
        </div>
      )}

      {/* Loading */}
      {analisando && (
        <div className="flex items-center justify-center py-12 gap-3">
          <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
          <p className="text-sm text-slate-400">Calculando informações nutricionais...</p>
        </div>
      )}

      {/* Resultado */}
      {resultado && !analisando && (
        <div className="space-y-4">
          {/* Header do resultado */}
          <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 className="text-lg font-bold text-white">{resultado.nome_produto}</h3>
                <p className="text-xs text-slate-500 mt-0.5">Por {resultado.porcao || "100g"}</p>
              </div>
              {resultado.classificacao && (
                <div className={`px-3 py-1.5 rounded-xl border text-sm font-bold ${classColors[resultado.classificacao]?.bg} ${classColors[resultado.classificacao]?.text} ${classColors[resultado.classificacao]?.border}`}>
                  {resultado.classificacao}
                  <span className="text-[10px] font-normal ml-1">({resultado.nota_saudabilidade}/10)</span>
                </div>
              )}
            </div>

            {/* Calorias destaque */}
            <div className="flex items-center gap-4 mb-5">
              <div className="text-center p-3 bg-orange-500/10 rounded-xl border border-orange-500/15">
                <Flame className="w-5 h-5 text-orange-400 mx-auto mb-1" />
                <p className="text-2xl font-bold text-orange-400">{resultado.calorias?.toFixed(0)}</p>
                <p className="text-[10px] text-slate-500">kcal</p>
              </div>
              <div className="flex-1 grid grid-cols-2 gap-2">
                {[
                  { label: "Proteínas", valor: resultado.proteinas, cor: "text-blue-400", bg: "bg-blue-500/10", borda: "border-blue-500/15" },
                  { label: "Carboidratos", valor: resultado.carboidratos, cor: "text-yellow-400", bg: "bg-yellow-500/10", borda: "border-yellow-500/15" },
                  { label: "Gorduras", valor: resultado.gorduras, cor: "text-red-400", bg: "bg-red-500/10", borda: "border-red-500/15" },
                  { label: "Fibras", valor: resultado.fibras, cor: "text-emerald-400", bg: "bg-emerald-500/10", borda: "border-emerald-500/15" },
                ].map((n) => (
                  <div key={n.label} className={`p-2 rounded-lg border ${n.bg} ${n.borda} text-center`}>
                    <p className={`text-sm font-bold ${n.cor}`}>{n.valor?.toFixed(1)}g</p>
                    <p className="text-[10px] text-slate-500">{n.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Barras detalhadas */}
            <div className="space-y-2.5">
              <NutrienteBar label="Sódio" valor={resultado.sodio} unidade="mg" max={2300} cor="text-violet-400" />
              <NutrienteBar label="Gorduras saturadas" valor={resultado.gorduras_saturadas} unidade="g" max={20} cor="text-red-400" />
              <NutrienteBar label="Açúcares" valor={resultado.acucares} unidade="g" max={50} cor="text-yellow-400" />
            </div>
          </div>

          {/* Pontos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {resultado.pontos_positivos?.length > 0 && (
              <div className="bg-emerald-500/5 border border-emerald-500/15 rounded-2xl p-4">
                <p className="text-xs text-emerald-400 font-semibold uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Pontos positivos
                </p>
                <ul className="space-y-1.5">
                  {resultado.pontos_positivos.map((p, i) => (
                    <li key={i} className="text-xs text-slate-300 flex items-start gap-1.5">
                      <span className="text-emerald-400 shrink-0 mt-0.5">✓</span>{p}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {resultado.pontos_negativos?.length > 0 && (
              <div className="bg-red-500/5 border border-red-500/15 rounded-2xl p-4">
                <p className="text-xs text-red-400 font-semibold uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Atenção
                </p>
                <ul className="space-y-1.5">
                  {resultado.pontos_negativos.map((p, i) => (
                    <li key={i} className="text-xs text-slate-300 flex items-start gap-1.5">
                      <span className="text-red-400 shrink-0 mt-0.5">!</span>{p}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Dica */}
          {resultado.dica && (
            <div className="flex items-start gap-3 bg-blue-500/5 border border-blue-500/15 rounded-2xl p-4">
              <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300">{resultado.dica}</p>
            </div>
          )}

          {/* Substituições */}
          {substituicoes.length > 0 && (
            <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-3">Substituições mais saudáveis</p>
              <div className="space-y-3">
                {substituicoes.map((s, i) => (
                  <div key={i} className={`p-3 rounded-xl border flex items-start gap-3 ${
                    s.disponivel_despensa ? "bg-emerald-500/5 border-emerald-500/15" : "bg-[#1C2235] border-[#1E2538]"
                  }`}>
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      s.disponivel_despensa ? "bg-emerald-500/20" : "bg-slate-500/20"
                    }`}>
                      <Apple className={`w-3.5 h-3.5 ${s.disponivel_despensa ? "text-emerald-400" : "text-slate-500"}`} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-white">{s.nome}</p>
                        {s.disponivel_despensa && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400">Na despensa</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{s.motivo}</p>
                      {s.ganho_nutricional && (
                        <p className="text-[11px] text-emerald-400 mt-0.5 flex items-center gap-1">
                          <TrendingUp className="w-2.5 h-2.5" />{s.ganho_nutricional}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}