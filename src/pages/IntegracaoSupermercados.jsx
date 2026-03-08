import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  Store, Search, Loader2, MapPin, ExternalLink, ShoppingCart,
  TrendingDown, Star, RefreshCw, Info, Package, AlertTriangle
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import PageHeader from "../components/common/PageHeader";
import { toast } from "sonner";

// Supermercados com integração via IA + web search (sem API proprietária)
const REDES_POPULARES = [
  { nome: "Mercado Livre", logo: "🛒", url: "https://mercadolivre.com.br", categoria: "marketplace" },
  { nome: "iFood Mercado", logo: "🟠", url: "https://www.ifood.com.br/mercado", categoria: "delivery" },
  { nome: "Rappi", logo: "🟡", url: "https://rappi.com.br", categoria: "delivery" },
  { nome: "Cornershop", logo: "🟢", url: "https://cornershopapp.com", categoria: "delivery" },
  { nome: "Carrefour", logo: "🔵", url: "https://www.carrefour.com.br", categoria: "varejo" },
  { nome: "Pão de Açúcar", logo: "🔴", url: "https://www.paodeacucar.com", categoria: "varejo" },
];

export default function IntegracaoSupermercados() {
  const [busca, setBusca] = useState("");
  const [pesquisando, setPesquisando] = useState(false);
  const [resultados, setResultados] = useState([]);
  const [produtoSel, setProdutoSel] = useState(null);
  const [modoLista, setModoLista] = useState(false);
  const [pesquisandoLista, setPesquisandoLista] = useState(false);
  const [resultadosLista, setResultadosLista] = useState([]);

  const { data: despensa = [] } = useQuery({
    queryKey: ["despensa"],
    queryFn: () => base44.entities.Despensa.list("nome_produto"),
  });

  const { data: listas = [] } = useQuery({
    queryKey: ["listas"],
    queryFn: () => base44.entities.ListaCompras.list("-created_date"),
  });

  const listaAtiva = useMemo(() => listas.find((l) => l.status === "ativa"), [listas]);
  const itensAlerta = useMemo(() =>
    despensa.filter((d) => (d.quantidade_atual ?? 0) <= (d.quantidade_minima ?? 1)),
    [despensa]
  );

  const pesquisarProduto = async (nome) => {
    if (!nome.trim()) return;
    setPesquisando(true);
    setProdutoSel(nome);
    setResultados([]);

    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Você é um assistente de compras online brasileiro.
      
Pesquise preços e disponibilidade do produto: "${nome}"
em supermercados e marketplaces online brasileiros populares (Mercado Livre, iFood Mercado, Rappi, Carrefour Online, Pão de Açúcar Online, Extra, etc.).

Para cada resultado encontrado, forneça:
- Nome exato do produto conforme listado
- Preço atual em reais
- Nome do supermercado/marketplace
- Disponibilidade (em estoque ou indisponível)
- URL direta para o produto (se disponível)
- Avaliação (se disponível, de 0 a 5)
- Quantidade/peso da embalagem

IMPORTANTE: Busque dados reais e atualizados. Se não encontrar um produto específico, retorne os mais próximos disponíveis.
Retorne de 4 a 8 resultados ordenados por melhor custo-benefício (preço por unidade/kg).`,
      add_context_from_internet: true,
      response_json_schema: {
        type: "object",
        properties: {
          produto_buscado: { type: "string" },
          resultados: {
            type: "array",
            items: {
              type: "object",
              properties: {
                nome_produto: { type: "string" },
                preco: { type: "number" },
                supermercado: { type: "string" },
                disponivel: { type: "boolean" },
                url: { type: "string" },
                avaliacao: { type: "number" },
                quantidade: { type: "string" },
                preco_por_kg: { type: "number" },
              },
            },
          },
          menor_preco: { type: "number" },
          melhor_opcao: { type: "string" },
        },
      },
    });

    setResultados(res.resultados || []);
    setPesquisando(false);
  };

  const pesquisarListaCompleta = async () => {
    const itens = listaAtiva?.itens?.filter((i) => !i.marcado) || [];
    if (itens.length === 0 && itensAlerta.length === 0) {
      toast.error("Não há itens na lista de compras ou alertas de despensa.");
      return;
    }
    setPesquisandoLista(true);
    setResultadosLista([]);

    const produtosBuscar = [
      ...itens.slice(0, 5).map((i) => i.nome_produto),
      ...itensAlerta.slice(0, 3).map((d) => d.nome_produto),
    ].filter(Boolean).slice(0, 7);

    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Você é um assistente de compras online brasileiro.

Pesquise os melhores preços dos seguintes produtos em supermercados e marketplaces online brasileiros:
${produtosBuscar.map((p, i) => `${i + 1}. ${p}`).join("\n")}

Para cada produto, encontre a melhor opção disponível (menor preço com boa avaliação).
Agrupe por supermercado para facilitar a compra em um só lugar.`,
      add_context_from_internet: true,
      response_json_schema: {
        type: "object",
        properties: {
          por_supermercado: {
            type: "array",
            items: {
              type: "object",
              properties: {
                supermercado: { type: "string" },
                url_loja: { type: "string" },
                itens: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      produto: { type: "string" },
                      preco: { type: "number" },
                      disponivel: { type: "boolean" },
                      url: { type: "string" },
                    },
                  },
                },
                total_estimado: { type: "number" },
              },
            },
          },
          melhor_supermercado: { type: "string" },
          economia_estimada: { type: "number" },
        },
      },
    });

    setResultadosLista(res.por_supermercado || []);
    setPesquisandoLista(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Integração Supermercados" description="Pesquise preços online e compre diretamente" />

      {/* Info */}
      <div className="flex items-start gap-3 bg-blue-500/5 border border-blue-500/15 rounded-2xl p-4">
        <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-400">
          A IA pesquisa preços em tempo real em supermercados e marketplaces online brasileiros usando dados públicos da web.
          Clique em qualquer produto para abrir a página de compra diretamente.
        </p>
      </div>

      {/* Abas */}
      <div className="flex gap-2 bg-[#111520] p-1 rounded-xl border border-[#1E2538]">
        <button onClick={() => setModoLista(false)}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${!modoLista ? "bg-emerald-500/15 text-emerald-400" : "text-slate-500 hover:text-slate-300"}`}>
          🔍 Buscar Produto
        </button>
        <button onClick={() => setModoLista(true)}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${modoLista ? "bg-emerald-500/15 text-emerald-400" : "text-slate-500 hover:text-slate-300"}`}>
          🛒 Pesquisar Lista Completa
        </button>
      </div>

      {/* Busca individual */}
      {!modoLista && (
        <>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && pesquisarProduto(busca)}
                placeholder="Ex: arroz branco 5kg, frango congelado..."
                className="bg-[#161B28] border-[#1E2538] text-white pl-10 rounded-xl placeholder:text-slate-600"
              />
            </div>
            <Button onClick={() => pesquisarProduto(busca)} disabled={pesquisando || !busca.trim()}
              className="bg-emerald-600 hover:bg-emerald-700 rounded-xl shrink-0">
              {pesquisando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            </Button>
          </div>

          {/* Atalhos: itens com alerta */}
          {itensAlerta.length > 0 && !pesquisando && resultados.length === 0 && (
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">⚠ Produtos com estoque baixo — pesquise rápido:</p>
              <div className="flex flex-wrap gap-2">
                {itensAlerta.slice(0, 8).map((d) => (
                  <button key={d.id} onClick={() => { setBusca(d.nome_produto); pesquisarProduto(d.nome_produto); }}
                    className="px-3 py-1.5 rounded-xl text-xs border border-red-500/20 bg-red-500/5 text-red-300 hover:bg-red-500/10 transition-all">
                    {d.nome_produto}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Loading */}
          {pesquisando && (
            <div className="flex items-center justify-center py-12 gap-3">
              <Loader2 className="w-5 h-5 text-emerald-400 animate-spin" />
              <p className="text-sm text-slate-400">Pesquisando preços online para "{produtoSel}"...</p>
            </div>
          )}

          {/* Resultados */}
          {resultados.length > 0 && !pesquisando && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-300">
                  {resultados.length} resultado(s) para <strong className="text-white">"{produtoSel}"</strong>
                </p>
                <button onClick={() => pesquisarProduto(produtoSel)} className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-300">
                  <RefreshCw className="w-3 h-3" /> Atualizar
                </button>
              </div>
              {resultados.map((r, i) => {
                const menorPreco = Math.min(...resultados.filter((x) => x.preco > 0).map((x) => x.preco));
                const isMelhor = r.preco === menorPreco && r.disponivel;
                return (
                  <div key={i} className={`p-4 rounded-2xl border transition-all ${isMelhor ? "bg-emerald-500/5 border-emerald-500/25" : "bg-[#161B28] border-[#1E2538]"} ${!r.disponivel ? "opacity-50" : ""}`}>
                    <div className="flex items-start gap-3">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-lg ${isMelhor ? "bg-emerald-500/20" : "bg-[#1C2235]"}`}>
                        🛒
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-white truncate">{r.nome_produto}</p>
                          {isMelhor && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold shrink-0">MELHOR PREÇO</span>}
                          {!r.disponivel && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-red-500/20 text-red-400 shrink-0">Indisponível</span>}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <Store className="w-3 h-3 inline mr-1" />{r.supermercado}
                          {r.quantidade && <span className="ml-2 text-slate-600">• {r.quantidade}</span>}
                        </p>
                        {r.avaliacao > 0 && (
                          <p className="text-xs text-yellow-400 mt-0.5">{'⭐'.repeat(Math.round(r.avaliacao))} {r.avaliacao.toFixed(1)}</p>
                        )}
                        {r.preco_por_kg > 0 && (
                          <p className="text-[10px] text-slate-600">R$ {r.preco_por_kg.toFixed(2)}/kg</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`text-lg font-bold ${isMelhor ? "text-emerald-400" : "text-white"}`}>
                          R$ {r.preco?.toFixed(2)}
                        </p>
                        {r.url && (
                          <a href={r.url} target="_blank" rel="noopener noreferrer"
                            className="mt-1 flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300">
                            Comprar <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Pesquisa de lista completa */}
      {modoLista && (
        <>
          <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
            <div className="flex items-center gap-3 mb-4">
              <Package className="w-4 h-4 text-emerald-400" />
              <div>
                <p className="text-sm font-semibold text-white">Pesquisa em lote</p>
                <p className="text-xs text-slate-500">
                  {(listaAtiva?.itens?.filter((i) => !i.marcado).length || 0)} itens na lista ativa +
                  {" "}{itensAlerta.length} alertas de estoque
                </p>
              </div>
            </div>
            <Button
              onClick={pesquisarListaCompleta}
              disabled={pesquisandoLista}
              className="w-full bg-emerald-600 hover:bg-emerald-700 rounded-xl"
            >
              {pesquisandoLista
                ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Pesquisando em supermercados...</>
                : <><ShoppingCart className="w-4 h-4 mr-2" />Pesquisar Melhores Preços</>
              }
            </Button>
          </div>

          {pesquisandoLista && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
              <p className="text-sm text-slate-400">Buscando melhores preços em supermercados online...</p>
              <p className="text-xs text-slate-600">Isso pode levar até 20 segundos</p>
            </div>
          )}

          {resultadosLista.length > 0 && !pesquisandoLista && (
            <div className="space-y-4">
              <p className="text-xs text-slate-500">Resultados agrupados por supermercado para facilitar sua compra:</p>
              {resultadosLista.map((sup, i) => (
                <div key={i} className={`bg-[#161B28] border rounded-2xl p-5 ${i === 0 ? "border-emerald-500/25" : "border-[#1E2538]"}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Store className="w-4 h-4 text-emerald-400" />
                      <p className="text-sm font-bold text-white">{sup.supermercado}</p>
                      {i === 0 && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold">MELHOR OPÇÃO</span>}
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-white">R$ {sup.total_estimado?.toFixed(2)}</p>
                      {sup.url_loja && (
                        <a href={sup.url_loja} target="_blank" rel="noopener noreferrer"
                          className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center justify-end gap-1 mt-0.5">
                          Abrir loja <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {sup.itens?.map((item, j) => (
                      <div key={j} className={`flex items-center justify-between text-xs py-1.5 ${!item.disponivel ? "opacity-40" : ""}`}>
                        <span className="text-slate-300 flex-1 truncate">{item.produto}</span>
                        <span className={`font-semibold ml-3 ${item.disponivel ? "text-white" : "text-red-400"}`}>
                          {item.disponivel ? `R$ ${item.preco?.toFixed(2)}` : "Indisponível"}
                        </span>
                        {item.url && item.disponivel && (
                          <a href={item.url} target="_blank" rel="noopener noreferrer" className="ml-2 text-blue-400 hover:text-blue-300">
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Redes populares */}
      {resultados.length === 0 && resultadosLista.length === 0 && !pesquisando && !pesquisandoLista && (
        <div>
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-3">Acesso direto às lojas online</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {REDES_POPULARES.map((r) => (
              <a key={r.nome} href={r.url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 bg-[#161B28] border border-[#1E2538] rounded-2xl hover:border-emerald-500/30 hover:bg-emerald-500/5 transition-all">
                <span className="text-2xl">{r.logo}</span>
                <div>
                  <p className="text-xs font-semibold text-white">{r.nome}</p>
                  <p className="text-[10px] text-slate-500">{r.categoria}</p>
                </div>
                <ExternalLink className="w-3 h-3 text-slate-600 ml-auto shrink-0" />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}