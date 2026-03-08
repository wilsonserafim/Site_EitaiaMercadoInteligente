import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ShoppingCart, Sparkles, Loader2, Plus, Trash2, Check, X, Download, Package, Edit2
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PageHeader from "../components/common/PageHeader";
import EmptyState from "../components/common/EmptyState";
import SugestoesRecompra from "../components/lista/SugestoesRecompra";
import CompartilharLista from "../components/lista/CompartilharLista";
import { toast } from "sonner";

export default function ListaInteligente() {
  const [meses, setMeses] = useState("3");
  const [generating, setGenerating] = useState(false);
  const [selectedLista, setSelectedLista] = useState(null);
  const [novoItem, setNovoItem] = useState("");
  const [editandoNome, setEditandoNome] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const queryClient = useQueryClient();

  const { data: listas = [], isLoading: loadingListas } = useQuery({
    queryKey: ["listas"],
    queryFn: () => base44.entities.ListaCompras.list("-created_date"),
  });

  const { data: produtos = [] } = useQuery({
    queryKey: ["produtos"],
    queryFn: () => base44.entities.Produto.list("-data_compra"),
  });

  // Sincroniza selectedLista com dados mais frescos
  const listaAtual = useMemo(() => {
    if (!selectedLista) return null;
    return listas.find((l) => l.id === selectedLista.id) || selectedLista;
  }, [selectedLista, listas]);

  const generateLista = async () => {
    setGenerating(true);
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - parseInt(meses));
    const recentProdutos = produtos.filter((p) => p.data_compra && new Date(p.data_compra) >= cutoff);

    const prodMap = {};
    recentProdutos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key) return;
      if (!prodMap[key]) {
        prodMap[key] = { nome_produto: p.nome_produto, unidade: p.unidade || "UN", quantidades: [], precos: [], locais: {} };
      }
      prodMap[key].quantidades.push(p.quantidade || 1);
      prodMap[key].precos.push(p.valor_unitario || p.valor_total || 0);
      const local = p.estabelecimento || "Desconhecido";
      if (!prodMap[key].locais[local]) prodMap[key].locais[local] = [];
      prodMap[key].locais[local].push(p.valor_unitario || p.valor_total || 0);
    });

    const itens = Object.values(prodMap)
      .filter((p) => p.quantidades.length >= 2)
      .sort((a, b) => b.quantidades.length - a.quantidades.length)
      .slice(0, 30)
      .map((p) => {
        const qMedia = Math.round(p.quantidades.reduce((a, b) => a + b, 0) / p.quantidades.length);
        const ultimo = p.precos[p.precos.length - 1];
        const menor = Math.min(...p.precos);
        const melhorLocal = Object.entries(p.locais)
          .map(([local, precos]) => ({ local, media: precos.reduce((a, b) => a + b, 0) / precos.length }))
          .sort((a, b) => a.media - b.media)[0]?.local;
        return {
          nome_produto: p.nome_produto,
          quantidade_sugerida: qMedia || 1,
          unidade: p.unidade,
          ultimo_preco: Math.round(ultimo * 100) / 100,
          menor_preco: Math.round(menor * 100) / 100,
          melhor_local: melhorLocal || "",
          marcado: false,
        };
      });

    const totalEstimado = itens.reduce((s, i) => s + i.ultimo_preco * i.quantidade_sugerida, 0);
    const lista = await base44.entities.ListaCompras.create({
      nome: `Lista ${new Date().toLocaleDateString("pt-BR")}`,
      itens,
      total_estimado: Math.round(totalEstimado * 100) / 100,
      status: "ativa",
    });

    queryClient.invalidateQueries({ queryKey: ["listas"] });
    setSelectedLista(lista);
    setGenerating(false);
    toast.success(`Lista gerada com ${itens.length} produtos!`);
  };

  const toggleItem = async (itemIndex) => {
    const lista = listaAtual;
    const newItens = lista.itens.map((item, i) =>
      i === itemIndex ? { ...item, marcado: !item.marcado } : item
    );
    const novoTotal = newItens.filter(i => !i.marcado).reduce((s, i) => s + (i.ultimo_preco || 0) * (i.quantidade_sugerida || 1), 0);
    await base44.entities.ListaCompras.update(lista.id, { itens: newItens, total_estimado: Math.round(novoTotal * 100) / 100 });
    queryClient.invalidateQueries({ queryKey: ["listas"] });
    setSelectedLista((prev) => ({ ...prev, itens: newItens, total_estimado: Math.round(novoTotal * 100) / 100 }));
  };

  const adicionarItemManual = async () => {
    if (!novoItem.trim() || !listaAtual) return;
    const novoItemObj = {
      nome_produto: novoItem.trim(),
      quantidade_sugerida: 1,
      unidade: "UN",
      ultimo_preco: 0,
      menor_preco: 0,
      melhor_local: "",
      marcado: false,
    };
    const newItens = [...(listaAtual.itens || []), novoItemObj];
    await base44.entities.ListaCompras.update(listaAtual.id, { itens: newItens });
    queryClient.invalidateQueries({ queryKey: ["listas"] });
    setSelectedLista((prev) => ({ ...prev, itens: newItens }));
    setNovoItem("");
    toast.success("Item adicionado!");
  };

  const adicionarSugestao = async (sugestao) => {
    const lista = listaAtual;
    if (!lista) {
      toast.error("Selecione ou crie uma lista primeiro.");
      return;
    }
    const jaExiste = lista.itens?.some(
      (i) => i.nome_produto?.toLowerCase() === sugestao.nome?.toLowerCase()
    );
    if (jaExiste) { toast.info("Produto já está na lista."); return; }

    const novoItemObj = {
      nome_produto: sugestao.nome,
      quantidade_sugerida: 1,
      unidade: sugestao.unidade || "UN",
      ultimo_preco: sugestao.ultimoPreco || 0,
      menor_preco: sugestao.ultimoPreco || 0,
      melhor_local: sugestao.estabelecimento || "",
      marcado: false,
    };
    const newItens = [...(lista.itens || []), novoItemObj];
    const novoTotal = newItens.reduce((s, i) => s + (i.ultimo_preco || 0) * (i.quantidade_sugerida || 1), 0);
    await base44.entities.ListaCompras.update(lista.id, { itens: newItens, total_estimado: Math.round(novoTotal * 100) / 100 });
    queryClient.invalidateQueries({ queryKey: ["listas"] });
    setSelectedLista((prev) => ({ ...prev, itens: newItens }));
    toast.success(`${sugestao.nome} adicionado à lista!`);
  };

  const removerItem = async (itemIndex) => {
    const lista = listaAtual;
    const newItens = lista.itens.filter((_, i) => i !== itemIndex);
    const novoTotal = newItens.reduce((s, i) => s + (i.ultimo_preco || 0) * (i.quantidade_sugerida || 1), 0);
    await base44.entities.ListaCompras.update(lista.id, { itens: newItens, total_estimado: Math.round(novoTotal * 100) / 100 });
    queryClient.invalidateQueries({ queryKey: ["listas"] });
    setSelectedLista((prev) => ({ ...prev, itens: newItens }));
  };

  const salvarNome = async () => {
    if (!novoNome.trim()) { setEditandoNome(false); return; }
    await base44.entities.ListaCompras.update(listaAtual.id, { nome: novoNome.trim() });
    queryClient.invalidateQueries({ queryKey: ["listas"] });
    setSelectedLista((prev) => ({ ...prev, nome: novoNome.trim() }));
    setEditandoNome(false);
  };

  const deleteLista = async (id) => {
    await base44.entities.ListaCompras.delete(id);
    queryClient.invalidateQueries({ queryKey: ["listas"] });
    setSelectedLista(null);
    toast.success("Lista excluída");
  };

  const exportCSV = (lista) => {
    const headers = "Produto,Quantidade,Unidade,Último Preço,Menor Preço,Melhor Local\n";
    const rows = lista.itens
      .map((i) => `"${i.nome_produto}",${i.quantidade_sugerida},${i.unidade},${i.ultimo_preco},${i.menor_preco},"${i.melhor_local}"`)
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${lista.nome}.csv`;
    a.click();
  };

  // ---- DETALHE DA LISTA ----
  if (listaAtual) {
    const marcados = listaAtual.itens?.filter((i) => i.marcado).length || 0;
    const total = listaAtual.itens?.length || 0;
    const totalRestante = (listaAtual.itens || [])
      .filter((i) => !i.marcado)
      .reduce((s, i) => s + (i.ultimo_preco || 0) * (i.quantidade_sugerida || 1), 0);

    return (
      <div>
        {/* Topbar */}
        <div className="flex items-center gap-3 mb-6 flex-wrap">
          <button onClick={() => setSelectedLista(null)} className="p-2 rounded-xl hover:bg-[#1C2235]">
            <X className="w-5 h-5 text-slate-400" />
          </button>
          <div className="flex-1 min-w-0">
            {editandoNome ? (
              <div className="flex items-center gap-2">
                <Input
                  autoFocus
                  value={novoNome}
                  onChange={(e) => setNovoNome(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && salvarNome()}
                  className="bg-[#0A0D14] border-[#1E2538] text-white h-8 text-sm rounded-lg"
                />
                <button onClick={salvarNome} className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                  <Check className="w-4 h-4" />
                </button>
                <button onClick={() => setEditandoNome(false)} className="p-1.5 rounded-lg hover:bg-slate-500/20 text-slate-500">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button onClick={() => { setEditandoNome(true); setNovoNome(listaAtual.nome); }}
                className="flex items-center gap-2 group">
                <h1 className="text-xl font-bold text-white truncate">{listaAtual.nome}</h1>
                <Edit2 className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400 transition-colors" />
              </button>
            )}
            <p className="text-xs text-slate-500">{marcados}/{total} itens marcados</p>
          </div>
          <CompartilharLista lista={listaAtual} />
          <Button onClick={() => exportCSV(listaAtual)} variant="outline" size="sm" className="border-[#1E2538] text-slate-400 rounded-xl">
            <Download className="w-4 h-4 mr-1" /> CSV
          </Button>
          <Button onClick={() => deleteLista(listaAtual.id)} variant="outline" size="sm" className="border-red-500/20 text-red-400 rounded-xl">
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>

        {/* Total estimado */}
        <div className="bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 rounded-2xl p-5 mb-6 text-center">
          <p className="text-xs text-emerald-400/60 uppercase tracking-wider">Estimativa restante</p>
          <p className="text-3xl font-bold text-emerald-400 mt-1">
            R$ {totalRestante.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-slate-500 mt-1">{total - marcados} itens pendentes</p>
        </div>

        {/* Adicionar item manual */}
        <div className="flex gap-2 mb-4">
          <Input
            value={novoItem}
            onChange={(e) => setNovoItem(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && adicionarItemManual()}
            placeholder="Adicionar item manualmente..."
            className="bg-[#161B28] border-[#1E2538] text-white rounded-xl placeholder:text-slate-600"
          />
          <Button onClick={adicionarItemManual} disabled={!novoItem.trim()} className="bg-emerald-600 hover:bg-emerald-700 rounded-xl px-4">
            <Plus className="w-4 h-4" />
          </Button>
        </div>

        {/* Items */}
        <div className="space-y-2">
          {listaAtual.itens?.map((item, idx) => (
            <div key={idx} className={`flex items-center gap-3 p-4 rounded-xl border transition-all ${
              item.marcado ? "bg-emerald-500/5 border-emerald-500/20 opacity-70" : "bg-[#161B28] border-[#1E2538] hover:bg-[#1C2235]"
            }`}>
              <button onClick={() => toggleItem(idx)}
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors shrink-0 ${
                  item.marcado ? "bg-emerald-500 border-emerald-500" : "border-slate-600 hover:border-emerald-500"
                }`}>
                {item.marcado && <Check className="w-3.5 h-3.5 text-white" />}
              </button>
              <div className="flex-1 min-w-0" onClick={() => toggleItem(idx)} style={{ cursor: "pointer" }}>
                <p className={`text-sm font-medium ${item.marcado ? "line-through text-slate-500" : "text-white"}`}>
                  {item.nome_produto}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {item.quantidade_sugerida} {item.unidade}
                  {item.ultimo_preco > 0 && ` • R$ ${item.ultimo_preco.toFixed(2)}/un`}
                  {item.melhor_local && ` • ${item.melhor_local}`}
                </p>
              </div>
              {item.ultimo_preco > 0 && (
                <p className="text-sm font-semibold text-slate-300 shrink-0">
                  R$ {((item.ultimo_preco || 0) * (item.quantidade_sugerida || 1)).toFixed(2)}
                </p>
              )}
              <button onClick={() => removerItem(idx)} className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---- LISTAGEM ----
  return (
    <div>
      <PageHeader title="Lista Inteligente" description="Listas de compras geradas automaticamente com base no seu histórico" />

      {/* Sugestões de recompra */}
      {produtos.length > 0 && (
        <SugestoesRecompra
          produtos={produtos}
          onAdicionarItem={(sugestao) => {
            if (listas.length > 0) {
              setSelectedLista(listas[0]);
              setTimeout(() => adicionarSugestao(sugestao), 200);
            } else {
              toast.info("Gere uma lista primeiro para adicionar sugestões.");
            }
          }}
        />
      )}

      {/* Generator */}
      <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-6 mb-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Gerar Nova Lista</h3>
            <p className="text-xs text-slate-500">Baseada nos seus produtos mais comprados com estimativa de gasto</p>
          </div>
        </div>
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="text-xs text-slate-500 mb-1 block">Período de análise</label>
            <Select value={meses} onValueChange={setMeses}>
              <SelectTrigger className="bg-[#0A0D14] border-[#1E2538] text-white rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Último mês</SelectItem>
                <SelectItem value="3">Últimos 3 meses</SelectItem>
                <SelectItem value="6">Últimos 6 meses</SelectItem>
                <SelectItem value="12">Último ano</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={generateLista}
            disabled={generating || produtos.length === 0}
            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 rounded-xl h-10 px-6"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Sparkles className="w-4 h-4 mr-2" />}
            Gerar Lista
          </Button>
        </div>
      </div>

      {/* Existing Lists */}
      {listas.length > 0 ? (
        <div className="space-y-3">
          {listas.map((lista) => {
            const marcados = lista.itens?.filter((i) => i.marcado).length || 0;
            const total = lista.itens?.length || 0;
            const progresso = total > 0 ? (marcados / total) * 100 : 0;
            return (
              <button
                key={lista.id}
                onClick={() => setSelectedLista(lista)}
                className="w-full text-left bg-[#161B28] border border-[#1E2538] rounded-2xl p-4 hover:bg-[#1C2235] hover:border-emerald-500/20 transition-all group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-xl bg-purple-500/10 flex items-center justify-center">
                    <ShoppingCart className="w-5 h-5 text-purple-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white">{lista.nome}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{total} itens • {marcados} marcados</p>
                    <div className="w-full h-1 bg-[#1E2538] rounded-full mt-2 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${progresso}%` }} />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-emerald-400">
                      R$ {(lista.total_estimado || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      lista.status === "ativa" ? "bg-emerald-500/10 text-emerald-400" : "bg-slate-500/10 text-slate-400"
                    }`}>
                      {lista.status}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={ShoppingCart}
          title="Nenhuma lista criada"
          description={produtos.length === 0
            ? "Importe notas fiscais primeiro para gerar listas inteligentes."
            : "Gere sua primeira lista inteligente baseada no seu histórico de compras."
          }
          actionLabel={produtos.length === 0 ? "Importar Nota" : null}
          actionPage={produtos.length === 0 ? "ImportarNota" : null}
        />
      )}
    </div>
  );
}