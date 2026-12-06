/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  installLocalStorageUndoInterceptor,
  markTabTransitionSilence,
  undoLastAction,
} from './utils/undoManager';
import {
  recordUserSessionStart,
  heartbeatUserOnlineTime,
} from './utils/accessTracker';
import AppShell from './components/AppShell/AppShell';
import MainDashboard from './components/Dashboard/MainDashboard';
import {
  Users2,
  ShieldAlert,
  Activity,
  FileCheck2,
  CalendarDays,
  Route,
  BellRing,
  Container,
  LayoutGrid,
  Menu,
  X,
  ChevronRight,
  AlertOctagon,
  Clock,
  ClipboardCheck,
  Package,
  User,
  Briefcase,
  Calendar,
  Sliders,
  Lock,
  Unlock,
  Settings,
  Truck,
  Mail
} from 'lucide-react';
import { cn } from './lib/utils';
import { auth, rtdb as db } from './firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { ref, onValue, set } from 'firebase/database';
import {
  AuthenticatedAppUser,
  LOGIN_IN_PROGRESS_KEY,
  clearStoredAuthSession,
  fetchRegisteredUsersList,
  isAuthSessionExpired,
  resolveAuthorizedUser,
  saveStoredAuthSession
} from './utils/authSession';

interface Appointment {
  id: string;
  date: string;
  time: string;
  title: string;
  type: 'pessoal' | 'corporativo';
}
import InitialMenu from './components/InitialMenu';
import Dashboard from './components/Dashboard';
import Averbacao from './components/Averbacao';
import SMCreator from './components/SMCreator';
import Rotas from './components/Rotas';
import Checklist from './components/Checklist';
import Controle from './components/Controle';
import Escala from './components/Escala';
import Disponibilidade from './components/Disponibilidade';
import OrdemServico from './components/OrdemServico';
import Cobrancas from './components/Cobrancas';
import ListaEmails from './components/ListaEmails';
import LoginScreen from './components/LoginScreen';
import RestrictedPagesModal from './components/RestrictedPagesModal';
import CadastroView from './components/CadastroView';
import ConfiguracoesPaginasView from './components/ConfiguracoesPaginasView';
import ChangePasswordModal from './components/ChangePasswordModal';
import UpdateTopBanner from './components/UpdateTopBanner';
import { 
  PageDefinition, 
  getAllAvailablePages, 
  loadPageVisibility, 
  savePageVisibility, 
  saveStoredCustomPages, 
  saveStoredPageOrder,
  getStoredCustomPages,
  getStoredPageOrder,
  saveFullPageConfigToFirebase,
  ICON_MAP 
} from './data/pagesConfig';
import { useCurrentPrinciple, PRINCIPLES_OF_LEADERSHIP } from './utils/principles';
import { toAbsoluteUrl } from './utils/url';
import hudBg from './assets/images/wallpaper_hud_command_center_1790202488063.jpg';
import patioBg from './assets/images/wallpaper_patio_logistics_1790202500274.jpg';
import satelliteBg from './assets/images/wallpaper_tactical_satellite_1790202511817.jpg';
import { Globe, Database, FileSpreadsheet } from 'lucide-react';
import factoryMenuBg from './assets/images/factory_wallpaper_menu_1791328632981.jpg';
import factoryChecklistBg from './assets/images/factory_wallpaper_checklist_1791328643367.jpg';
import factoryAverbacaoBg from './assets/images/factory_wallpaper_averbacao_1791328653522.jpg';
import factorySmBg from './assets/images/factory_wallpaper_sm_1791328663393.jpg';
import factoryControleBg from './assets/images/factory_wallpaper_controle_1791328673670.jpg';
import factoryEscalaBg from './assets/images/factory_wallpaper_escala_1791328684394.jpg';
import factoryDisponibilidadeBg from './assets/images/factory_wallpaper_disponibilidade_1791328698210.jpg';
import factoryRotasBg from './assets/images/factory_wallpaper_rotas_1791328719413.jpg';
import tresCoracoes8kBg from './assets/images/tres_coracoes_wallpaper_1791938048589.jpg';
import Wallpaper360Viewer from './components/common/Wallpaper360Viewer';

export type Tab = 'menu' | 'risk' | 'averbacao' | 'sm_creator' | 'rotas' | 'checklist' | 'controle' | 'escala' | 'disponibilidade' | 'ordem_servico' | 'cobrancas' | 'lista_emails' | 'historico' | 'settings' | 'cadastro';

const backgroundImages: Record<Tab, string> = {
  menu: tresCoracoes8kBg,
  risk: tresCoracoes8kBg,
  averbacao: tresCoracoes8kBg,
  sm_creator: tresCoracoes8kBg,
  rotas: tresCoracoes8kBg,
  checklist: tresCoracoes8kBg,
  controle: tresCoracoes8kBg,
  escala: tresCoracoes8kBg,
  disponibilidade: tresCoracoes8kBg,
  ordem_servico: tresCoracoes8kBg,
  cobrancas: tresCoracoes8kBg,
  lista_emails: tresCoracoes8kBg,
  historico: tresCoracoes8kBg,
  settings: tresCoracoes8kBg,
  cadastro: tresCoracoes8kBg
};

