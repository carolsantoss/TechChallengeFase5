import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import HistoryTimeline from '@/components/HistoryTimeline.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import SimulatorView from '@/modules/client/SimulatorView.vue';
import { creditService } from '@/services/credit.service';
import { STATUS_LABELS, type CreditStatus } from '@/types/credit';

describe('Client Portal Components', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('renders StatusBadge for all 7 credit statuses', () => {
    const statuses: CreditStatus[] = [
      'SOLICITADA',
      'EM_ANALISE',
      'PENDENTE_DOCUMENTACAO',
      'APROVADA',
      'REPROVADA',
      'CONTRATADA',
      'CANCELADA',
    ];

    for (const status of statuses) {
      const wrapper = mount(StatusBadge, { props: { status } });
      expect(wrapper.text()).toContain(STATUS_LABELS[status]);
    }
  });

  it('renders HistoryTimeline entries with previous/new status, actor and observation', () => {
    const wrapper = mount(HistoryTimeline, {
      props: {
        history: [
          {
            id: 'h1',
            previousStatus: null,
            newStatus: 'SOLICITADA',
            changedById: 'u1',
            changedByLabel: 'Maria Silva',
            observation: 'Solicitação criada',
            changedAt: '2026-12-10T12:00:00.000Z',
          },
          {
            id: 'h2',
            previousStatus: 'SOLICITADA',
            newStatus: 'APROVADA',
            changedById: 'a1',
            changedByLabel: 'Carlos Analista',
            observation: 'Aprovado dentro do limite',
            changedAt: '2026-12-11T15:30:00.000Z',
          },
        ],
      },
    });

    expect(wrapper.text()).toContain('Maria Silva');
    expect(wrapper.text()).toContain('Solicitação criada');
    expect(wrapper.text()).toContain('Carlos Analista');
    expect(wrapper.text()).toContain('Aprovada');
  });

  it('simulates credit and displays >30% income commitment alert banner', async () => {
    vi.spyOn(creditService, 'simulate').mockResolvedValue({
      modality: 'EMPRESTIMO_PESSOAL',
      requestedAmountCents: 1_000_000,
      installments: 12,
      monthlyIncomeCents: 250_000,
      monthlyInterestRate: 0.02,
      installmentCents: 94_560,
      totalCostCents: 1_134_720,
      totalInterestCents: 134_720,
      incomeCommitmentRatio: 0.3782,
      incomeCommitmentAlert: true,
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/simulador', component: SimulatorView },
        { path: '/login', component: { template: '<div />' } },
        { path: '/register', component: { template: '<div />' } },
      ],
    });
    await router.push('/simulador');
    await router.isReady();

    const wrapper = mount(SimulatorView, {
      global: { plugins: [router] },
    });

    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(wrapper.text()).toContain('945,60');
    expect(wrapper.text()).toContain('Comprometimento acima de 30%');
    expect(wrapper.text()).toContain('37,82%');
    expect(wrapper.text()).toContain('Solicitar este crédito');
  });
});
