import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  Wallet, TrendingUp, AlertTriangle, Target, Loader2, Pencil, Check, X,
  ChevronRight, BarChart3, Info
} from "lucide-react";
import { parseISO, format, startOfMonth, differenceInDays, addDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import PageHeader from "../components/common/PageHeader";
import EmptyState from "../components/common/EmptyState";

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function calcularGastosMensais(notas) {
  const mapa = {};
  notas.forEach((n) => {
    if (!n.data_compra || !n.valor_total) return;
    const d = parseISO(n.data_compra);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    mapa[key] = (mapa[key] || 0) + n.valor_total;
  });
  return mapa;
}

function projetarGastos(historicoMeses, ciclosProdutos) {
  const valores = Object.values(historicoMeses);
  if (valores.length === 0) return null;
  const media = valores.reduce((a, b) => a + b, 0) / valores.length;
  const ultimos3 = valores.slice(-3);
  const tendencia = ultimos3.length >= 2
    ? (ultimos3[ultimos3.length - 1] - ultimos3[0]) / ultimos3.length
    : 0;
  const projecao = media + tendencia;
  const confianca = Math.min(valores.length * 15, 90);
  return { media, projecao, tendencia, confianca };
}

function CustomTooltip({ active, payload, label, orcamento }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#1C2235] border border-[#2E3650] rounded-xl p-3 text-xs shadow-xl">
      <p className="text-slate-400 mb-1.5">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-400">{p.name}:</span>
          <span className="text-white font-semibold">R$ {Number(p.value).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
        </div>
      ))}
      {orcamento > 0 && (
        <p className={`mt-1.5 font-semibold ${payload[0]?.value > orcamento ? "text-red-400" : "text-emerald-400"}`}>
          {payload[0]?.value > orcamento ? `⚠ +R$ ${(payload[0].value - orcamento).toFixed(2)} acima` : `✓ R$ ${(orcamento - payload[0].value).toFixed(2)} de sobra`}
        </p>
      )}
    </div>
  );
}

