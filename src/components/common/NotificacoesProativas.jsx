import { useEffect, useRef } from "react";
import { subDays, parseISO, startOfMonth } from "date-fns";

// Hook que dispara notificações do navegador proativamente
// Chamado uma vez ao carregar o app com dados já disponíveis
export function useNotificacoesProativas({ produtos = [], notas = [] }) {
  const notificado = useRef(false);

  useEffect(() => {
    if (notificado.current || produtos.length === 0) return;
    notificado.current = true;

    solicitarPermissaoENotificar(produtos, notas);
  }, [produtos, notas]);
}

async function solicitarPermissaoENotificar(produtos, notas) {
  if (!("Notification" in window)) return;

  let permission = Notification.permission;
  if (permission === "denied") return;

  if (permission === "default") {
    permission = await Notification.requestPermission();
  }

  if (permission !== "granted") return;

  const alertas = gerarAlertas(produtos, notas);
  const jaNotificados = JSON.parse(localStorage.getItem("eita_notificados") || "[]");
  const agora = Date.now();

  alertas.forEach((alerta) => {
    const key = `${alerta.tipo}_${alerta.id}`;
    const jaVisto = jaNotificados.find((n) => n.key === key && agora - n.ts < 24 * 60 * 60 * 1000);
    if (jaVisto) return;

    setTimeout(() => {
      new Notification(alerta.titulo, {
        body: alerta.corpo,
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        tag: key,
      });
    }, alerta.delay || 0);

    // Marca como notificado
    const updated = [...jaNotificados.filter((n) => n.key !== key), { key, ts: agora }];
    localStorage.setItem("eita_notificados", JSON.stringify(updated.slice(-50)));
  });
}

function gerarAlertas(produtos, notas) {
  const alertas = [];
  const agora = new Date();
  const inicioMes = startOfMonth(agora);

  // --- 1. Recompra: produtos não comprados há 20–35 dias ---
  const ultimaCompra = {};
  produtos.forEach((p) => {
    const key = p.nome_produto?.toLowerCase().trim();
    if (!key || !p.data_compra) return;
    const d = parseISO(p.data_compra);
    if (!ultimaCompra[key] || d > ultimaCompra[key].data) {
      ultimaCompra[key] = { data: d, nome: p.nome_produto };
    }
  });

  Object.values(ultimaCompra).forEach((item) => {
    const diasDesde = Math.floor((agora - item.data) / (1000 * 60 * 60 * 24));
    if (diasDesde >= 20 && diasDesde <= 45) {
      alertas.push({
        tipo: "recompra",
        id: item.nome.toLowerCase().replace(/\s+/g, "_"),
        titulo: "🔄 Hora de repor!",
        corpo: `${item.nome} não é comprado há ${diasDesde} dias. Pode estar na hora de colocar na lista!`,
        delay: 2000,
      });
    }
  });

  // --- 2. Meta de economia atingida ---
  const metaMensal = parseFloat(localStorage.getItem("eita_meta_mensal") || "0");
  if (metaMensal > 0) {
    const precoMedioHistorico = {};
    produtos.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      if (!key || !p.valor_unitario) return;
      if (!precoMedioHistorico[key]) precoMedioHistorico[key] = { soma: 0, count: 0 };
      precoMedioHistorico[key].soma += p.valor_unitario;
      precoMedioHistorico[key].count++;
    });

    const comprasMes = produtos.filter((p) => p.data_compra && parseISO(p.data_compra) >= inicioMes);
    let economiaMes = 0;
    comprasMes.forEach((p) => {
      const key = p.nome_produto?.toLowerCase().trim();
      const hist = precoMedioHistorico[key];
      if (hist && hist.count > 1) {
        const precoMedio = hist.soma / hist.count;
        const diff = (precoMedio - (p.valor_unitario || 0)) * (p.quantidade || 1);
        if (diff > 0) economiaMes += diff;
      }
    });

    if (economiaMes >= metaMensal) {
      alertas.push({
        tipo: "meta",
        id: `meta_${agora.getMonth()}_${agora.getFullYear()}`,
        titulo: "🏆 Meta atingida!",
        corpo: `Parabéns! Você já economizou R$ ${economiaMes.toFixed(2)} este mês, superando sua meta de R$ ${metaMensal.toFixed(2)}!`,
        delay: 4000,
      });
    }
  }

  // --- 3. Oportunidade de compra: produto com preço caindo ---
  const tendencias = {};
  const produtosOrdenados = [...produtos].sort((a, b) => {
    if (!a.data_compra || !b.data_compra) return 0;
    return parseISO(a.data_compra) - parseISO(b.data_compra);
  });

  produtosOrdenados.forEach((p) => {
    const key = p.nome_produto?.toLowerCase().trim();
    if (!key || !p.valor_unitario) return;
    if (!tendencias[key]) tendencias[key] = { nome: p.nome_produto, precos: [] };
    tendencias[key].precos.push(p.valor_unitario);
  });

  Object.values(tendencias).forEach((item) => {
    if (item.precos.length < 3) return;
    const ultimos = item.precos.slice(-3);
    const primeiro = ultimos[0];
    const ultimo = ultimos[ultimos.length - 1];
    const queda = ((primeiro - ultimo) / primeiro) * 100;
    if (queda >= 8) {
      alertas.push({
        tipo: "oportunidade",
        id: item.nome.toLowerCase().replace(/\s+/g, "_"),
        titulo: "🔥 Oportunidade de compra!",
        corpo: `${item.nome} está ${queda.toFixed(0)}% mais barato nas últimas compras. Ótima hora para estocar!`,
        delay: 6000,
      });
    }
  });

  return alertas.slice(0, 5); // máximo 5 notificações por sessão
}

// Componente vazio – apenas inicializa o hook
export default function NotificacoesProativas({ produtos, notas }) {
  useNotificacoesProativas({ produtos, notas });
  return null;
}