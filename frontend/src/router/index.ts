import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/auth.store';
import type { UserRole } from '@/types/credit';

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean;
    roles?: UserRole[];
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/simulador',
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/modules/auth/LoginView.vue'),
    meta: { public: true },
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/modules/auth/RegisterView.vue'),
    meta: { public: true },
  },
  {
    path: '/simulador',
    name: 'simulator',
    component: () => import('@/modules/client/SimulatorView.vue'),
    meta: { public: true },
  },
  {
    path: '/cliente',
    name: 'client-requests',
    component: () => import('@/modules/client/MyRequestsView.vue'),
    meta: { roles: ['CLIENTE'] },
  },
  {
    path: '/cliente/solicitar',
    name: 'client-new-request',
    component: () => import('@/modules/client/NewRequestView.vue'),
    meta: { roles: ['CLIENTE'] },
  },
  {
    path: '/cliente/solicitacoes/:id',
    name: 'client-request-detail',
    component: () => import('@/modules/client/ClientRequestDetailView.vue'),
    meta: { roles: ['CLIENTE'] },
  },
  {
    path: '/analista/dashboard',
    name: 'analyst-dashboard',
    component: () => import('@/modules/analyst/AnalystDashboardView.vue'),
    meta: { roles: ['ANALISTA'] },
  },
  {
    path: '/analista/solicitacoes',
    name: 'analyst-queue',
    component: () => import('@/modules/analyst/AnalystQueueView.vue'),
    meta: { roles: ['ANALISTA'] },
  },
  {
    path: '/analista/solicitacoes/:id',
    name: 'analyst-request-detail',
    component: () => import('@/modules/analyst/AnalystRequestDetailView.vue'),
    meta: { roles: ['ANALISTA'] },
  },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach(async (to) => {
  const authStore = useAuthStore();

  if (!authStore.initialized) {
    await authStore.loadCurrentUser();
  }

  if (authStore.isAuthenticated && (to.path === '/login' || to.path === '/register')) {
    return authStore.isAnalyst ? '/analista/dashboard' : '/cliente';
  }

  if (!to.meta.public && !authStore.isAuthenticated) {
    return '/login';
  }

  if (to.meta.roles && authStore.user) {
    if (!to.meta.roles.includes(authStore.user.role)) {
      return authStore.isAnalyst ? '/analista/dashboard' : '/cliente';
    }
  }

  return true;
});