export default function PrevisaoOrcamentaria() {
  const [editandoOrcamento, setEditandoOrcamento] = useState(false);
  const [orcamentoInput, setOrcamentoInput] = useState("");
  const [orcamentoMensal, setOrcamentoMensal] = useState(() => parseFloat(localStorage.getItem("eita_orcamento_mensal") || "0"));
  const [gerandoIA, setGerandoIA] = useState(false);
  const [analiseIA, setAnaliseIA] = useState(null);

  const { data: notas = [], isLoading } = useQuery({
    queryKey: ["notas"],
    queryFn: () => base44.entities.NotaFiscal.list("-data_compra"),
  });

  const { data: produtos = [] } = useQuery({
    queryKey: ["produtos"],
    queryFn: () => base44.entities.Produto.list("-data_compra"),
  });

  const gastosMensais = useMemo(() => calcularGastosMensais(notas), [notas]);

  const { projecao, chartData, gastoMesAtual, diasRestantes, projecaoFimMes } = useMemo(() => {
    const now = new Date();
    const inicioMes = startOfMonth(now);
    const diasNoMes = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const diasPassados = differenceInDays(now, inicioMes) + 1;
    const diasRestantes = diasNoMes - diasPassados;

    const chaveAtual = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const gastoMesAtual = gastosMensais[chaveAtual] || 0;
    const taxaDiaria = diasPassados > 0 ? gastoMesAtual / diasPassados : 0;
    const projecaoFimMes = gastoMesAtual + taxaDiaria * diasRestantes;

    const proj = projetarGastos(gastosMensais, []);

    // Montar dados do gráfico (últimos 6 meses + próximos 3 projetados)
    const chartData = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      chartData.push({
        mes: MESES[d.getMonth()],
        real: Math.round((gastosMensais[key] || 0) * 100) / 100,
        projetado: null,
      });
    }

    if (proj) {
      for (let i = 1; i <= 3; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
        const variacao = (Math.random() - 0.5) * proj.projecao * 0.12;
        chartData.push({
          mes: `${MESES[d.getMonth()]} (est.)`,
          real: null,
          projetado: Math.round((proj.projecao + variacao) * 100) / 100,
        });
      }
    }

    return { projecao: proj, chartData, gastoMesAtual, diasRestantes, projecaoFimMes };
  }, [gastosMensais, notas]);

  const statusOrcamento = useMemo(() => {
    if (!orcamentoMensal) return null;
    const percentual = (projecaoFimMes / orcamentoMensal) * 100;
    if (percentual >= 100) return { label: "Orçamento excedido!", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20", pct: percentual };
    if (percentual >= 85) return { label: "Atenção: perto do limite", color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/20", pct: percentual };
    if (percentual >= 60) return { label: "No caminho certo", color: "text-yellow-400", bg: "bg-yellow-500/10", border: "border-yellow-500/20", pct: percentual };
    return { label: "Ótimo controle!", color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20", pct: percentual };
  }, [projecaoFimMes, orcamentoMensal]);

  const salvarOrcamento = () => {
    const v = parseFloat(orcamentoInput);
    if (!isNaN(v) && v >= 0) {
      setOrcamentoMensal(v);
      localStorage.setItem("eita_orcamento_mensal", v.toString());
    }
    setEditandoOrcamento(false);
    setOrcamentoInput("");
  };

  const gerarAnaliseIA = async () => {
    setGerandoIA(true);
    const historicoStr = Object.entries(gastosMensais)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([k, v]) => `${k}: R$ ${v.toFixed(2)}`)
      .join("\n");

    const topProdutos = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key) return;
      if (!topProdutos[key]) topProdutos[key] = { nome: p.nome_produto, total: 0, count: 0 };
      topProdutos[key].total += (p.valor_total || 0);
      topProdutos[key].count++;
    });
    const ranking = Object.values(topProdutos).sort((a, b) => b.total - a.total).slice(0, 10);

    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Você é um consultor financeiro especialista em orçamento doméstico brasileiro.

HISTÓRICO DE GASTOS MENSAIS:
${historicoStr}

TOP PRODUTOS MAIS GASTOS:
${ranking.map((p) => `- ${p.nome}: R$ ${p.total.toFixed(2)} (${p.count}x comprado)`).join("\n")}

ORÇAMENTO DEFINIDO: ${orcamentoMensal > 0 ? `R$ ${orcamentoMensal.toFixed(2)}/mês` : "Não definido"}
PROJEÇÃO PARA ESTE MÊS: R$ ${projecaoFimMes.toFixed(2)}

