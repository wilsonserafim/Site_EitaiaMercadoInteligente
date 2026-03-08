import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Loader2,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { format, parseISO, addMonths } from "date-fns";
import { ptBR } from "date-fns/locale";

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    const isPrevisao = payload[0]?.payload?.previsao;
    return (
      <div className="bg-[#1C2235] border border-[#2E3650] rounded-xl px-4 py-3 shadow-xl">
        <p className="text-xs text-slate-400">{label}</p>
        <p className={`text-sm font-bold ${isPrevisao ? "text-violet-400" : "text-emerald-400"}`}>
          R$ {payload[0].value?.toFixed(2)}
          {isPrevisao && " (previsão)"}
        </p>
      </div>
    );
  }
  return null;
};

export default function PrevisaoPrecosCard({ produtosUnicos, produtos }) {
  const [selectedProduto, setSelectedProduto] = useState("");
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState(null);

  const analisarPreco = async () => {
    if (!selectedProduto) return;
    setLoading(true);
    setResultado(null);

    const key = selectedProduto.toLowerCase().trim();
    const historico = produtos
      .filter((p) => p.nome_produto?.toLowerCase().trim() === key)
      .sort((a, b) => new Date(a.data_compra || 0) - new Date(b.data_compra || 0))
      .map((p) => ({
        data: p.data_compra,
        preco: p.valor_unitario || p.valor_total || 0,
        local: p.estabelecimento,
      }));

    if (historico.length < 2) {
      setResultado({
        erro: "Histórico insuficiente. São necessárias ao menos 2 compras para prever tendências.",
      });
      setLoading(false);
      return;
    }

    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Você é um especialista em análise de preços de supermercado brasileiro.

Analise o histórico de preços do produto "${selectedProduto}" abaixo e forneça:
1. Tendência atual (subindo, caindo ou estável)
2. Previsão de preço para os próximos 3 meses (mês a mês)
3. Percentual de variação esperada
4. Alerta se o preço deve subir mais de 5% (boolean)
5. Melhor momento para comprar (início, meio ou fim do mês)
6. Uma análise textual resumida (máx. 2 frases)
7. Confiança da previsão (baixa, media, alta)

Histórico de preços:
${JSON.stringify(historico, null, 2)}

Considere sazonalidade, inflação brasileira e padrões de varejo nacionais.`,
      response_json_schema: {
        type: "object",
        properties: {
          tendencia: { type: "string", enum: ["subindo", "caindo", "estavel"] },
          variacao_percentual: { type: "number" },
          alerta_aumento: { type: "boolean" },
          melhor_momento: { type: "string" },
          analise: { type: "string" },
          confianca: { type: "string", enum: ["baixa", "media", "alta"] },
          previsao_proximos_meses: {
            type: "array",
            items: {
              type: "object",
              properties: {
                mes: { type: "string" },
                preco_estimado: { type: "number" },
              },
            },
          },
        },
      },
    });

    // Build chart data
    const chartHistorico = historico.map((h) => ({
      data: h.data ? format(parseISO(h.data), "dd/MM") : "?",
      preco: h.preco,
      previsao: false,
    }));

    const previsaoMeses = res.previsao_proximos_meses || [];
    const chartPrevisao = previsaoMeses.map((p) => ({
      data: p.mes,
      preco: p.preco_estimado,
      previsao: true,
    }));

    setResultado({ ...res, chartData: [...chartHistorico, ...chartPrevisao] });
    setLoading(false);
  };

  const tendenciaIcon = {
    subindo: <TrendingUp className="w-5 h-5 text-red-400" />,
    caindo: <TrendingDown className="w-5 h-5 text-emerald-400" />,
    estavel: <Minus className="w-5 h-5 text-yellow-400" />,
  };

  const tendenciaColor = {
    subindo: "text-red-400",
    caindo: "text-emerald-400",
    estavel: "text-yellow-400",
  };

  const confiancaColor = {
    baixa: "bg-red-500/10 text-red-400",
    media: "bg-yellow-500/10 text-yellow-400",
    alta: "bg-emerald-500/10 text-emerald-400",
  };

  return (
    <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center">
          <TrendingUp className="w-5 h-5 text-violet-400" />
        </div>
        <div>
          <h3 className="text-base font-bold text-white">Previsor de Preços</h3>
          <p className="text-xs text-slate-500">Estimativa de variação futura com base no histórico</p>
        </div>
      </div>

      {/* Selector */}
      <div className="flex gap-3 mb-6">
        <Select value={selectedProduto} onValueChange={setSelectedProduto}>
          <SelectTrigger className="flex-1 bg-[#0A0D14] border-[#1E2538] text-white rounded-xl">
            <SelectValue placeholder="Selecione um produto..." />
          </SelectTrigger>
          <SelectContent className="bg-[#1C2235] border-[#2E3650]">
            {produtosUnicos.map((p) => (
              <SelectItem key={p.nome} value={p.nome} className="text-white">
                {p.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          onClick={analisarPreco}
          disabled={!selectedProduto || loading}
          className="bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 rounded-xl px-5 shrink-0"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
        </Button>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-2 border-violet-500/20 border-t-violet-500 animate-spin" />
            <Sparkles className="w-5 h-5 text-violet-400 absolute inset-0 m-auto" />
          </div>
          <p className="text-sm text-slate-400">Analisando histórico de preços com IA...</p>
        </div>
      )}

      {/* Error */}
      {resultado?.erro && (
        <div className="p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-yellow-400 shrink-0" />
          <p className="text-sm text-yellow-300">{resultado.erro}</p>
        </div>
      )}

      {/* Result */}
      {resultado && !resultado.erro && (
        <div className="space-y-5">
          {/* Alert Banner */}
          {resultado.alerta_aumento && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
              <p className="text-sm text-red-300 font-medium">
                Alerta: alta de preço prevista! Considere comprar em breve.
              </p>
            </div>
          )}

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-[#1C2235] text-center">
              <div className="flex justify-center mb-1">
                {tendenciaIcon[resultado.tendencia] || <Minus className="w-5 h-5 text-slate-400" />}
              </div>
              <p className="text-xs text-slate-500">Tendência</p>
              <p className={`text-sm font-bold capitalize ${tendenciaColor[resultado.tendencia] || "text-white"}`}>
                {resultado.tendencia}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#1C2235] text-center">
              <p className={`text-lg font-bold ${resultado.variacao_percentual > 0 ? "text-red-400" : "text-emerald-400"}`}>
                {resultado.variacao_percentual > 0 ? "+" : ""}{resultado.variacao_percentual?.toFixed(1)}%
              </p>
              <p className="text-xs text-slate-500">Variação esperada</p>
            </div>
            <div className="p-3 rounded-xl bg-[#1C2235] text-center">
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${confiancaColor[resultado.confianca] || ""}`}>
                {resultado.confianca}
              </span>
              <p className="text-xs text-slate-500 mt-1">Confiança</p>
            </div>
          </div>

          {/* Chart */}
          {resultado.chartData?.length > 0 && (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={resultado.chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2538" vertical={false} />
                  <XAxis dataKey="data" tick={{ fill: "#64748B", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#64748B", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${v}`} />
                  <Tooltip content={<CustomTooltip />} />
                  <ReferenceLine
                    x={resultado.chartData.find((d) => d.previsao)?.data}
                    stroke="#4B5563"
                    strokeDasharray="4 4"
                    label={{ value: "hoje", fill: "#64748B", fontSize: 10 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="preco"
                    stroke="#10B981"
                    strokeWidth={2}
                    dot={(props) => {
                      if (props.payload?.previsao) {
                        return <circle key={props.key} cx={props.cx} cy={props.cy} r={4} fill="#8B5CF6" stroke="#8B5CF6" />;
                      }
                      return <circle key={props.key} cx={props.cx} cy={props.cy} r={3} fill="#10B981" stroke="#10B981" />;
                    }}
                    strokeDasharray={(d) => d?.previsao ? "5 3" : "0"}
                  />
                </LineChart>
              </ResponsiveContainer>
              <p className="text-xs text-slate-500 text-center mt-1">
                <span className="inline-flex items-center gap-1 mr-3"><span className="w-3 h-0.5 bg-emerald-500 inline-block" /> Histórico</span>
                <span className="inline-flex items-center gap-1"><span className="w-3 h-0.5 bg-violet-500 inline-block" /> Previsão</span>
              </p>
            </div>
          )}

          {/* Analysis */}
          <div className="p-4 rounded-xl bg-violet-500/5 border border-violet-500/20">
            <p className="text-xs text-violet-400 font-semibold mb-1 uppercase tracking-wider">Análise da IA</p>
            <p className="text-sm text-slate-300 leading-relaxed">{resultado.analise}</p>
          </div>

          {/* Best time */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Melhor momento para comprar</p>
              <p className="text-sm font-semibold text-emerald-400">{resultado.melhor_momento}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}