import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "./utils";
import { base44 } from "@/api/base44Client";
import {
  LayoutDashboard,
  FileDown,
  Receipt,
  ShoppingCart,
  BarChart3,
  Menu,
  X,
  LogOut,
  ChevronRight,
  Zap,
  BrainCircuit,
  Package,
  ChefHat,
  Camera,
  Users,
  CalendarDays,
  Wallet,
  UtensilsCrossed,
  Heart,
  Store,
  CreditCard,
  Flame
} from "lucide-react";
import { Button } from "@/components/ui/button";

const navItems = [
  { name: "Dashboard", page: "Dashboard", icon: LayoutDashboard },
  { name: "Importar Nota", page: "ImportarNota", icon: FileDown },
  { name: "Notas Fiscais", page: "NotasFiscais", icon: Receipt },
  { name: "Lista Inteligente", page: "ListaInteligente", icon: ShoppingCart },
  { name: "Comparar Preços", page: "CompararPrecos", icon: BarChart3 },
  { name: "IA Preditiva", page: "IAPreditiva", icon: BrainCircuit, badge: "IA" },
  { name: "Despensa Virtual", page: "Despensa", icon: Package },
  { name: "Receitas IA", page: "Receitas", icon: ChefHat, badge: "IA" },
  { name: "Captura de Preços", page: "CapturaPrecos", icon: Camera, badge: "IA" },
  { name: "Social & Ranking", page: "Social", icon: Users },
  { name: "Calendário", page: "CalendarioRecompras", icon: CalendarDays },
  { name: "Previsão Orçamentária", page: "PrevisaoOrcamentaria", icon: Wallet, badge: "IA" },
  { name: "Cardápio Semanal", page: "CardapioSemanal", icon: UtensilsCrossed, badge: "IA" },
  { name: "Análise Nutricional", page: "AnaliseNutricional", icon: Heart, badge: "IA" },
  { name: "Financeiro", page: "FinanceiroCompleto", icon: CreditCard },
  { name: "Supermercados Online", page: "IntegracaoSupermercados", icon: Store, badge: "IA" },
];

export default function Layout({ children, currentPageName }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const handleLogout = () => {
    base44.auth.logout();
  };

  return (
    <div className="min-h-screen bg-[#0A0D14] text-white flex">
      <style>{`
        :root {
          --bg-primary: #0A0D14;
          --bg-secondary: #111520;
          --bg-card: #161B28;
          --bg-card-hover: #1C2235;
          --border-color: #1E2538;
          --accent: #10B981;
          --accent-hover: #059669;
          --text-primary: #F1F5F9;
          --text-secondary: #94A3B8;
          --text-muted: #64748B;
        }
        body { background: var(--bg-primary); }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: var(--bg-secondary); }
        ::-webkit-scrollbar-thumb { background: var(--border-color); border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: #2E3650; }
      `}</style>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 bg-[#111520] border-r border-[#1E2538] flex flex-col transition-transform duration-300 ease-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Logo */}
        <div className="p-6 border-b border-[#1E2538]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">Eita Mercado</h1>
              <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400 font-medium">Inteligente</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const isActive = currentPageName === item.page;
            const Icon = item.icon;
            return (
              <Link
                key={item.page}
                to={createPageUrl(item.page)}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 group ${
                  isActive
                    ? "bg-emerald-500/10 text-emerald-400 shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-[#1C2235]"
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? "text-emerald-400" : "text-slate-500 group-hover:text-slate-300"}`} />
                <span className="flex-1">{item.name}</span>
                {item.badge && !isActive && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-violet-500/20 text-violet-400 font-bold tracking-wide">
                    {item.badge}
                  </span>
                )}
                {isActive && <ChevronRight className="w-4 h-4 ml-auto text-emerald-400/50" />}
              </Link>
            );
          })}
        </nav>

        {/* User */}
        {user && (
          <div className="p-4 border-t border-[#1E2538]">
            <div className="flex items-center gap-3 px-3 py-2">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center text-sm font-bold">
                {user.full_name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || "U"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user.full_name || "Usuário"}</p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-400/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* Main */}
      <main className="flex-1 min-h-screen flex flex-col">
        {/* Mobile header */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#0A0D14]/80 backdrop-blur-xl border-b border-[#1E2538] px-4 py-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-lg hover:bg-[#1C2235] transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
                <Zap className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="font-bold text-sm">Eita Mercado</span>
            </div>
            <div className="w-9" />
          </div>
        </header>

        <div className="flex-1 p-4 md:p-8 overflow-auto">
          {children}
        </div>
      </main>
    </div>
  );
}