Analise o padrão de gastos e forneça:
1. Uma projeção fundamentada para o próximo mês com justificativa
2. Os 3 principais riscos de estouro de orçamento
3. 3 recomendações práticas de economia com valores estimados de economia
4. Uma avaliação geral do controle financeiro (nota de 0 a 10 e justificativa curta)`,
      response_json_schema: {
        type: "object",
        properties: {
          projecao_proximos_mes: { type: "number" },
          justificativa_projecao: { type: "string" },
          riscos: { type: "array", items: { type: "string" } },
          recomendacoes: {
            type: "array",
            items: {
              type: "object",
              properties: {
                acao: { type: "string" },
                economia_estimada: { type: "number" },
              },
            },
          },
          nota_controle: { type: "number" },
          avaliacao_geral: { type: "string" },
        },
      },
    });

    setAnaliseIA(res);
    setGerandoIA(false);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Previsão Orçamentária" />
        {[...Array(3)].map((_, i) => <div key={i} className="h-32 rounded-2xl bg-[#161B28] animate-pulse" />)}
      </div>
    );
  }

  if (notas.length < 2) {
    return (
      <div>
        <PageHeader title="Previsão Orçamentária" />
        <EmptyState
          icon={Wallet}
          title="Dados insuficientes"
          description="Importe pelo menos 2 notas fiscais para ativar a previsão orçamentária por IA."
          actionLabel="Importar Nota"
          actionPage="ImportarNota"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Previsão Orçamentária" description="Projeção de gastos por IA com alertas de orçamento" />

      {/* Alerta de orçamento */}
      {statusOrcamento && (
        <div className={`flex items-center gap-3 p-4 rounded-2xl border ${statusOrcamento.bg} ${statusOrcamento.border}`}>
          <AlertTriangle className={`w-5 h-5 shrink-0 ${statusOrcamento.color}`} />
          <div className="flex-1">
            <p className={`text-sm font-semibold ${statusOrcamento.color}`}>{statusOrcamento.label}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Projeção para fim do mês: <strong className="text-slate-300">R$ {projecaoFimMes.toFixed(2)}</strong>
              {" "}({statusOrcamento.pct.toFixed(0)}% do orçamento de R$ {orcamentoMensal.toFixed(2)})
            </p>
          </div>
          <div className="w-20 h-1.5 bg-[#1E2538] rounded-full overflow-hidden shrink-0">
            <div
              className={`h-full rounded-full ${statusOrcamento.pct >= 100 ? "bg-red-500" : statusOrcamento.pct >= 85 ? "bg-orange-500" : "bg-emerald-500"}`}
              style={{ width: `${Math.min(statusOrcamento.pct, 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Cards principais */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Gasto este mês", value: `R$ ${gastoMesAtual.toFixed(2)}`, color: "text-white" },
          { label: "Projeção fim do mês", value: `R$ ${projecaoFimMes.toFixed(2)}`, color: projecaoFimMes > orcamentoMensal && orcamentoMensal > 0 ? "text-red-400" : "text-orange-400" },
          { label: "Média histórica", value: projecao ? `R$ ${projecao.media.toFixed(2)}` : "—", color: "text-blue-400" },
          {
            label: "Orçamento mensal",
            value: orcamentoMensal > 0 ? `R$ ${orcamentoMensal.toFixed(2)}` : "Não definido",
            color: "text-emerald-400",
            action: true,
          },
        ].map((s, i) => (
          <div key={i} className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-4">
            <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
            {s.action && (
              <button
                onClick={() => { setEditandoOrcamento(true); setOrcamentoInput(orcamentoMensal > 0 ? orcamentoMensal.toString() : ""); }}
                className="text-[10px] text-emerald-400/60 hover:text-emerald-400 mt-1 flex items-center gap-1"
              >
                <Pencil className="w-2.5 h-2.5" />
                {orcamentoMensal > 0 ? "Editar" : "Definir"}
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Editar orçamento */}
      {editandoOrcamento && (
        <div className="flex items-center gap-3 bg-[#161B28] border border-emerald-500/30 rounded-2xl p-4">
          <Target className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-sm text-slate-300">Orçamento mensal:</span>
          <span className="text-slate-500 text-sm">R$</span>
          <Input
            autoFocus
            type="number"
            value={orcamentoInput}
            onChange={(e) => setOrcamentoInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && salvarOrcamento()}
            className="w-32 h-8 bg-[#0A0D14] border-[#1E2538] text-white text-sm rounded-xl"
            placeholder="0,00"
          />
          <button onClick={salvarOrcamento} className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30">
            <Check className="w-4 h-4" />
          </button>
          <button onClick={() => setEditandoOrcamento(false)} className="p-1.5 rounded-lg hover:bg-slate-500/20 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Gráfico */}
      <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-5">
          <BarChart3 className="w-4 h-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-white">Histórico + Projeção de Gastos</h3>
          <div className="ml-auto flex items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-blue-400 inline-block rounded" /> Real</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-violet-400 inline-block rounded border-dashed" /> Projetado</span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradReal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradProj" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E2538" />
            <XAxis dataKey="mes" tick={{ fill: "#64748B", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#64748B", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${v}`} width={55} />
            <Tooltip content={<CustomTooltip orcamento={orcamentoMensal} />} />
            {orcamentoMensal > 0 && (
              <ReferenceLine y={orcamentoMensal} stroke="#EF4444" strokeDasharray="5 3" strokeWidth={1.5} label={{ value: "Limite", fill: "#EF4444", fontSize: 9, position: "insideTopRight" }} />
            )}
            <Area type="monotone" dataKey="real" name="Gasto real" stroke="#3B82F6" strokeWidth={2} fill="url(#gradReal)" connectNulls={false} dot={{ fill: "#3B82F6", r: 3 }} activeDot={{ r: 5 }} />
            <Area type="monotone" dataKey="projetado" name="Projetado" stroke="#8B5CF6" strokeWidth={2} strokeDasharray="5 3" fill="url(#gradProj)" connectNulls={false} dot={{ fill: "#8B5CF6", r: 3 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Análise IA */}
      <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-500/10 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-violet-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Análise Completa por IA</h3>
              <p className="text-xs text-slate-500">Riscos, projeção detalhada e recomendações</p>
            </div>
          </div>
          <Button
            onClick={gerarAnaliseIA}
            disabled={gerandoIA}
            size="sm"
            className="bg-violet-600 hover:bg-violet-700 rounded-xl text-xs"
          >
            {gerandoIA ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <ChevronRight className="w-3.5 h-3.5 mr-1" />}
            {gerandoIA ? "Analisando..." : analiseIA ? "Re-analisar" : "Analisar"}
          </Button>
        </div>

        {analiseIA ? (
          <div className="space-y-5">
            {/* Nota e avaliação */}
            <div className="flex items-center gap-4 p-4 rounded-xl bg-[#1C2235]">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-bold shrink-0 ${
                analiseIA.nota_controle >= 8 ? "bg-emerald-500/15 text-emerald-400" :
                analiseIA.nota_controle >= 6 ? "bg-blue-500/15 text-blue-400" :
                analiseIA.nota_controle >= 4 ? "bg-yellow-500/15 text-yellow-400" :
                "bg-red-500/15 text-red-400"
              }`}>
                {analiseIA.nota_controle}
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Nota de controle financeiro</p>
                <p className="text-sm text-slate-200 mt-1">{analiseIA.avaliacao_geral}</p>
              </div>
            </div>

            {/* Projeção */}
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Projeção próximo mês</p>
              <p className="text-xl font-bold text-white">R$ {analiseIA.projecao_proximos_mes?.toFixed(2)}</p>
              <p className="text-xs text-slate-400 mt-1">{analiseIA.justificativa_projecao}</p>
            </div>

            {/* Riscos */}
            {analiseIA.riscos?.length > 0 && (
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Principais riscos identificados</p>
                <div className="space-y-2">
                  {analiseIA.riscos.map((r, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-slate-400 bg-red-500/5 border border-red-500/10 rounded-xl p-3">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                      {r}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recomendações */}
            {analiseIA.recomendacoes?.length > 0 && (
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Recomendações de economia</p>
                <div className="space-y-2">
                  {analiseIA.recomendacoes.map((r, i) => (
                    <div key={i} className="flex items-start justify-between gap-3 bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-3">
                      <p className="text-xs text-slate-300">{r.acao}</p>
                      {r.economia_estimada > 0 && (
                        <span className="text-xs font-semibold text-emerald-400 shrink-0">-R$ {r.economia_estimada.toFixed(2)}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : !gerandoIA ? (
          <div className="flex items-center gap-2 text-xs text-slate-500 bg-[#1C2235] rounded-xl p-4">
            <Info className="w-4 h-4 text-slate-600 shrink-0" />
            Clique em "Analisar" para obter uma análise detalhada de riscos, projeções e recomendações personalizadas para seu perfil de gastos.
          </div>
        ) : (
          <div className="flex items-center justify-center py-8 gap-3">
            <Loader2 className="w-5 h-5 text-violet-400 animate-spin" />
            <p className="text-sm text-slate-400">Analisando seu perfil financeiro...</p>
          </div>
        )}
      </div>
    </div>
  );
}