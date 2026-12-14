import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import AnalystDashboardView from '@/modules/analyst/AnalystDashboardView.vue';
import AnalystQueueView from '@/modules/analyst/AnalystQueueView.vue';
import { analystService } from '@/services/analyst.service';

vi.mock('vue-chartjs', () => ({
  Bar: { template: '<div data-testid="bar-chart" />' },
  Doughnut: { template: '<div data-testid="doughnut-chart" />' },
}));

function makeTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/analista/solicitacoes', component: AnalystQueueView },
      { path: '/analista/dashboard', component: AnalystDashboardView },
      { path: '/analista/solicitacoes/:id', component: { template: '<div />' } },
      { path: '/login', component: { template: '<div />' } },
    ],
  });
}

describe('Analyst Portal Components', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('renders AnalystQueueView with masked CPF, >30% alert badge, and applies filters', async () => {
    const listSpy = vi.spyOn(analystService, 'listRequests').mockResolvedValue({
      total: 1,
      page: 1,
      limit: 50,
      items: [
        {
          id: 'req-1',
          modality: 'EMPRESTIMO_PESSOAL',
          purpose: 'Reforma',
          requestedAmountCents: 1_000_000,
          installments: 12,
          monthlyIncomeMasked: 'R$ ***,**',
          estimatedInterestRate: 0.029,
          estimatedInstallmentCents: 99_500,
          totalCostCents: 1_194_000,
          incomeCommitmentRatio: 0.35,
          incomeCommitmentAlert: true,
          riskLevel: 'ALTO',
          status: 'EM_ANALISE',
          approvedAt: null,
          expiresAt: null,
          createdAt: '2026-12-10T10:00:00.000Z',
          updatedAt: '2026-12-10T10:00:00.000Z',
          client: {
            id: 'c1',
            name: 'Maria Cliente',
            cpf: '***.982.247-**',
          },
          analyst: {
            id: 'a1',
            name: 'Carlos Analista',
          },
        },
      ],
    });

    const router = makeTestRouter();
    await router.push('/analista/solicitacoes');
    await router.isReady();

    const wrapper = mount(AnalystQueueView, {
      global: { plugins: [router] },
    });
    await flushPromises();

    expect(wrapper.text()).toContain('Maria Cliente');
    expect(wrapper.text()).toContain('***.982.247-**');
    expect(wrapper.text()).toContain('Alerta Renda >30%');

    await wrapper.find('#filter-status').setValue('EM_ANALISE');
    await wrapper.find('#filter-risk').setValue('ALTO');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(listSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: 'EM_ANALISE',
        riskLevel: 'ALTO',
      }),
    );
  });

  it('renders AnalystDashboardView KPI cards and charts', async () => {
    vi.spyOn(analystService, 'getDashboard').mockResolvedValue({
      totalRequestedCents: 5_000_000,
      totalApprovedCents: 3_000_000,
      approvalRatePercent: 75,
      avgAnalysisTimeHours: 4.5,
      countByStatus: {
        SOLICITADA: 1,
        EM_ANALISE: 2,
        PENDENTE_DOCUMENTACAO: 0,
        APROVADA: 2,
        REPROVADA: 1,
        CONTRATADA: 1,
        CANCELADA: 0,
      },
      byModality: [
        {
          modality: 'EMPRESTIMO_PESSOAL',
          count: 4,
          totalRequestedCents: 3_000_000,
          totalApprovedCents: 2_000_000,
        },
      ],
    });

    const router = makeTestRouter();
    await router.push('/analista/dashboard');
    await router.isReady();

    const wrapper = mount(AnalystDashboardView, {
      global: { plugins: [router] },
    });
    await flushPromises();

    expect(wrapper.text()).toContain('50.000,00');
    expect(wrapper.text()).toContain('30.000,00');
    expect(wrapper.text()).toContain('75,0%');
    expect(wrapper.text()).toContain('4,5 h');
    expect(wrapper.find('[data-testid="bar-chart"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="doughnut-chart"]').exists()).toBe(true);
  });
});
