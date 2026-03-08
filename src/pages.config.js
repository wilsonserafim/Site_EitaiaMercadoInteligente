/**
 * pages.config.js - Page routing configuration
 * 
 * This file is AUTO-GENERATED. Do not add imports or modify PAGES manually.
 * Pages are auto-registered when you create files in the ./pages/ folder.
 * 
 * THE ONLY EDITABLE VALUE: mainPage
 * This controls which page is the landing page (shown when users visit the app).
 * 
 * Example file structure:
 * 
 *   import HomePage from './pages/HomePage';
 *   import Dashboard from './pages/Dashboard';
 *   import Settings from './pages/Settings';
 *   
 *   export const PAGES = {
 *       "HomePage": HomePage,
 *       "Dashboard": Dashboard,
 *       "Settings": Settings,
 *   }
 *   
 *   export const pagesConfig = {
 *       mainPage: "HomePage",
 *       Pages: PAGES,
 *   };
 * 
 * Example with Layout (wraps all pages):
 *
 *   import Home from './pages/Home';
 *   import Settings from './pages/Settings';
 *   import __Layout from './Layout.jsx';
 *
 *   export const PAGES = {
 *       "Home": Home,
 *       "Settings": Settings,
 *   }
 *
 *   export const pagesConfig = {
 *       mainPage: "Home",
 *       Pages: PAGES,
 *       Layout: __Layout,
 *   };
 *
 * To change the main page from HomePage to Dashboard, use find_replace:
 *   Old: mainPage: "HomePage",
 *   New: mainPage: "Dashboard",
 *
 * The mainPage value must match a key in the PAGES object exactly.
 */
import CompararPrecos from './pages/CompararPrecos';
import Dashboard from './pages/Dashboard';
import IAPreditiva from './pages/IAPreditiva';
import ImportarNota from './pages/ImportarNota';
import ListaInteligente from './pages/ListaInteligente';
import NotasFiscais from './pages/NotasFiscais';
import Despensa from './pages/Despensa';
import Receitas from './pages/Receitas';
import CapturaPrecos from './pages/CapturaPrecos';
import Social from './pages/Social';
import CalendarioRecompras from './pages/CalendarioRecompras';
import PrevisaoOrcamentaria from './pages/PrevisaoOrcamentaria';
import CardapioSemanal from './pages/CardapioSemanal';
import AnaliseNutricional from './pages/AnaliseNutricional';
import FinanceiroCompleto from './pages/FinanceiroCompleto';
import IntegracaoSupermercados from './pages/IntegracaoSupermercados';
import __Layout from './Layout.jsx';


export const PAGES = {
    "CompararPrecos": CompararPrecos,
    "Dashboard": Dashboard,
    "IAPreditiva": IAPreditiva,
    "ImportarNota": ImportarNota,
    "ListaInteligente": ListaInteligente,
    "NotasFiscais": NotasFiscais,
    "Despensa": Despensa,
    "Receitas": Receitas,
    "CapturaPrecos": CapturaPrecos,
    "Social": Social,
    "CalendarioRecompras": CalendarioRecompras,
    "PrevisaoOrcamentaria": PrevisaoOrcamentaria,
    "CardapioSemanal": CardapioSemanal,
    "AnaliseNutricional": AnaliseNutricional,
    "FinanceiroCompleto": FinanceiroCompleto,
    "IntegracaoSupermercados": IntegracaoSupermercados,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};