const allTabs = [
  { id: 'menu', label: 'Início', icon: LayoutGrid },
  { id: 'checklist', label: 'Checklist', icon: ClipboardCheck },
  { id: 'averbacao', label: 'Averbação', icon: FileCheck2 },
  { id: 'sm_creator', label: 'monitoramento', icon: CalendarDays },
  { id: 'controle', label: 'Controle', icon: Sliders },
  { id: 'cadastro', label: 'Cadastro', icon: Users2 },
  { id: 'settings', label: 'Configurações', icon: Sliders },
  { id: 'escala', label: 'Escala', icon: FileSpreadsheet },
  { id: 'disponibilidade', label: 'Disponibilidade', icon: Truck },
  { id: 'ordem_servico', label: 'Ordem de Serviço', icon: ClipboardCheck },
  { id: 'cobrancas', label: 'Cobranças', icon: Activity },
  { id: 'lista_emails', label: 'Lista de E-mails', icon: Mail },
  { id: 'rotas', label: 'Rotas', icon: Route },
];

export default function App() {
  const principle = useCurrentPrinciple();
  const [currentUser, setCurrentUser] = useState<AuthenticatedAppUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);
  const sessionStartedRecordedRef = useRef<boolean>(false);

  useEffect(() => {
    try {
      localStorage.removeItem(LOGIN_IN_PROGRESS_KEY);
    } catch {}

    let isMounted = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (localStorage.getItem(LOGIN_IN_PROGRESS_KEY) === 'true') {
          if (isMounted) setIsCheckingAuth(false);
          return;
        }
      } catch {}

      if (!firebaseUser || !firebaseUser.email) {
        if (isMounted) {
          setCurrentUser(null);
          setIsAuthenticated(false);
          setIsCheckingAuth(false);
        }
        return;
      }

      if (isAuthSessionExpired()) {
        await signOut(auth).catch(() => {});
        clearStoredAuthSession();
        if (isMounted) {
          setCurrentUser(null);
          setIsAuthenticated(false);
          setIsCheckingAuth(false);
        }
        return;
      }

      const registeredList = await fetchRegisteredUsersList();
      const authorizedUser = resolveAuthorizedUser(
        firebaseUser.email,
        firebaseUser.displayName,
        registeredList
      );

      if (!authorizedUser) {
        await signOut(auth).catch(() => {});
        clearStoredAuthSession();
        if (isMounted) {
          setCurrentUser(null);
          setIsAuthenticated(false);
          setIsCheckingAuth(false);
        }
        return;
      }

      saveStoredAuthSession(authorizedUser, false);
      if (isMounted) {
        lastAccessHeartbeatRef.current = Date.now();
        if (!sessionStartedRecordedRef.current) {
          sessionStartedRecordedRef.current = true;
          recordUserSessionStart(authorizedUser);
        }
        setCurrentUser(authorizedUser);
        setIsAuthenticated(true);
        setIsCheckingAuth(false);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const [availablePages, setAvailablePages] = useState<PageDefinition[]>(() => getAllAvailablePages());
  const [pageVisibility, setPageVisibility] = useState<Record<string, boolean>>(() => loadPageVisibility());

  const [showPasswordModal, setShowPasswordModal] = useState<boolean>(false);
  const [showRestrictedPagesModal, setShowRestrictedPagesModal] = useState<boolean>(false);
  const [showWallpaperModal, setShowWallpaperModal] = useState<boolean>(false);

  const [passwordInput, setPasswordInput] = useState<string>('');
  const [passwordError, setPasswordError] = useState<boolean>(false);

  const isCurrentUserAdmin = useMemo(() => {
    return (
      currentUser?.role === 'admin' ||
      currentUser?.role === 'Administrador' ||
      currentUser?.name?.toLowerCase() === 'jefferson' ||
      currentUser?.email?.trim().toLowerCase() === 'panenosistemab13@gmail.com' ||
      currentUser?.email?.trim().toLowerCase() === 'jefferson@3coracoes.com.br'
    );
  }, [currentUser]);

  // Dynamic visible tabs calculation - ensuring it's synchronized across the app
  const visibleTabs = useMemo(() => {
    const base = [{ id: 'menu', label: 'Início', icon: LayoutGrid }];
    const isAgenteDeRisco = currentUser?.role === 'agente_de_risco' || currentUser?.role === 'funcionario';
    const userAllowed = isAgenteDeRisco ? (currentUser?.allowedPages || []) : null;

    const pages = availablePages
      .filter(p => {
        if (p.id === 'cadastro' || p.id === 'settings' || p.id === 'historico' || p.id === 'agente_de_risco' || p.id === 'operacao') return false;
        if (p.id === 'ordem_servico' && pageVisibility[p.id] === false) return false;
        if (userAllowed !== null) {
          return userAllowed.includes(p.id);
        }
        return pageVisibility[p.id] !== false;
      })
      .map(p => {
        const found = allTabs.find(t => t.id === p.id);
        const IconComponent = ICON_MAP[p.iconName] || found?.icon || Sliders;
        return {
          id: p.id,
          label: p.label,
          icon: IconComponent
        };
      });
    return [...base, ...pages];
  }, [availablePages, pageVisibility, currentUser]);

  const [activeTab, setActiveTab] = useState<Tab>('menu');
  const [undoRefreshNonce, setUndoRefreshNonce] = useState<number>(0);
  const [undoToastMsg, setUndoToastMsg] = useState<string | null>(null);
  const undoToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAccessHeartbeatRef = useRef<number>(Date.now());

  useEffect(() => {
    installLocalStorageUndoInterceptor();
  }, []);

  useEffect(() => {
    markTabTransitionSilence(550);
  }, [activeTab]);

  useEffect(() => {
    const handleGlobalUndoKey = async (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'z' || e.key === 'Z')) {
        if (e.defaultPrevented) return;

        const el = document.activeElement as HTMLElement | null;
        const isTextEditing =
          el &&
          ((el.tagName === 'TEXTAREA' && !(el as HTMLTextAreaElement).readOnly) ||
            (el.tagName === 'INPUT' &&
              !['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'color', 'range'].includes(
                ((el as HTMLInputElement).type || 'text').toLowerCase()
              ) &&
              !(el as HTMLInputElement).readOnly) ||
            el.isContentEditable);

        if (isTextEditing) return;

        e.preventDefault();
        const result = await undoLastAction();
        if (result.undone) {
          const needsComponentReload =
            result.hadLocalStorage &&
            (!result.hadRtdb ||
              (result.localStorageKeys || []).some((k) =>
                /controle|lancamento|cobranca|terceiros|prancheta|apolice/i.test(k)
              ));
          if (needsComponentReload) {
            setUndoRefreshNonce((n) => n + 1);
          }

          setUndoToastMsg('Ação desfeita (Ctrl+Z)');
          if (undoToastTimerRef.current) {
            clearTimeout(undoToastTimerRef.current);
          }
          undoToastTimerRef.current = setTimeout(() => {
            setUndoToastMsg(null);
          }, 2400);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalUndoKey);
    return () => window.removeEventListener('keydown', handleGlobalUndoKey);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !currentUser) return;
    lastAccessHeartbeatRef.current = Date.now();

    const flushOnlineTime = (keepOnline = true) => {
      const now = Date.now();
      const delta = now - lastAccessHeartbeatRef.current;
      lastAccessHeartbeatRef.current = now;
      heartbeatUserOnlineTime(currentUser, delta, keepOnline);
    };

    const interval = setInterval(() => {
      flushOnlineTime(true);
    }, 15000);

    const handleVisibilityOrUnload = () => {
      if (document.visibilityState === 'hidden') {
        flushOnlineTime(true);
      }
    };

    const handleBeforeUnload = () => {
      flushOnlineTime(false);
    };

    document.addEventListener('visibilitychange', handleVisibilityOrUnload);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityOrUnload);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
    };
  }, [isAuthenticated, currentUser]);

  useEffect(() => {
    if (!isCurrentUserAdmin && (activeTab === 'settings' || activeTab === 'cadastro' || activeTab === 'historico')) {
      setActiveTab('menu');
    }
    if (activeTab === 'ordem_servico' && pageVisibility['ordem_servico'] === false) {
      setActiveTab('menu');
    }
  }, [isCurrentUserAdmin, activeTab, pageVisibility]);
  const [focusedCardIndex, setFocusedCardIndex] = useState<number>(0);
  const [averbacaoView, setAverbacaoView] = useState<'generator' | 'codes'>('generator');
  const [smCreatorView, setSmCreatorView] = useState<'generator' | 'codes'>('generator');
  const [currentDateTime, setCurrentDateTime] = useState(new Date());

  const [appointments, setAppointments] = useState<Record<string, Appointment>>({});
  const [isAlertDismissed, setIsAlertDismissed] = useState(false);

  useEffect(() => {
    try {
      const fixedAdmin = {
        id: 1,
        name: 'jefferson',
        role: 'Administrador',
        email: 'jefferson@3coracoes.com.br',
        password: '#trescafe2029'
      };
      const saved = localStorage.getItem('app_users');
      if (saved) {
        let parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const idx = parsed.findIndex(
            u => String(u?.email || '').trim().toLowerCase() === 'jefferson@3coracoes.com.br'
          );
          if (idx === -1) {
            parsed.unshift(fixedAdmin);
          } else {
            parsed[idx] = {
              ...parsed[idx],
              name: parsed[idx].name || 'jefferson',
              role: 'Administrador',
              email: 'jefferson@3coracoes.com.br',
              password: '#trescafe2029'
            };
          }
          localStorage.setItem('app_users', JSON.stringify(parsed));
        }
      } else {
        localStorage.setItem('app_users', JSON.stringify([fixedAdmin]));
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  // Sincronização em tempo real de permissões e remoção de usuário
  useEffect(() => {
    if (!currentUser?.name && !currentUser?.email) return;
    const usersRef = ref(db, 'app_users');
    const unsubscribe = onValue(usersRef, (snapshot) => {
      const data = snapshot.val();
      const rawList = Array.isArray(data)
        ? data.filter(Boolean)
        : (data && typeof data === 'object' ? Object.values(data).filter(Boolean) : null);

      if (rawList && rawList.length > 0) {
        localStorage.setItem('app_users', JSON.stringify(rawList));
        const myName = (currentUser.name || '').trim().toLowerCase();
        const myEmail = (currentUser.email || '').trim().toLowerCase();
        const isRootAdmin =
          myEmail === 'panenosistemab13@gmail.com' ||
          myEmail === 'jefferson@3coracoes.com.br';

        const found: any =
          rawList.find((u: any) => myEmail && String(u.email || '').trim().toLowerCase() === myEmail) ||
          rawList.find((u: any) => myName && String(u.name || '').trim().toLowerCase() === myName);

        if (!found) {
          if (!isRootAdmin) {
            handleLogout();
          }
          return;
        }

        const isFoundAdmin = found.role === 'Administrador' || isRootAdmin;
        const foundRole = isFoundAdmin ? 'admin' : 'agente_de_risco';
        const foundRoleLabel = isFoundAdmin ? 'Administrador' : 'Agente de Risco';
        const defaultFallback = [
          'checklist',
          'averbacao',
          'sm_creator',
          'controle',
          'disponibilidade',
          'escala',
          'lista_emails',
          'historico'
        ];
        const removedPageIds = new Set(['lancamento', 'presence', 'calendario', 'operacao']);
        const foundAllowed: string[] = isFoundAdmin
          ? []
          : Array.isArray(found.allowedPages)
            ? found.allowedPages.filter((p: any) => typeof p === 'string' && p.trim().length > 0 && !removedPageIds.has(p))
            : found.hasCustomPermissions
              ? []
              : defaultFallback;

        const currentAllowed = [...(currentUser.allowedPages || [])].sort().join(',');
        const newAllowed = [...foundAllowed].sort().join(',');
        const foundName = String(found.name || currentUser.name || '');

        if (
          currentUser.role !== foundRole ||
          currentAllowed !== newAllowed ||
          (foundName && currentUser.name !== foundName)
        ) {
          const updatedUser = {
            ...currentUser,
            name: foundName,
            role: foundRole,
            roleLabel: foundRoleLabel,
            allowedPages: foundAllowed
          };
          localStorage.setItem('logged_user', JSON.stringify(updatedUser));
          setCurrentUser(updatedUser);
        }
      }
    });
    return () => unsubscribe();
  }, [currentUser?.email, currentUser?.name, currentUser?.role, currentUser?.allowedPages]);

  useEffect(() => {
    const appsRef = ref(db, 'presence_list/appointments');
    const unsubscribe = onValue(appsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setAppointments(data);
      } else {
        setAppointments({});
      }
    });
    return () => unsubscribe();
  }, []);

  // Real-time synchronization of Restricted Pages Configuration across ALL devices
  useEffect(() => {
    const pagesConfigRef = ref(db, 'pages_config');
    const unsubscribe = onValue(pagesConfigRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const { visibility, customPages, pageOrder } = data;

        if (customPages && Array.isArray(customPages)) {
          saveStoredCustomPages(customPages);
        }
        if (pageOrder && Array.isArray(pageOrder)) {
          saveStoredPageOrder(pageOrder);
        }
        if (visibility && typeof visibility === 'object') {
          const mergedVisibility = {
            ...loadPageVisibility(),
            ...visibility
          };
          const hasOrdemServicoHideMigration = Boolean(data.migrations?.hide_ordem_servico_v1);
          if (!hasOrdemServicoHideMigration) {
            mergedVisibility.ordem_servico = false;
            try {
              localStorage.setItem('pgr_hide_ordem_servico_v1', 'true');
            } catch {}
            set(ref(db, 'pages_config/visibility/ordem_servico'), false).catch(() => {});
            set(ref(db, 'pages_config/migrations/hide_ordem_servico_v1'), true).catch(() => {});
          }
          if (mergedVisibility.cobrancas === undefined) {
            mergedVisibility.cobrancas = true;
          }
          if (mergedVisibility.lista_emails === undefined) {
            mergedVisibility.lista_emails = true;
          }
          delete mergedVisibility.operacao;
          delete mergedVisibility.agente_de_risco;
          delete mergedVisibility.historico;
          delete mergedVisibility.lancamento;
          delete mergedVisibility.calendario;
          delete mergedVisibility.presence;
          savePageVisibility(mergedVisibility);
          setPageVisibility(mergedVisibility);
        }

        setAvailablePages(getAllAvailablePages());
      } else {
        // Initial setup if empty in Firebase RTDB
        const curVis = loadPageVisibility();
        const curCustom = getStoredCustomPages();
        const curOrder = getStoredPageOrder();
        saveFullPageConfigToFirebase(curVis, curCustom, curOrder);
        set(ref(db, 'pages_config/migrations/hide_ordem_servico_v1'), true).catch(() => {});
      }
    });

    return () => unsubscribe();
  }, []);

  const getTodayStr = (date: Date) => {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  const getMinutesFromMidnight = (timeStr: string) => {
    if (!timeStr) return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Atalhos globais (Ctrl + Número / Cmd + Número)
      // Seguindo rigorosamente a ordem visível da lista para o usuário atual começando de Ctrl + 1
      if (e.ctrlKey || e.metaKey) {
        let keyChar: string | null = null;
        if (e.key >= '0' && e.key <= '9') {
          keyChar = e.key;
        } else if (e.code && /^Digit[0-9]$/.test(e.code)) {
          keyChar = e.code.replace('Digit', '');
        } else if (e.code && /^Numpad[0-9]$/.test(e.code)) {
          keyChar = e.code.replace('Numpad', '');
        }

        if (keyChar !== null) {
          // A ordem dos atalhos NUNCA é fixa; segue rigorosamente a ordem visível da lista por usuário:
          // 1º item visível -> Ctrl + 1
          // 2º item visível -> Ctrl + 2
          // ...
          // 9º item visível -> Ctrl + 9
          // 10º item visível -> Ctrl + 0
          let targetIndex = -1;
          if (keyChar === '0') {
            targetIndex = 9; // 10ª posição visível
          } else {
            targetIndex = parseInt(keyChar, 10) - 1;
          }

          if (targetIndex >= 0 && targetIndex < visibleTabs.length) {
            e.preventDefault();
            const targetTab = visibleTabs[targetIndex].id as Tab;
            setActiveTab(targetTab);
            return;
          }
        }
      }

      const isInputFocused = document.activeElement?.tagName === 'INPUT' || 
                             document.activeElement?.tagName === 'TEXTAREA' || 
                             document.activeElement?.getAttribute('contenteditable') === 'true';

      if (isInputFocused) return;

      // Global Backspace to Return to Menu
      if (e.key === 'Backspace' && activeTab !== 'menu') {
        e.preventDefault();
        setActiveTab('menu');
        return;
      }

      // Arrow Up/Down for smooth main page scrolling
      if (e.key === 'ArrowDown') {
        const scrollContainer = document.getElementById('main-scroll-container') || 
                                document.getElementById('main-scroll-container-menu') ||
                                document.querySelector('.overflow-y-auto');
        if (scrollContainer && scrollContainer.scrollHeight > scrollContainer.clientHeight) {
          e.preventDefault();
          scrollContainer.scrollBy({ top: 180, behavior: 'smooth' });
        } else {
          window.scrollBy({ top: 180, behavior: 'smooth' });
        }
      } else if (e.key === 'ArrowUp') {
        const scrollContainer = document.getElementById('main-scroll-container') || 
                                document.getElementById('main-scroll-container-menu') ||
                                document.querySelector('.overflow-y-auto');
        if (scrollContainer && scrollContainer.scrollHeight > scrollContainer.clientHeight) {
          e.preventDefault();
          scrollContainer.scrollBy({ top: -180, behavior: 'smooth' });
        } else {
          window.scrollBy({ top: -180, behavior: 'smooth' });
        }
      }

      // Arrow Left/Right to transition to different page categories when not on the main menu carousel
      if (activeTab !== 'menu') {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const currentIdx = visibleTabs.findIndex(t => t.id === activeTab);
          if (currentIdx !== -1) {
            const prevIdx = (currentIdx - 1 + visibleTabs.length) % visibleTabs.length;
            setActiveTab(visibleTabs[prevIdx].id as Tab);
          }
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          const currentIdx = visibleTabs.findIndex(t => t.id === activeTab);
          if (currentIdx !== -1) {
            const nextIdx = (currentIdx + 1) % visibleTabs.length;
            setActiveTab(visibleTabs[nextIdx].id as Tab);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, pageVisibility, visibleTabs, availablePages]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentDateTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatDate = (date: Date) => {
    const day = date.getDate();
    const month = date.toLocaleDateString('pt-BR', { month: 'long' });
    const year = date.getFullYear();
    const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    return `${day} de ${month}. de ${year} • ${time}`;
  };

  const activeTabInfo = visibleTabs.find(t => t.id === activeTab);

  const handleOpenPageSelector = () => {
    setShowPasswordModal(true);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'menu':
        return <MainDashboard onNavigate={(id) => setActiveTab(id as Tab)} />;
      case 'averbacao':
        return <Averbacao view={averbacaoView} onBack={() => setActiveTab('menu')} />;
      case 'sm_creator':
        return <SMCreator view={smCreatorView} onBack={() => setActiveTab('menu')} />;
      case 'rotas':
        return <Rotas onBack={() => setActiveTab('menu')} />;
      case 'checklist':
        return <Checklist />;
      case 'controle':
        return <Controle onBack={() => setActiveTab('menu')} />;
      case 'escala':
        return <Escala onBack={() => setActiveTab('menu')} />;
      case 'disponibilidade':
        return <Disponibilidade onBack={() => setActiveTab('menu')} />;
      case 'ordem_servico':
        return <OrdemServico onBack={() => setActiveTab('menu')} />;
      case 'cobrancas':
        return <Cobrancas onBack={() => setActiveTab('menu')} />;
      case 'lista_emails':
        return <ListaEmails onBack={() => setActiveTab('menu')} />;
      case 'historico':
        return <ConfiguracoesPaginasView initialTab="historico" onBack={() => setActiveTab('menu')} onOpenCadastro={() => setActiveTab('cadastro')} currentUser={currentUser} />;
      case 'settings':
        return <ConfiguracoesPaginasView initialTab="paginas" onBack={() => setActiveTab('menu')} onOpenCadastro={() => setActiveTab('cadastro')} currentUser={currentUser} />;
      case 'cadastro':
        return <ConfiguracoesPaginasView initialTab="cadastro" onBack={() => setActiveTab('menu')} onOpenCadastro={() => setActiveTab('cadastro')} currentUser={currentUser} />;
      default:
        return (
          <div className="flex flex-col items-center justify-center p-20 text-zinc-500">
            <AlertOctagon className="w-12 h-12 mb-4 opacity-50" />
            <h2 className="text-xl font-medium tracking-tight text-zinc-300">Em Desenvolvimento</h2>
            <p className="text-sm">Este módulo está sendo refatorado para o novo padrão de design.</p>
          </div>
        );
    }
  };

  const todayStr = getTodayStr(currentDateTime);
  const currentMinutes = currentDateTime.getHours() * 60 + currentDateTime.getMinutes();

  const todayAppointments = (Object.values(appointments || {}) as Appointment[])
    .filter(app => app && app.date === todayStr)
    .map(app => {
      const appMinutes = getMinutesFromMidnight(app.time);
      const diff = appMinutes - currentMinutes;
      
      let urgency: 'critical' | 'warning' | 'info' | 'past' = 'info';
      let urgencyScore = 1;

      if (diff < -15) {
        urgency = 'past';
        urgencyScore = 0;
      } else if (diff >= -15 && diff <= 0) {
        urgency = 'critical';
        urgencyScore = 3;
      } else if (diff > 0 && diff <= 30) {
        urgency = 'critical';
        urgencyScore = 3;
      } else if (diff > 30 && diff <= 120) {
        urgency = 'warning';
        urgencyScore = 2;
      } else {
        urgency = 'info';
        urgencyScore = 1;
      }

      return {
        ...app,
        diff,
        urgency,
        urgencyScore
      };
    })
    .sort((a, b) => {
      if (a.urgencyScore !== b.urgencyScore) {
        return b.urgencyScore - a.urgencyScore;
      }
      return a.time.localeCompare(b.time);
    });

  const activeTodayApps = todayAppointments.filter(app => app.urgency !== 'past');
  const maxUrgencyApp = activeTodayApps[0];
  const maxUrgencyScore = maxUrgencyApp ? maxUrgencyApp.urgencyScore : 0;

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = passwordInput.trim().toLowerCase();
    if (clean === '#trescafe2027' || clean === '#trescafe' || clean === 'trescafe' || clean === 'admin') {
      setShowPasswordModal(false);
      setPasswordInput('');
      setPasswordError(false);
      setShowRestrictedPagesModal(true);
    } else {
      setPasswordError(true);
    }
  };

  const renderActiveModuleContent = () => {
    const isAgenteDeRisco = currentUser?.role === 'agente_de_risco' || currentUser?.role === 'funcionario';
    const isAdminOnlyTab = activeTab === 'settings' || activeTab === 'cadastro' || activeTab === 'historico';
    const isUnauthorized =
      (!isCurrentUserAdmin && isAdminOnlyTab) ||
      (isAgenteDeRisco &&
        activeTab !== 'menu' &&
        currentUser?.allowedPages &&
        !currentUser.allowedPages.includes(activeTab));

    if (isUnauthorized) {
      return (
        <div className="min-h-full bg-[#F5F0E6] text-[#25231F] p-8 flex items-center justify-center select-none font-sans">
          <div className="max-w-md w-full bg-[#FFFCF6] border border-[#E6D2A3] rounded-3xl p-8 shadow-sm text-center flex flex-col items-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 border border-amber-300 text-[#8C6D28] flex items-center justify-center mb-4 shadow-xs">
              <Lock size={32} />
            </div>
            <h2 className="text-lg font-black text-[#25231F] uppercase mb-2">Acesso Restrito ao Agente de Risco</h2>
            <p className="text-xs text-[#77736B] leading-relaxed mb-6 font-mono">
              O Administrador não autorizou este módulo para visualização no seu perfil de Agente de Risco. Entre em contato com a gestão para solicitar liberação.
            </p>
            <button
              onClick={() => setActiveTab('menu')}
              className="px-5 py-2.5 rounded-xl bg-[#292820] text-[#FAF7F0] text-xs font-bold uppercase tracking-wider hover:bg-black transition-colors cursor-pointer border border-[#D9C39B]"
            >
              Voltar ao Início
            </button>
          </div>
        </div>
      );
    }

    switch (activeTab) {
      case 'checklist':
        return (
          <Checklist
            onNavigate={(tab) => setActiveTab(tab as Tab)}
            onLogout={handleLogout}
            onOpenSettings={isCurrentUserAdmin ? () => setActiveTab('settings') : undefined}
            pageVisibility={pageVisibility}
          />
        );
      case 'averbacao':
        return <Averbacao view={averbacaoView} onBack={() => setActiveTab('menu')} />;
      case 'sm_creator':
        return <SMCreator view={smCreatorView} onBack={() => setActiveTab('menu')} />;
      case 'controle':
        return <Controle onBack={() => setActiveTab('menu')} />;
      case 'escala':
        return <Escala onBack={() => setActiveTab('menu')} />;
      case 'disponibilidade':
        return <Disponibilidade onBack={() => setActiveTab('menu')} />;
      case 'rotas':
        return <Rotas onBack={() => setActiveTab('menu')} />;
      case 'ordem_servico':
        return <OrdemServico onBack={() => setActiveTab('menu')} />;
      case 'cobrancas':
        return <Cobrancas onBack={() => setActiveTab('menu')} />;
      case 'lista_emails':
        return <ListaEmails onBack={() => setActiveTab('menu')} />;
      case 'historico':
        return <ConfiguracoesPaginasView initialTab="historico" onBack={() => setActiveTab('menu')} onOpenCadastro={() => setActiveTab('cadastro')} currentUser={currentUser} />;
      case 'settings':
        return <ConfiguracoesPaginasView initialTab="paginas" onBack={() => setActiveTab('menu')} onOpenCadastro={() => setActiveTab('cadastro')} currentUser={currentUser} />;
      case 'cadastro':
        return <ConfiguracoesPaginasView initialTab="cadastro" onBack={() => setActiveTab('menu')} onOpenCadastro={() => setActiveTab('cadastro')} currentUser={currentUser} />;
      default:
        return null;
    }
  };

  const handleLogout = () => {
    if (currentUser) {
      const delta = Date.now() - lastAccessHeartbeatRef.current;
      lastAccessHeartbeatRef.current = Date.now();
      heartbeatUserOnlineTime(currentUser, delta, false);
    }
    sessionStartedRecordedRef.current = false;
    signOut(auth).catch(() => {});
    clearStoredAuthSession();
    setCurrentUser(null);
    setIsAuthenticated(false);
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    const checkPeriodicReauth = () => {
      if (isAuthSessionExpired()) {
        handleLogout();
      }
    };
    const interval = setInterval(checkPeriodicReauth, 15 * 60 * 1000);
    const onVisChange = () => {
      if (document.visibilityState === 'visible') {
        checkPeriodicReauth();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [isAuthenticated, currentUser]);

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#FAF8F4] text-[#181818] font-sans select-none">
        <div className="rounded-[24px] border border-[#DFBD69] bg-white px-7 py-5 shadow-[0_14px_40px_rgba(166,124,30,0.16)] flex items-center gap-3.5">
          <div className="w-5 h-5 rounded-full border-2 border-[#B8861B] border-t-transparent animate-spin" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#5A4A24]">
            Verificando sessão autorizada...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen onLoginSuccess={(user) => {
      lastAccessHeartbeatRef.current = Date.now();
      sessionStartedRecordedRef.current = true;
      recordUserSessionStart(user);
      setIsAuthenticated(true);
      setCurrentUser(user);
    }} />;
  }

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as Tab)}
      onOpenSettings={isCurrentUserAdmin ? () => setActiveTab('settings') : undefined}
      onLogout={handleLogout}
      showRotasPage={Boolean(pageVisibility['rotas'])}
      onOpenWallpaper={() => setShowWallpaperModal(prev => !prev)}
      isWallpaperOpen={showWallpaperModal}
      pageVisibility={pageVisibility}
      availablePages={availablePages}
      currentUser={currentUser}
    >
      <div 
        className={cn(
          "w-full h-full relative",
          activeTab === 'menu'
            ? "bg-[#070c14] overflow-hidden"
            : activeTab === 'sm_creator'
              ? "bg-[#FDF8EE] overflow-y-auto"
              : activeTab === 'averbacao'
                ? "bg-[#FAF6EF] overflow-y-auto"
                : activeTab === 'ordem_servico' || activeTab === 'lista_emails' || activeTab === 'cobrancas' || activeTab === 'settings' || activeTab === 'cadastro' || activeTab === 'historico'
                  ? "bg-[#F9F8F6] overflow-y-auto"
                  : "overflow-y-auto"
        )}
        style={
          activeTab === 'menu' || activeTab === 'sm_creator' || activeTab === 'averbacao' || activeTab === 'lista_emails' || activeTab === 'ordem_servico' || activeTab === 'cobrancas' || activeTab === 'settings' || activeTab === 'cadastro' || activeTab === 'historico'
            ? {}
            : {
                backgroundImage: `linear-gradient(rgba(8, 10, 12, 0.82), rgba(8, 10, 12, 0.88)), url(${backgroundImages[activeTab] || backgroundImages.menu})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                backgroundAttachment: 'fixed'
              }
        }
      >
        {activeTab === 'menu' ? (
          <MainDashboard onNavigate={(id) => setActiveTab(id as Tab)} />
        ) : (
          <div
            key={`${activeTab}-${undoRefreshNonce}`}
            className={cn(
              "internal-pages-wrapper w-full min-h-full flex flex-col",
              activeTab === 'sm_creator' && "bg-[#FDF8EE]",
              activeTab === 'averbacao' && "bg-[#FAF6EF]",
              (activeTab === 'ordem_servico' || activeTab === 'lista_emails' || activeTab === 'settings' || activeTab === 'cadastro' || activeTab === 'historico') && "bg-[#F9F8F6]",
              activeTab === 'cobrancas' && "bg-[#F4F5F7]"
            )}
          >
            {renderActiveModuleContent()}
          </div>
        )}
      </div>

      {/* Global silent Ctrl+Z Undo feedback toast (no button) */}
      <AnimatePresence>
        {undoToastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="fixed bottom-5 right-5 z-[9999] pointer-events-none px-4 py-2.5 rounded-xl bg-[#1E1D1A]/95 text-[#FAF7F0] border border-[#DFC078]/60 shadow-xl text-xs font-bold tracking-wide flex items-center gap-2"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>{undoToastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full screen 360° 4K immersive wallpaper view occupying entire screen */}
      {showWallpaperModal && (
        <Wallpaper360Viewer
          imageUrl={backgroundImages[activeTab] || backgroundImages.menu}
          onClose={() => setShowWallpaperModal(false)}
        />
      )}

      {/* Mandatory First-Login Password Change Modal */}
      {currentUser && currentUser.mustChangePassword && (
        <ChangePasswordModal
          currentUser={currentUser}
          onPasswordChanged={() => {
            setCurrentUser(prev => prev ? { ...prev, mustChangePassword: false } : null);
          }}
          onLogout={handleLogout}
        />
      )}

      {/* Global Password Modal Overlay - 3D Cyber Security Clearance Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-[#080a0c]/90 backdrop-blur-xl z-[999] flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-md bg-[#131619] rounded-3xl p-6 sm:p-8 relative border border-[rgba(201,151,62,0.3)] text-white shadow-[0_32px_64px_rgba(0,0,0,0.85)]"
          >
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#e5c27a] via-[#c9973e] to-[#b77a25] flex items-center justify-center mb-4 border border-[#fff5db]/40 text-[#080a0c] shadow-[0_0_25px_rgba(201,151,62,0.35)]">
                <Lock size={26} className="stroke-[2.5]" />
              </div>
              
              <h3 className="text-xl font-black uppercase tracking-tight text-white font-sans mb-1">
                Acesso de Segurança Restrito
              </h3>

              <p className="text-xs text-[#a8a39a] max-w-xs mb-6 leading-relaxed font-sans">
                Insira a chave mestra de administrador para gerenciar as páginas e visibilidade operacional.
              </p>

              <form onSubmit={handlePasswordSubmit} className="w-full">
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setPasswordError(false);
                  }}
                  placeholder="••••••••••••"
                  className={cn(
                    "w-full bg-[#171a1c] text-white placeholder-stone-500 border rounded-xl px-4 py-3 text-center font-mono tracking-widest text-lg focus:outline-none transition-all shadow-inner",
                    passwordError 
                      ? "border-red-500 text-red-500 focus:ring-2 focus:ring-red-500" 
                      : "border-[rgba(201,151,62,0.25)] focus:border-[#e5c27a] focus:ring-1 focus:ring-[#e5c27a]"
                  )}
                  autoFocus
                />
                
                {passwordError && (
                  <p className="text-red-400 text-xs font-mono font-bold mt-2 animate-pulse">
                    ⚠️ Chave Incorreta! Tente novamente.
                  </p>
                )}

                <div className="flex gap-3 mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPasswordModal(false);
                      setPasswordInput('');
                      setPasswordError(false);
                    }}
                    className="flex-1 py-3 px-4 rounded-xl bg-[#171a1c] hover:bg-[#232628] text-[#d8d3c8] font-bold uppercase text-xs tracking-wider transition-colors border border-[rgba(201,151,62,0.2)] cursor-pointer font-sans"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-[#e5c27a] via-[#c9973e] to-[#b77a25] hover:brightness-110 text-[#080a0c] font-black uppercase text-xs tracking-wider shadow-lg transition-all cursor-pointer font-sans"
                  >
                    Autorizar
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      )}

      {/* Global Restricted Pages Suggestion & Configuration Modal */}
      <RestrictedPagesModal
        isOpen={showRestrictedPagesModal}
        onClose={() => setShowRestrictedPagesModal(false)}
        currentVisibility={pageVisibility}
        onSave={(newVisibility, updatedPages) => {
          setPageVisibility(newVisibility);
          setAvailablePages(updatedPages);
        }}
      />
    </AppShell>
  );
}