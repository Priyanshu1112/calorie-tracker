import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import type { Profile } from '../../../api/profiles';
import { EXERCISES } from '../../../lib/training';

const m = vi.hoisted(() => ({
  listAllSessions: vi.fn(),
  listAllSets: vi.fn(),
  listExercises: vi.fn(),
  listMeasurements: vi.fn(),
}));
vi.mock('../../../api/workouts', () => ({
  listAllSessions: m.listAllSessions,
  listAllSets: m.listAllSets,
}));
vi.mock('../../../api/exercises', () => ({ listExercises: m.listExercises }));
vi.mock('../../../api/measurements', () => ({ listMeasurements: m.listMeasurements }));
vi.mock('../../../api/programs', () => ({}));
vi.mock('../../../api/trainingSuggestions', () => ({}));
vi.mock('../../../hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'u' } } }),
}));
vi.mock('../../../hooks/useProfile', () => ({
  useProfile: () => ({
    data: { timezone: 'Asia/Kolkata' } as Profile,
    isPending: false,
  }),
}));

import Progress, { measurementChange } from '../Progress';

const meas = (date: string, p: Record<string, number | null>) => ({
  id: date,
  date,
  waist_cm: null,
  chest_cm: null,
  arm_cm: null,
  shoulder_cm: null,
  ...p,
});

function setup() {
  m.listExercises.mockResolvedValue({
    data: EXERCISES.map((e) => ({
      id: e.id,
      name: e.name,
      primary_muscles: e.primary,
      secondary_muscles: e.secondary,
      equipment: e.equipment,
      kind: e.kind,
      harder_id: e.harderId,
      easier_id: e.easierId,
      description: e.description,
      cues: e.cues,
      source: e.source,
    })),
    error: null,
  });
  m.listAllSessions.mockResolvedValue({
    data: [
      { id: 's1', date: '2026-01-07', finished_at: '2026-01-07T10:00:00Z', deleted_at: null },
      { id: 's2', date: '2026-01-14', finished_at: null, deleted_at: null },
    ],
    error: null,
  });
  m.listAllSets.mockResolvedValue({
    data: [
      {
        id: 'a',
        session_id: 's1',
        exercise_id: 'barbell_bench_press',
        set_index: 1,
        kg: 60,
        reps: 8,
        warmup: false,
      },
      {
        id: 'b',
        session_id: 's1',
        exercise_id: 'push_up',
        set_index: 1,
        kg: 0,
        reps: 15,
        warmup: false,
      },
      // unfinished session: ignored
      {
        id: 'c',
        session_id: 's2',
        exercise_id: 'barbell_bench_press',
        set_index: 1,
        kg: 100,
        reps: 5,
        warmup: false,
      },
    ],
    error: null,
  });
  m.listMeasurements.mockResolvedValue({
    data: [
      meas('2026-01-01', { waist_cm: 82, arm_cm: 31 }),
      meas('2026-02-01', { waist_cm: 80.5 }),
    ],
    error: null,
  });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Progress />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Progress page', () => {
  it('shows Epley 76 kg for a 60 x 8 set, heaviest, date and the formula note', async () => {
    setup();
    const bench = await screen.findByRole('group', { name: 'Barbell bench press' });
    expect(within(bench).getByText(/Best estimated 1-rep max: 76 kg/)).toBeInTheDocument();
    expect(within(bench).getByText(/Heaviest: 60 kg/)).toBeInTheDocument();
    expect(within(bench).getAllByText('(7 Jan)')).toHaveLength(2);
    expect(screen.getByText(/Epley formula, a guess not a test/)).toBeInTheDocument();
    expect(screen.queryByText(/100 kg/)).not.toBeInTheDocument();
  });

  it('bodyweight exercises show most reps', async () => {
    setup();
    const push = await screen.findByRole('group', { name: 'Push-up' });
    expect(within(push).getByText(/Most reps: 15/)).toBeInTheDocument();
  });

  it('measurements: latest value, change since first entry, add link', async () => {
    setup();
    expect(await screen.findByText('80.5 cm')).toBeInTheDocument();
    expect(screen.getByText('(−1.5 cm since first entry)')).toBeInTheDocument();
    expect(screen.getByText('(first entry)')).toBeInTheDocument();
    expect(screen.getAllByText('not logged yet')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Add measurements' })).toHaveAttribute(
      'href',
      '/weight',
    );
  });
});

describe('measurementChange', () => {
  it('null when never logged; null change for one entry; 1 decimal', () => {
    expect(measurementChange([], 'waist_cm')).toBeNull();
    expect(measurementChange([meas('a', { waist_cm: 80 }) as never], 'waist_cm')).toEqual({
      latest: 80,
      change: null,
    });
    expect(
      measurementChange(
        [meas('a', { arm_cm: 31 }), meas('b', { arm_cm: 31.34 })] as never,
        'arm_cm',
      ),
    ).toEqual({ latest: 31.34, change: 0.3 });
  });
});
