import React, { useState, useRef, useCallback, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Camera, X, Loader2, TrendingDown, TrendingUp, Minus, RotateCcw, Zap, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import PageHeader from "../components/common/PageHeader";

const VEREDITO = {
  promocao: {
    label: "🔥 Promoção Imperdível!",
    sub: "Preço muito abaixo do histórico — compre agora!",
    bg: "bg-emerald-500",
    border: "border-emerald-400",
    text: "text-white",
    glow: "shadow-emerald-500/40",
    icon: TrendingDown,
  },
  justo: {
    label: "✅ Preço Justo",
    sub: "Dentro da média histórica — OK para comprar.",
    bg: "bg-blue-500",
    border: "border-blue-400",
    text: "text-white",
    glow: "shadow-blue-500/40",
    icon: Minus,
  },
  caro: {
    label: "🚨 Caro!",
    sub: "Preço acima da média — considere esperar ou buscar outra loja.",
    bg: "bg-red-500",
    border: "border-red-400",
    text: "text-white",
    glow: "shadow-red-500/40",
    icon: TrendingUp,
  },
};

function classifyPrice(preco, media, menor) {
  if (!media || media === 0) return null;
  const diffMedia = ((preco - media) / media) * 100;
  const diffMenor = menor > 0 ? ((preco - menor) / menor) * 100 : diffMedia;
  if (diffMedia <= -8 || diffMenor <= -5) return "promocao";
  if (diffMedia >= 10) return "caro";
  return "justo";
}

export default function CapturaPrecos() {
  const [capturaAtiva, setCapturaAtiva] = useState(false);
  const [imagem, setImagem] = useState(null);
  const [analisando, setAnalisando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const { data: produtos = [] } = useQuery({
    queryKey: ["produtos"],
    queryFn: () => base44.entities.Produto.list("-data_compra"),
  });

  // Mapa de preços históricos por produto
  const historicoPrecos = useMemo(() => {
    const map = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key || !p.valor_unitario) return;
      if (!map[key]) map[key] = { nome: p.nome_produto, precos: [] };
      map[key].precos.push(p.valor_unitario);
    });
    return map;
  }, [produtos]);

  const iniciarCamera = async () => {
    setErro(null);
    setResultado(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      setCapturaAtiva(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      }, 100);
    } catch (e) {
      setErro("Não foi possível acessar a câmera. Tente usar a opção de upload de foto.");
    }
  };

  const pararCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCapturaAtiva(false);
  }, []);

  const capturarFoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setImagem(dataUrl);
    pararCamera();
    analisarImagem(dataUrl);
  };

  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImagem(ev.target.result);
      analisarImagem(ev.target.result);
    };
    reader.readAsDataURL(file);
  };

  const analisarImagem = async (dataUrl) => {
    setAnalisando(true);
    setResultado(null);
    setErro(null);

    // Upload da imagem
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], "captura.jpg", { type: "image/jpeg" });
    const { file_url } = await base44.integrations.Core.UploadFile({ file });

    // Pede à IA para identificar produto e preço
    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Analise esta imagem de uma prateleira de supermercado.
