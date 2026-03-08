import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays, Download, AlertTriangle, Clock, CheckCircle2, ExternalLink, Info
} from "lucide-react";
import { format, addDays, differenceInDays, parseISO, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import PageHeader from "../components/common/PageHeader";
import EmptyState from "../components/common/EmptyState";

function calcularCiclos(produtos) {
  const mapa = {};
  produtos.forEach((p) => {
    const key = p.nome_produto?.toLowerCase().trim();
    if (!key || !p.data_compra) return;
    if (!mapa[key]) mapa[key] = { nome: p.nome_produto, datas: [] };
    mapa[key].datas.push(parseISO(p.data_compra));
  });

  const hoje = startOfDay(new Date());
  const resultado = [];

  Object.values(mapa).forEach((item) => {
    const datas = item.datas.sort((a, b) => a - b);
    const ultima = datas[datas.length - 1];
    const diasSemComprar = differenceInDays(hoje, ultima);

    let cicloMedio = 30;
    if (datas.length >= 2) {
      const intervalos = [];
      for (let i = 1; i < datas.length; i++) {
        const diff = differenceInDays(datas[i], datas[i - 1]);
        if (diff > 0 && diff < 365) intervalos.push(diff);
      }
      if (intervalos.length > 0) {
        cicloMedio = Math.round(intervalos.reduce((a, b) => a + b, 0) / intervalos.length);
      }
    }

    if (cicloMedio < 5) return; // ignora itens com ciclo irreal

    const diasParaRecompra = Math.max(cicloMedio - diasSemComprar, 0);
    const dataRecompra = addDays(hoje, diasParaRecompra);
    const urgencia = diasSemComprar / cicloMedio; // >= 1 = urgente

    resultado.push({
      nome: item.nome,
      ultima: ultima,
      cicloMedio,
      diasSemComprar,
      diasParaRecompra,
      dataRecompra,
      urgencia,
    });
  });

  return resultado.sort((a, b) => a.diasParaRecompra - b.diasParaRecompra);
}

function urgenciaLabel(urgencia, diasPara) {
  if (diasPara === 0 || urgencia >= 1) return { label: "Urgente", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20", icon: AlertTriangle };
  if (urgencia >= 0.75) return { label: "Em breve", color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/20", icon: Clock };
  if (urgencia >= 0.5) return { label: "Nos próximos dias", color: "text-yellow-400", bg: "bg-yellow-500/10", border: "border-yellow-500/20", icon: Clock };
  return { label: "OK", color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20", icon: CheckCircle2 };
}

function gerarICS(eventos) {
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Eita Mercado Inteligente//PT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  eventos.forEach((ev) => {
    const dtstart = format(ev.dataRecompra, "yyyyMMdd");
    const uid = `eita-${ev.nome.replace(/\s+/g, "-").toLowerCase()}-${dtstart}@eitamercado`;
    linhas.push(
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTART;VALUE=DATE:${dtstart}`,
      `DTEND;VALUE=DATE:${format(addDays(ev.dataRecompra, 1), "yyyyMMdd")}`,
      `SUMMARY:🛒 Repor: ${ev.nome}`,
      `DESCRIPTION:Ciclo médio: ${ev.cicloMedio} dias. Última compra: ${format(ev.ultima, "dd/MM/yyyy", { locale: ptBR })}. Gerado pelo Eita Mercado Inteligente.`,
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      `DESCRIPTION:Lembrete: repor ${ev.nome} amanhã`,
      "END:VALARM",
      "END:VEVENT"
    );
  });

  linhas.push("END:VCALENDAR");
  return linhas.join("\r\n");
}

export default function CalendarioRecompras() {
  const [filtro, setFiltro] = useState("todos");

  const { data: produtos = [], isLoading } = useQuery({
    queryKey: ["produtos"],
    queryFn: () => base44.entities.Produto.list("-data_compra"),
  });

  const ciclos = useMemo(() => calcularCiclos(produtos), [produtos]);

  const filtrados = useMemo(() => {
    if (filtro === "urgente") return ciclos.filter((c) => c.urgencia >= 0.75);
    if (filtro === "semana") return ciclos.filter((c) => c.diasParaRecompra <= 7);
    if (filtro === "mes") return ciclos.filter((c) => c.diasParaRecompra <= 30);
    return ciclos;
  }, [ciclos, filtro]);

  const urgentes = ciclos.filter((c) => c.urgencia >= 1);
  const emBreve = ciclos.filter((c) => c.urgencia >= 0.75 && c.urgencia < 1);

  const exportarICS = (itens, nome) => {
    const ics = gerarICS(itens);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${nome}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportarGoogleCalendar = (item) => {
    const dataStr = format(item.dataRecompra, "yyyyMMdd");
    const title = encodeURIComponent(`🛒 Repor: ${item.nome}`);
    const details = encodeURIComponent(
      `Ciclo de recompra: ${item.cicloMedio} dias\nÚltima compra: ${format(item.ultima, "dd/MM/yyyy", { locale: ptBR })}\nGerado pelo Eita Mercado Inteligente`
    );
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dataStr}/${format(addDays(item.dataRecompra, 1), "yyyyMMdd")}&details=${details}`;
    window.open(url, "_blank");
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Calendário de Recompras" />
        {[...Array(4)].map((_, i) => <div key={i} className="h-20 rounded-2xl bg-[#161B28] animate-pulse" />)}
      </div>
    );
  }

  if (produtos.length === 0) {
    return (
      <div>
        <PageHeader title="Calendário de Recompras" />
        <EmptyState
          icon={CalendarDays}
          title="Sem histórico de compras"
          description="Importe notas fiscais para calcular os ciclos de recompra automaticamente."
          actionLabel="Importar Nota"
          actionPage="ImportarNota"
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Calendário de Recompras" description="Ciclos calculados por IA com base no seu histórico">
        <Button
          onClick={() => exportarICS(ciclos.filter((c) => c.urgencia >= 0.5), "lembretes-eita-mercado")}
          className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-2"
        >
          <Download className="w-4 h-4" />
          Exportar .ICS
        </Button>
      </PageHeader>

      {/* Aviso exportação */}
      <div className="flex items-start gap-3 bg-blue-500/5 border border-blue-500/15 rounded-2xl p-4 mb-6">
        <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-400">
          Exporte os lembretes como arquivo <strong className="text-slate-300">.ICS</strong> compatível com Google Calendar, Outlook e Apple Calendar.
          Ou clique em <strong className="text-slate-300">Adicionar ao Google</strong> em cada item para enviar diretamente.
        </p>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-red-500/5 border border-red-500/15 rounded-2xl p-4 text-center">
          <p className="text-2xl font-bold text-red-400">{urgentes.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Urgentes</p>
        </div>
        <div className="bg-orange-500/5 border border-orange-500/15 rounded-2xl p-4 text-center">
          <p className="text-2xl font-bold text-orange-400">{emBreve.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Em breve</p>
        </div>
        <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-4 text-center">
          <p className="text-2xl font-bold text-white">{ciclos.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Produtos rastreados</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { id: "todos", label: "Todos" },
          { id: "urgente", label: `🚨 Urgentes (${urgentes.length})` },
          { id: "semana", label: "📅 Esta semana" },
          { id: "mes", label: "🗓️ Este mês" },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
              filtro === f.id
                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                : "bg-[#161B28] border-[#1E2538] text-slate-400 hover:text-white"
            }`}
          >
            {f.label}
          </button>
        ))}
        <button
          onClick={() => exportarICS(filtrados, "lembretes-filtrados")}
          className="ml-auto px-3 py-1.5 rounded-xl text-xs font-medium border border-[#1E2538] bg-[#161B28] text-slate-400 hover:text-white flex items-center gap-1.5 transition-all"
        >
          <Download className="w-3 h-3" />
          Exportar filtro
        </button>
      </div>

      {/* Lista */}
      <div className="space-y-3">
        {filtrados.map((item) => {
          const { label, color, bg, border, icon: Icon } = urgenciaLabel(item.urgencia, item.diasParaRecompra);
          return (
            <div key={item.nome} className={`p-4 rounded-2xl border ${bg} ${border} transition-all`}>
              <div className="flex items-start gap-3">
                <div className={`w-8 h-8 rounded-xl ${bg} flex items-center justify-center shrink-0 mt-0.5`}>
                  <Icon className={`w-4 h-4 ${color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-white truncate">{item.nome}</p>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${bg} ${color} font-medium shrink-0`}>
                      {label}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1">
                    <p className="text-xs text-slate-500">
                      Próxima compra: <span className="text-slate-300 font-medium">
                        {item.diasParaRecompra === 0 ? "Hoje!" : `em ${item.diasParaRecompra}d (${format(item.dataRecompra, "dd/MM", { locale: ptBR })})`}
                      </span>
                    </p>
                    <p className="text-xs text-slate-600">
                      Ciclo: {item.cicloMedio}d • Última: {format(item.ultima, "dd/MM/yy", { locale: ptBR })}
                    </p>
                  </div>
                  {/* Barra de progresso do ciclo */}
                  <div className="w-full h-1 bg-[#1E2538] rounded-full mt-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        item.urgencia >= 1 ? "bg-red-500" :
                        item.urgencia >= 0.75 ? "bg-orange-500" :
                        item.urgencia >= 0.5 ? "bg-yellow-500" : "bg-emerald-500"
                      }`}
                      style={{ width: `${Math.min(item.urgencia * 100, 100)}%` }}
                    />
                  </div>
                </div>
                <button
                  onClick={() => exportarGoogleCalendar(item)}
                  className="shrink-0 flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 px-2.5 py-1.5 rounded-lg transition-all"
                  title="Adicionar ao Google Calendar"
                >
                  <ExternalLink className="w-3 h-3" />
                  Google
                </button>
              </div>
            </div>
          );
        })}

        {filtrados.length === 0 && (
          <div className="text-center py-10">
            <p className="text-slate-500 text-sm">Nenhum item encontrado com os filtros aplicados.</p>
          </div>
        )}
      </div>
    </div>
  );
}