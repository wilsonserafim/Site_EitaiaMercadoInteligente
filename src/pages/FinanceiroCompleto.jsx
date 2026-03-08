import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CreditCard, DollarSign, Plus, Trash2, Pencil, Check, X,
  Smartphone, Wallet, BarChart3, Calendar, ChevronDown, ChevronUp,
  AlertCircle, TrendingUp
} from "lucide-react";
import { format, parseISO, startOfMonth, addMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import PageHeader from "../components/common/PageHeader";
import { toast } from "sonner";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

const FORMAS = ["Dinheiro", "PIX", "Cartão de Débito", "Cartão de Crédito"];
const CATEGORIAS = ["Supermercado", "Açougue", "Hortifruti", "Padaria", "Farmácia", "Limpeza", "Outros"];
const BANDEIRAS = ["Visa", "Mastercard", "Elo", "American Express", "Hipercard", "Outro"];
const CORES_BANDEIRA = { Visa: "#1A1F71", Mastercard: "#EB001B", Elo: "#FFD700", "American Express": "#007BC1", Hipercard: "#CC0000", Outro: "#64748B" };
const CORES_CATEG = ["#10B981", "#3B82F6", "#F59E0B", "#EF4444", "#8B5CF6", "#06B6D4", "#64748B"];
const FORMA_ICON = { Dinheiro: DollarSign, PIX: Smartphone, "Cartão de Débito": CreditCard, "Cartão de Crédito": CreditCard };

// --- Formulário de Cartão ---
function FormCartao({ cartao, onSave, onCancel }) {
  const [form, setForm] = useState(cartao || { nome: "", bandeira: "Visa", ultimos_digitos: "", dia_vencimento: 10, limite: "" });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <div className="bg-[#161B28] border border-emerald-500/30 rounded-2xl p-5 space-y-4">
      <p className="text-sm font-semibold text-white">{cartao ? "Editar Cartão" : "Novo Cartão"}</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="text-xs text-slate-500 mb-1 block">Nome / Banco</label>
          <Input value={form.nome} onChange={(e) => set("nome", e.target.value)} placeholder="Ex: Nubank, Itaú..." className="bg-[#0A0D14] border-[#1E2538] text-white rounded-xl" />
        </div>
        <div>
          <label className="text-xs text-slate-500 mb-1 block">Bandeira</label>
          <select value={form.bandeira} onChange={(e) => set("bandeira", e.target.value)} className="w-full bg-[#0A0D14] border border-[#1E2538] text-white text-sm rounded-xl px-3 h-9">
            {BANDEIRAS.map((b) => <option key={b}>{b}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500 mb-1 block">Últimos 4 dígitos</label>
          <Input value={form.ultimos_digitos} onChange={(e) => set("ultimos_digitos", e.target.value.slice(0, 4))} placeholder="0000" maxLength={4} className="bg-[#0A0D14] border-[#1E2538] text-white rounded-xl" />
        </div>
        <div>
          <label className="text-xs text-slate-500 mb-1 block">Dia de vencimento</label>
          <Input type="number" min={1} max={31} value={form.dia_vencimento} onChange={(e) => set("dia_vencimento", parseInt(e.target.value) || 1)} className="bg-[#0A0D14] border-[#1E2538] text-white rounded-xl" />
        </div>
        <div>
          <label className="text-xs text-slate-500 mb-1 block">Limite (R$)</label>
          <Input type="number" value={form.limite} onChange={(e) => set("limite", e.target.value)} placeholder="0,00" className="bg-[#0A0D14] border-[#1E2538] text-white rounded-xl" />
        </div>
      </div>
      <div className="flex gap-2">
        <Button onClick={() => onSave(form)} className="flex-1 bg-emerald-600 hover:bg-emerald-700 rounded-xl">
          <Check className="w-4 h-4 mr-1" /> Salvar
        </Button>
        <Button onClick={onCancel} variant="outline" className="border-[#1E2538] text-slate-400 rounded-xl">
          <X className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

// --- Formulário de Lançamento ---
function FormLancamento({ cartoes, onSave, onCancel }) {
  const hoje = format(new Date(), "yyyy-MM-dd");
  const [form, setForm] = useState({
    descricao: "", valor_total: "", data: hoje, forma_pagamento: "PIX",
    cartao_id: "", parcelas: 1, categoria: "Supermercado", observacao: "", primeira_parcela: hoje,
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const isCredito = form.forma_pagamento === "Cartão de Crédito";
  const valorParcela = form.valor_total && form.parcelas > 1 ? (parseFloat(form.valor_total) / form.parcelas).toFixed(2) : form.valor_total;
  const cartaoSel = cartoes.find((c) => c.id === form.cartao_id);

  return (
    <div className="bg-[#161B28] border border-blue-500/30 rounded-2xl p-5 space-y-4">
      <p className="text-sm font-semibold text-white">Novo Lançamento</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="text-xs text-slate-500 mb-1 block">Descrição</label>
          <Input value={form.descricao} onChange={(e) => set("descricao", e.target.value)} placeholder="Ex: Compra no mercado..." className="bg-[#0A0D14] border-[#1E2538] text-white rounded-xl" />
        </div>
        <div>
          <label className="text-xs text-slate-500 mb-1 block">Valor Total (R$)</label>
          <Input type="number" value={form.valor_total} onChange={(e) => set("valor_total", e.target.value)} placeholder="0,00" className="bg-[#0A0D14] border-[#1E2538] text-white rounded-xl" />
        </div>
        <div>
          <label className="text-xs text-slate-500 mb-1 block">Data</label>
          <Input type="date" value={form.data} onChange={(e) => set("data", e.target.value)} className="bg-[#0A0D14] border-[#1E2538] text-white rounded-xl" />
        </div>
        <div>
          <label className="text-xs text-slate-500 mb-1 block">Forma de Pagamento</label>
          <select value={form.forma_pagamento} onChange={(e) => set("forma_pagamento", e.target.value)} className="w-full bg-[#0A0D14] border border-[#1E2538] text-white text-sm rounded-xl px-3 h-9">
            {FORMAS.map((f) => <option key={f}>{f}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500 mb-1 block">Categoria</label>
          <select value={form.categoria} onChange={(e) => set("categoria", e.target.value)} className="w-full bg-[#0A0D14] border border-[#1E2538] text-white text-sm rounded-xl px-3 h-9">
            {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        {isCredito && (
          <>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Cartão</label>
              <select value={form.cartao_id} onChange={(e) => set("cartao_id", e.target.value)} className="w-full bg-[#0A0D14] border border-[#1E2538] text-white text-sm rounded-xl px-3 h-9">
                <option value="">Selecionar...</option>
                {cartoes.map((c) => <option key={c.id} value={c.id}>{c.nome} •••• {c.ultimos_digitos}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Parcelas</label>
              <Input type="number" min={1} max={60} value={form.parcelas} onChange={(e) => set("parcelas", parseInt(e.target.value) || 1)} className="bg-[#0A0D14] border-[#1E2538] text-white rounded-xl" />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Vencimento 1ª Parcela</label>
              <Input type="date" value={form.primeira_parcela} onChange={(e) => set("primeira_parcela", e.target.value)} className="bg-[#0A0D14] border-[#1E2538] text-white rounded-xl" />
            </div>
            {form.parcelas > 1 && form.valor_total && (
              <div className="col-span-2 p-3 rounded-xl bg-blue-500/5 border border-blue-500/15 text-xs text-blue-300">
                {form.parcelas}x de R$ {valorParcela} — Vencimentos a partir de {form.primeira_parcela ? format(parseISO(form.primeira_parcela), "dd/MM/yyyy") : "—"}
                {cartaoSel && ` (dia ${cartaoSel.dia_vencimento} / mês)`}
              </div>
            )}
          </>
        )}
        <div className="col-span-2">
          <label className="text-xs text-slate-500 mb-1 block">Observação (opcional)</label>
          <Input value={form.observacao} onChange={(e) => set("observacao", e.target.value)} placeholder="..." className="bg-[#0A0D14] border-[#1E2538] text-white rounded-xl" />
        </div>
      </div>
      <div className="flex gap-2">
        <Button
          onClick={() => {
            if (!form.descricao || !form.valor_total) { toast.error("Preencha descrição e valor."); return; }
            const cartaoNome = cartoes.find((c) => c.id === form.cartao_id)?.nome || "";
            onSave({
              ...form,
              valor_total: parseFloat(form.valor_total),
              parcelas: parseInt(form.parcelas) || 1,
              valor_parcela: parseFloat(form.valor_total) / (parseInt(form.parcelas) || 1),
              cartao_nome: cartaoNome,
            });
          }}
          className="flex-1 bg-blue-600 hover:bg-blue-700 rounded-xl"
        >
          <Check className="w-4 h-4 mr-1" /> Registrar
        </Button>
        <Button onClick={onCancel} variant="outline" className="border-[#1E2538] text-slate-400 rounded-xl">
          <X className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

export default function FinanceiroCompleto() {
  const [aba, setAba] = useState("lancamentos");
  const [showFormCartao, setShowFormCartao] = useState(false);
  const [showFormLanc, setShowFormLanc] = useState(false);
  const [editCartao, setEditCartao] = useState(null);
  const qc = useQueryClient();

  const { data: cartoes = [], isLoading: lcartoes } = useQuery({
    queryKey: ["cartoes"],
    queryFn: () => base44.entities.Cartao.list("nome"),
  });

  const { data: lancamentos = [], isLoading: llanc } = useQuery({
    queryKey: ["lancamentos"],
    queryFn: () => base44.entities.LancamentoFinanceiro.list("-data"),
  });

  const salvarCartao = async (form) => {
    if (editCartao) {
      await base44.entities.Cartao.update(editCartao.id, form);
      toast.success("Cartão atualizado!");
    } else {
      await base44.entities.Cartao.create(form);
      toast.success("Cartão cadastrado!");
    }
    qc.invalidateQueries({ queryKey: ["cartoes"] });
    setShowFormCartao(false);
    setEditCartao(null);
  };

  const deletarCartao = async (id) => {
    await base44.entities.Cartao.delete(id);
    qc.invalidateQueries({ queryKey: ["cartoes"] });
    toast.success("Cartão removido.");
  };

  const salvarLancamento = async (form) => {
    await base44.entities.LancamentoFinanceiro.create(form);
    qc.invalidateQueries({ queryKey: ["lancamentos"] });
    setShowFormLanc(false);
    toast.success("Lançamento registrado!");
  };

  const deletarLanc = async (id) => {
    await base44.entities.LancamentoFinanceiro.delete(id);
    qc.invalidateQueries({ queryKey: ["lancamentos"] });
    toast.success("Lançamento removido.");
  };

  const { totalMes, porForma, porCategoria, parcelasAbertas, totalAberto } = useMemo(() => {
    const now = new Date();
    const inicioMes = startOfMonth(now);
    const doMes = lancamentos.filter((l) => l.data && parseISO(l.data) >= inicioMes);
    const totalMes = doMes.reduce((s, l) => s + (l.valor_total || 0), 0);

    const porForma = {};
    doMes.forEach((l) => { porForma[l.forma_pagamento] = (porForma[l.forma_pagamento] || 0) + l.valor_total; });

    const porCategoria = {};
    doMes.forEach((l) => { porCategoria[l.categoria || "Outros"] = (porCategoria[l.categoria || "Outros"] || 0) + l.valor_total; });

    // Parcelas abertas: lançamentos de crédito parcelados
    const parcelasAbertas = lancamentos
      .filter((l) => l.forma_pagamento === "Cartão de Crédito" && l.parcelas > 1)
      .map((l) => {
        const totalParcelas = l.parcelas || 1;
        const inicio = l.primeira_parcela ? parseISO(l.primeira_parcela) : parseISO(l.data);
        const parcelas = Array.from({ length: totalParcelas }, (_, i) => ({
          numero: i + 1,
          vencimento: addMonths(inicio, i),
          valor: l.valor_parcela || l.valor_total / totalParcelas,
          pago: addMonths(inicio, i) < now,
        }));
        return { ...l, parcelas_detalhe: parcelas, pendentes: parcelas.filter((p) => !p.pago) };
      })
      .filter((l) => l.pendentes.length > 0);

    const totalAberto = parcelasAbertas.reduce((s, l) => s + l.pendentes.reduce((ss, p) => ss + p.valor, 0), 0);

    return {
      totalMes,
      porForma: Object.entries(porForma).map(([name, value]) => ({ name, value })),
      porCategoria: Object.entries(porCategoria).map(([name, value], i) => ({ name, value, fill: CORES_CATEG[i % CORES_CATEG.length] })),
      parcelasAbertas,
      totalAberto,
    };
  }, [lancamentos]);

  if (lcartoes || llanc) {
    return (
      <div className="space-y-4">
        <PageHeader title="Financeiro" />
        {[...Array(3)].map((_, i) => <div key={i} className="h-24 rounded-2xl bg-[#161B28] animate-pulse" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Módulo Financeiro" description="Controle completo de gastos, cartões e parcelamentos" />

      {/* Resumo do mês */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-4">
          <p className="text-xl font-bold text-white">R$ {totalMes.toFixed(2)}</p>
          <p className="text-xs text-slate-500 mt-0.5">Gasto este mês</p>
        </div>
        <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-4">
          <p className="text-xl font-bold text-blue-400">{lancamentos.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Lançamentos</p>
        </div>
        <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-4">
          <p className="text-xl font-bold text-amber-400">{cartoes.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Cartões</p>
        </div>
        <div className={`border rounded-2xl p-4 ${totalAberto > 0 ? "bg-red-500/5 border-red-500/20" : "bg-[#161B28] border-[#1E2538]"}`}>
          <p className={`text-xl font-bold ${totalAberto > 0 ? "text-red-400" : "text-emerald-400"}`}>R$ {totalAberto.toFixed(2)}</p>
          <p className="text-xs text-slate-500 mt-0.5">Parcelas em aberto</p>
        </div>
      </div>

      {/* Abas */}
      <div className="flex gap-2 bg-[#111520] p-1 rounded-xl border border-[#1E2538]">
        {[
          { id: "lancamentos", label: "📋 Lançamentos" },
          { id: "cartoes", label: "💳 Cartões" },
          { id: "parcelas", label: "📅 Parcelas" },
          { id: "graficos", label: "📊 Gráficos" },
        ].map((a) => (
          <button key={a.id} onClick={() => setAba(a.id)}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${aba === a.id ? "bg-blue-500/15 text-blue-400" : "text-slate-500 hover:text-slate-300"}`}>
            {a.label}
          </button>
        ))}
      </div>

      {/* === ABA LANÇAMENTOS === */}
      {aba === "lancamentos" && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <Button onClick={() => setShowFormLanc(true)} className="bg-blue-600 hover:bg-blue-700 rounded-xl gap-2">
              <Plus className="w-4 h-4" /> Novo Lançamento
            </Button>
          </div>
          {showFormLanc && <FormLancamento cartoes={cartoes} onSave={salvarLancamento} onCancel={() => setShowFormLanc(false)} />}
          {lancamentos.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-sm">Nenhum lançamento ainda. Registre seu primeiro gasto!</div>
          ) : (
            lancamentos.map((l) => {
              const Icon = FORMA_ICON[l.forma_pagamento] || DollarSign;
              return (
                <div key={l.id} className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-blue-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{l.descricao}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                      <span className="text-xs text-slate-500">{l.data ? format(parseISO(l.data), "dd/MM/yy") : "—"}</span>
                      <span className="text-xs text-slate-600">{l.forma_pagamento}</span>
                      {l.cartao_nome && <span className="text-xs text-slate-600">{l.cartao_nome}</span>}
                      {l.parcelas > 1 && <span className="text-xs text-blue-400">{l.parcelas}x R$ {l.valor_parcela?.toFixed(2)}</span>}
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700/50 text-slate-400">{l.categoria || "Outros"}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-white">R$ {l.valor_total?.toFixed(2)}</p>
                    <button onClick={() => deletarLanc(l.id)} className="mt-1 p-1 rounded-lg hover:bg-red-500/10 text-slate-600 hover:text-red-400 transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* === ABA CARTÕES === */}
      {aba === "cartoes" && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <Button onClick={() => { setShowFormCartao(true); setEditCartao(null); }} className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-2">
              <Plus className="w-4 h-4" /> Novo Cartão
            </Button>
          </div>
          {(showFormCartao || editCartao) && (
            <FormCartao cartao={editCartao} onSave={salvarCartao} onCancel={() => { setShowFormCartao(false); setEditCartao(null); }} />
          )}
          {cartoes.length === 0 && !showFormCartao ? (
            <div className="text-center py-12 text-slate-500 text-sm">Nenhum cartão cadastrado ainda.</div>
          ) : (
            cartoes.map((c) => {
              const gastoCartao = lancamentos.filter((l) => l.cartao_id === c.id).reduce((s, l) => s + (l.valor_total || 0), 0);
              const pctLimite = c.limite > 0 ? (gastoCartao / c.limite) * 100 : 0;
              return (
                <div key={c.id} className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold"
                        style={{ background: CORES_BANDEIRA[c.bandeira] || "#1E2538" }}>
                        {c.bandeira?.slice(0, 4)}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">{c.nome}</p>
                        <p className="text-xs text-slate-500">•••• {c.ultimos_digitos || "????} — vence dia {c.dia_vencimento"}</p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => { setEditCartao(c); setShowFormCartao(false); }} className="p-1.5 rounded-lg hover:bg-blue-500/10 text-slate-500 hover:text-blue-400 transition-colors">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => deletarCartao(c.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 mb-1">
                    <span>Gasto total: <strong className="text-white">R$ {gastoCartao.toFixed(2)}</strong></span>
                    {c.limite > 0 && <span>Limite: R$ {c.limite.toFixed(2)} ({pctLimite.toFixed(0)}%)</span>}
                  </div>
                  {c.limite > 0 && (
                    <div className="h-1.5 bg-[#1E2538] rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${pctLimite >= 90 ? "bg-red-500" : pctLimite >= 70 ? "bg-yellow-500" : "bg-emerald-500"}`}
                        style={{ width: `${Math.min(pctLimite, 100)}%` }} />
                    </div>
                  )}
                  <p className="text-xs text-slate-600 mt-2 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Vencimento: dia {c.dia_vencimento} de cada mês
                  </p>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* === ABA PARCELAS === */}
      {aba === "parcelas" && (
        <div className="space-y-4">
          {parcelasAbertas.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-sm">Nenhum parcelamento em aberto.</div>
          ) : (
            parcelasAbertas.map((l) => (
              <div key={l.id} className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-sm font-bold text-white">{l.descricao}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {l.cartao_nome || "Cartão"} — {l.parcelas}x R$ {l.valor_parcela?.toFixed(2)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-red-400">R$ {l.pendentes.reduce((s, p) => s + p.valor, 0).toFixed(2)}</p>
                    <p className="text-[10px] text-slate-500">{l.pendentes.length} parcela(s) em aberto</p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  {l.parcelas_detalhe.map((p) => (
                    <div key={p.numero} className={`flex items-center justify-between text-xs py-1.5 px-3 rounded-lg ${p.pago ? "bg-emerald-500/5 text-emerald-400/60" : "bg-red-500/5 text-red-300"}`}>
                      <span>{p.numero}ª parcela</span>
                      <span>{format(p.vencimento, "dd/MM/yyyy")}</span>
                      <span className="font-semibold">R$ {p.valor.toFixed(2)}</span>
                      <span>{p.pago ? "✓ Pago" : "⏳ Pendente"}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* === ABA GRÁFICOS === */}
      {aba === "graficos" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Por categoria */}
          <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
            <p className="text-sm font-semibold text-white mb-4">Gastos por Categoria (mês)</p>
            {porCategoria.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">Sem dados este mês.</p>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={porCategoria} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75} innerRadius={40}>
                      {porCategoria.map((e, i) => <Cell key={i} fill={e.fill} />)}
                    </Pie>
                    <Tooltip formatter={(v) => `R$ ${v.toFixed(2)}`} contentStyle={{ background: "#1C2235", border: "1px solid #1E2538", borderRadius: 12, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-1.5 mt-2">
                  {porCategoria.map((c, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full" style={{ background: c.fill }} /><span className="text-slate-400">{c.name}</span></div>
                      <span className="text-white font-medium">R$ {c.value.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Por forma de pagamento */}
          <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
            <p className="text-sm font-semibold text-white mb-4">Por Forma de Pagamento (mês)</p>
            {porForma.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">Sem dados este mês.</p>
            ) : (
              <div className="space-y-3">
                {porForma.map((f, i) => {
                  const maxVal = Math.max(...porForma.map((x) => x.value));
                  const Icon = FORMA_ICON[f.name] || DollarSign;
                  return (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5 text-blue-400" />
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-400">{f.name}</span>
                          <span className="text-white font-semibold">R$ {f.value.toFixed(2)}</span>
                        </div>
                        <div className="h-1.5 bg-[#1E2538] rounded-full overflow-hidden">
                          <div className="h-full bg-blue-500 rounded-full" style={{ width: `${(f.value / maxVal) * 100}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}