Identifique o PRODUTO e o PREÇO que está sendo mostrado na etiqueta de preço.
Se houver múltiplos preços/produtos visíveis, foque no principal ou mais central.
Retorne apenas os dados estruturados conforme o schema.
Se não for possível identificar produto ou preço, retorne null nos campos.`,
      file_urls: [file_url],
      response_json_schema: {
        type: "object",
        properties: {
          nome_produto: { type: "string" },
          preco_identificado: { type: "number" },
          unidade: { type: "string" },
          confianca: { type: "string", enum: ["alta", "media", "baixa"] },
          observacao: { type: "string" },
        },
      },
    });

    if (!res.preco_identificado || !res.nome_produto) {
      setErro("Não foi possível identificar produto ou preço na imagem. Tente uma foto mais próxima da etiqueta.");
      setAnalisando(false);
      return;
    }

    // Busca histórico do produto identificado (fuzzy match por palavra-chave)
    const nomeIA = res.nome_produto.toLowerCase();
    let melhorMatch = null;
    let maiorScore = 0;
    Object.entries(historicoPrecos).forEach(([key, val]) => {
      const palavras = nomeIA.split(" ").filter((p) => p.length > 3);
      const matches = palavras.filter((p) => key.includes(p)).length;
      if (matches > maiorScore) {
        maiorScore = matches;
        melhorMatch = val;
      }
    });

    let veredito = null;
    let media = null;
    let menor = null;
    let maior = null;

    if (melhorMatch && melhorMatch.precos.length >= 2) {
      const precos = melhorMatch.precos;
      media = precos.reduce((a, b) => a + b, 0) / precos.length;
      menor = Math.min(...precos);
      maior = Math.max(...precos);
      veredito = classifyPrice(res.preco_identificado, media, menor);
    }

    setResultado({
      nome: res.nome_produto,
      preco: res.preco_identificado,
      unidade: res.unidade || "",
      confianca: res.confianca,
      observacao: res.observacao,
      veredito,
      media,
      menor,
      maior,
      historico: melhorMatch,
    });
    setAnalisando(false);
  };

  const resetar = () => {
    setImagem(null);
    setResultado(null);
    setErro(null);
    pararCamera();
  };

  return (
    <div>
      <PageHeader
        title="Captura de Preços"
        description="Aponte para a etiqueta e compare com seu histórico na hora"
      />

      {/* Instrução */}
      <div className="flex items-start gap-3 bg-blue-500/5 border border-blue-500/15 rounded-2xl p-4 mb-6">
        <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-400">
          Aponte a câmera para a etiqueta de preço do produto no mercado. A IA identificará o produto e o preço,
          comparando automaticamente com seu histórico de compras.
        </p>
      </div>

      {/* Câmera ativa */}
      {capturaAtiva && (
        <div className="relative rounded-2xl overflow-hidden bg-black mb-6" style={{ aspectRatio: "16/9" }}>
          <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
          {/* Mira */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-48 h-28 border-2 border-white/60 rounded-xl relative">
              <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-emerald-400 rounded-tl-xl" />
              <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-emerald-400 rounded-tr-xl" />
              <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-emerald-400 rounded-bl-xl" />
              <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-emerald-400 rounded-br-xl" />
            </div>
          </div>
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-4">
            <Button onClick={pararCamera} variant="outline" size="sm" className="rounded-full border-white/20 text-white bg-black/50 backdrop-blur">
              <X className="w-4 h-4" />
            </Button>
            <button
              onClick={capturarFoto}
              className="w-16 h-16 rounded-full bg-white flex items-center justify-center shadow-xl hover:scale-105 transition-transform"
            >
              <div className="w-12 h-12 rounded-full bg-white border-4 border-slate-300" />
            </button>
          </div>
          <p className="absolute bottom-20 left-1/2 -translate-x-1/2 text-xs text-white/70 bg-black/40 px-3 py-1 rounded-full whitespace-nowrap">
            Centralize a etiqueta e capture
          </p>
        </div>
      )}

      {/* Imagem capturada */}
      {imagem && !capturaAtiva && (
        <div className="relative rounded-2xl overflow-hidden mb-6 bg-[#161B28]" style={{ maxHeight: 280 }}>
          <img src={imagem} alt="Captura" className="w-full object-contain" style={{ maxHeight: 280 }} />
          {analisando && (
            <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
              <p className="text-sm text-white">Analisando com IA...</p>
            </div>
          )}
        </div>
      )}

      {/* Resultado */}
      {resultado && !analisando && (
        <div className="space-y-4 mb-6">
          {/* Veredito principal */}
          {resultado.veredito ? (
            <div className={`${VEREDITO[resultado.veredito].bg} rounded-2xl p-5 shadow-2xl ${VEREDITO[resultado.veredito].glow}`}>
              <div className="flex items-center gap-3 mb-2">
                {React.createElement(VEREDITO[resultado.veredito].icon, { className: "w-6 h-6 text-white" })}
                <p className="text-xl font-bold text-white">{VEREDITO[resultado.veredito].label}</p>
              </div>
              <p className="text-sm text-white/80">{VEREDITO[resultado.veredito].sub}</p>
            </div>
          ) : (
            <div className="bg-slate-500/10 border border-slate-500/20 rounded-2xl p-4">
              <p className="text-sm text-slate-400">Produto identificado, mas sem histórico suficiente para comparação.</p>
            </div>
          )}

          {/* Produto identificado */}
          <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-3">Produto Identificado</p>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-base font-bold text-white">{resultado.nome}</p>
                {resultado.unidade && <p className="text-xs text-slate-500 mt-0.5">{resultado.unidade}</p>}
                <div className="flex items-center gap-2 mt-1">
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    resultado.confianca === "alta" ? "bg-emerald-500/15 text-emerald-400" :
                    resultado.confianca === "media" ? "bg-yellow-500/15 text-yellow-400" :
                    "bg-red-500/15 text-red-400"
                  }`}>
                    Confiança {resultado.confianca}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-white">R$ {resultado.preco.toFixed(2)}</p>
                <p className="text-xs text-slate-500">preço capturado</p>
              </div>
            </div>
          </div>

          {/* Comparação histórica */}
          {resultado.media && (
            <div className="bg-[#161B28] border border-[#1E2538] rounded-2xl p-5">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-4">Comparação com Histórico</p>
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10">
                  <p className="text-[10px] text-slate-500">Menor Visto</p>
                  <p className="text-base font-bold text-emerald-400">R$ {resultado.menor.toFixed(2)}</p>
                </div>
                <div className="text-center p-3 rounded-xl bg-blue-500/5 border border-blue-500/10">
                  <p className="text-[10px] text-slate-500">Média</p>
                  <p className="text-base font-bold text-blue-400">R$ {resultado.media.toFixed(2)}</p>
                </div>
                <div className="text-center p-3 rounded-xl bg-red-500/5 border border-red-500/10">
                  <p className="text-[10px] text-slate-500">Maior Visto</p>
                  <p className="text-base font-bold text-red-400">R$ {resultado.maior.toFixed(2)}</p>
                </div>
              </div>

              {/* Barra de posição */}
              <div className="mt-4">
                <div className="relative h-3 bg-gradient-to-r from-emerald-500/30 via-blue-500/30 to-red-500/30 rounded-full">
                  {(() => {
                    const range = resultado.maior - resultado.menor;
                    const pos = range > 0 ? ((resultado.preco - resultado.menor) / range) * 100 : 50;
                    return (
                      <div
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white shadow-lg border-2 border-slate-700 transition-all"
                        style={{ left: `${Math.min(Math.max(pos, 5), 95)}%` }}
                      />
                    );
                  })()}
                </div>
                <div className="flex justify-between text-[10px] text-slate-600 mt-1">
                  <span>Mais barato</span>
                  <span>Mais caro</span>
                </div>
              </div>

              <p className="text-xs text-slate-500 mt-3">
                Baseado em {resultado.historico.precos.length} compra{resultado.historico.precos.length !== 1 ? "s" : ""} anteriores de "{resultado.historico.nome}"
              </p>
            </div>
          )}

          {resultado.observacao && (
            <p className="text-xs text-slate-500 italic px-1">{resultado.observacao}</p>
          )}
        </div>
      )}

      {/* Erro */}
      {erro && (
        <div className="bg-red-500/5 border border-red-500/20 rounded-2xl p-4 mb-6">
          <p className="text-sm text-red-400">{erro}</p>
        </div>
      )}

      {/* Botões de ação */}
      {!capturaAtiva && (
        <div className="flex flex-col sm:flex-row gap-3">
          {imagem || resultado || erro ? (
            <Button onClick={resetar} variant="outline" className="flex-1 border-[#1E2538] text-slate-400 rounded-xl">
              <RotateCcw className="w-4 h-4 mr-2" /> Nova Captura
            </Button>
          ) : null}

          <Button
            onClick={iniciarCamera}
            disabled={analisando}
            className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-xl"
          >
            <Camera className="w-4 h-4 mr-2" />
            {!imagem ? "Abrir Câmera" : "Usar Câmera Novamente"}
          </Button>

          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={analisando}
            variant="outline"
            className="flex-1 border-[#1E2538] text-slate-300 rounded-xl"
          >
            <Zap className="w-4 h-4 mr-2" />
            Usar Foto da Galeria
          </Button>
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        </div>
      )}

      {/* Estado vazio inicial */}
      {!imagem && !capturaAtiva && !resultado && !erro && (
        <div className="mt-8 flex flex-col items-center justify-center text-center py-12">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 flex items-center justify-center mb-5">
            <Camera className="w-10 h-10 text-emerald-400/60" />
          </div>
          <p className="text-slate-400 font-medium mb-1">Pronto para comparar preços</p>
          <p className="text-xs text-slate-600 max-w-xs">
            {produtos.length > 0
              ? `${produtos.length} registros de preços disponíveis para comparação`
              : "Importe notas fiscais para ter histórico de preços para comparação"}
          </p>
        </div>
      )}
    </div>
  );
}