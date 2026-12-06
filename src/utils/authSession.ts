import { rtdb } from '../firebase';
import { ref, get } from 'firebase/database';

export const AUTH_TIMESTAMP_KEY = 'logged_user_auth_at';
export const LOGIN_IN_PROGRESS_KEY = 'pgr_login_in_progress';
// Exige nova autenticação Google periodicamente (a cada 7 dias)
export const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const ROOT_ADMIN_EMAILS = [
  'panenosistemab13@gmail.com',
  'jefferson@3coracoes.com.br'
];

const DEFAULT_AGENT_FALLBACK = [
  'checklist',
  'averbacao',
  'sm_creator',
  'controle',
  'disponibilidade',
  'escala',
  'lista_emails',
  'historico'
];

const REMOVED_PAGE_IDS = new Set([
  'lancamento',
  'presence',
  'calendario',
  'agente_de_risco',
  'operacao'
]);

export interface AuthenticatedAppUser {
  email: string;
  name: string;
  role: string;
  roleLabel?: string;
  allowedPages?: string[];
  mustChangePassword?: boolean;
}

export function normalizeUsersList(val: any): any[] {
  if (Array.isArray(val)) return val.filter((u) => u && typeof u === 'object');
  if (val && typeof val === 'object') {
    return Object.values(val).filter((u) => u && typeof u === 'object');
  }
  return [];
}

export function clearStoredAuthSession() {
  try {
    localStorage.removeItem('logged_user');
    localStorage.removeItem('user_email');
    localStorage.removeItem(AUTH_TIMESTAMP_KEY);
  } catch {
    // ignore storage errors
  }
}

export function saveStoredAuthSession(userData: AuthenticatedAppUser, refreshAuthTimestamp = false) {
  try {
    localStorage.setItem('logged_user', JSON.stringify(userData));
    localStorage.setItem('user_email', userData.email);
    if (refreshAuthTimestamp) {
      localStorage.setItem(AUTH_TIMESTAMP_KEY, String(Date.now()));
    }
  } catch {
    // ignore storage errors
  }
}

export function isAuthSessionExpired(): boolean {
  try {
    const rawTs = localStorage.getItem(AUTH_TIMESTAMP_KEY);
    const authAt = Number(rawTs);
    if (!Number.isFinite(authAt) || authAt <= 0) {
      return true;
    }
    return Date.now() - authAt >= SESSION_MAX_AGE_MS;
  } catch {
    return true;
  }
}

export async function fetchRegisteredUsersList(fallbackList: any[] = []): Promise<any[]> {
  try {
    const liveSnap = await Promise.race([
      get(ref(rtdb, 'app_users')),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000))
    ]);
    if (liveSnap && typeof (liveSnap as any).val === 'function') {
      const liveNormalized = normalizeUsersList((liveSnap as any).val());
      if (liveNormalized.length > 0) {
        try {
          localStorage.setItem('app_users', JSON.stringify(liveNormalized));
        } catch {}
        return liveNormalized;
      }
    }
  } catch {
    // Fallback para cache local
  }

  if (fallbackList.length > 0) {
    return fallbackList;
  }

  try {
    const saved = localStorage.getItem('app_users');
    if (saved) {
      return normalizeUsersList(JSON.parse(saved));
    }
  } catch {}

  return [];
}

export function resolveAuthorizedUser(
  emailInput: string,
  displayNameInput: string | null | undefined,
  registeredUsersList: any[]
): AuthenticatedAppUser | null {
  const cleanEmail = (emailInput || '').trim().toLowerCase();
  if (!cleanEmail) return null;

  const matchedUser = registeredUsersList.find((u: any) => {
    const uEmail = String(u?.email || '').trim().toLowerCase();
    return uEmail === cleanEmail;
  });

  const isRootAdmin = ROOT_ADMIN_EMAILS.includes(cleanEmail);
  if (!matchedUser && !isRootAdmin) {
    return null;
  }

  const roleStr = matchedUser?.role || (isRootAdmin ? 'Administrador' : 'Agente de Risco');
  const isUserAdmin = roleStr === 'Administrador' || isRootAdmin;

  const resolvedAllowedPages = isUserAdmin
    ? []
    : Array.isArray(matchedUser?.allowedPages)
      ? matchedUser.allowedPages.filter(
          (p: any) => typeof p === 'string' && p.trim().length > 0 && !REMOVED_PAGE_IDS.has(p)
        )
      : matchedUser?.hasCustomPermissions
        ? []
        : DEFAULT_AGENT_FALLBACK;

  const fallbackName = displayNameInput || cleanEmail.split('@')[0] || 'Usuário';

  return {
    email: cleanEmail,
    name: matchedUser?.name || fallbackName,
    role: isUserAdmin ? 'admin' : 'agente_de_risco',
    roleLabel: isUserAdmin ? 'Administrador' : 'Agente de Risco',
    allowedPages: resolvedAllowedPages
  };
}
