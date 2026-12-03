import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import type { Profile } from '../../../api/profiles';
import { ToastProvider } from '../../../components/Toast';
import { EXERCISES, TEMPLATES } from '../../../lib/training';

const m = vi.hoisted(() => ({
  listAllSessions: vi.fn(),
  listSetsForSession: vi.fn(),
  lastSetsForExercise: vi.fn(),
  saveSet: vi.fn(),
  saveSession: vi.fn(),
  deleteSet: vi.fn(),
  getActiveProgram: vi.fn(),
  listExercises: vi.fn(),
  listSuggestions: vi.fn(),
  listAcceptedChanges: vi.fn(),
  listAllSets: vi.fn(),
  respondSuggestion: vi.fn(),
  saveSuggestion: vi.fn(),
}));
vi.mock('../../../api/workouts', () => ({
  listAllSessions: m.listAllSessions,
  listSetsForSession: m.listSetsForSession,
  lastSetsForExercise: m.lastSetsForExercise,
  saveSet: m.saveSet,
  saveSession: m.saveSession,
  deleteSet: m.deleteSet,
  listAllSets: m.listAllSets,
}));
vi.mock('../../../api/programs', () => ({
  getActiveProgram: m.getActiveProgram,
  startProgram: vi.fn(),
  endProgram: vi.fn(),
}));
vi.mock('../../../api/exercises', () => ({ listExercises: m.listExercises }));
vi.mock('../../../api/trainingSuggestions', () => ({
  listSuggestions: m.listSuggestions,
  listAcceptedChanges: m.listAcceptedChanges,
  respondSuggestion: m.respondSuggestion,
  saveSuggestion: m.saveSuggestion,
}));
vi.mock('../../../hooks/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'u' } } }),
}));
vi.mock('../../../hooks/useProfile', () => ({
  useProfile: () => ({
    data: { timezone: 'Asia/Kolkata', physique_goal: 'general' } as Profile,
    isPending: false,
  }),
}));

import { nextDayIndex, programWeek } from '../../../hooks/useProgram';
import type { WorkoutSession } from '../../../api/workouts';
import WorkoutLogger from '../WorkoutLogger';

const DAY = TEMPLATES.full_body_3.days[0];
const SESSION = {
  id: 's1',
  program_id: 'p1',
  date: '2026-01-10',
  day_key: 'fb_a',
  deload: false,
  finished_at: null,
  deleted_at: null,
};
const setRow = (exercise_id: string, kg: number, reps: number, i: number, session_id = 'old') => ({
  id: `${exercise_id}-${i}`,
  session_id,
  exercise_id,
  set_index: i,
  kg,
  reps,
  warmup: false,
});

function renderLogger() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/training/workout/s1']}>
          <Routes>
            <Route path="/training/workout/:sessionId" element={<WorkoutLogger />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const card = (name: string) => screen.getByRole('group', { name });

describe('WorkoutLogger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.listAllSessions.mockResolvedValue({
      data: [
        SESSION,
        { ...SESSION, id: 'old', date: '2026-01-07', finished_at: '2026-01-07T10:00:00Z' },
      ],
      error: null,
    });
    m.listSetsForSession.mockResolvedValue({ data: [], error: null });
    m.getActiveProgram.mockResolvedValue({
      data: { id: 'p1', template_id: 'full_body_3', start_date: '2026-01-05', active: true },
      error: null,
    });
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
    m.listSuggestions.mockResolvedValue({ data: [], error: null });
    m.listAcceptedChanges.mockResolvedValue({ data: [], error: null });
    m.listAllSets.mockResolvedValue({ data: [], error: null });
    m.lastSetsForExercise.mockResolvedValue({ data: [], error: null });
    m.saveSet.mockImplementation((row: Record<string, unknown>) =>
      Promise.resolve({ data: { ...row, deleted_at: null }, error: null }),
    );
  });

  it('shows the safety copy word for word, the footer and "First time"', async () => {
    renderLogger();
    expect(await screen.findByText('Stop if you feel pain or dizziness.')).toBeInTheDocument();
    expect(
      screen.getByText('Stop each set when you could do 1–3 more good reps.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Not medical advice.')).toBeInTheDocument();
    expect(within(card('Barbell back squat')).getByText('First time')).toBeInTheDocument();
  });

  it('prefills kg: accepted load_up > last session > start load; machine stays empty', async () => {
    m.listSuggestions.mockResolvedValue({
      data: [
        {
          id: 'g1',
          kind: 'load_up',
          status: 'accepted',
          exercise_id: 'barbell_back_squat',
          from_kg: 40,
          to_kg: 42.5,
        },
        // dismissed suggestions never change the prefill
        {
          id: 'g2',
          kind: 'load_up',
          status: 'dismissed',
          exercise_id: 'barbell_bench_press',
          from_kg: 30,
          to_kg: 32.5,
        },
      ],
      error: null,
    });
    m.lastSetsForExercise.mockImplementation((_u: string, id: string) =>
      Promise.resolve({
        data:
          id === 'barbell_back_squat'
            ? [setRow(id, 40, 12, 1), setRow(id, 40, 12, 2)]
            : id === 'barbell_bench_press'
              ? [setRow(id, 30, 12, 1), setRow(id, 30, 11, 2)]
              : [],
        error: null,
      }),
    );
    renderLogger();
    await screen.findByText('Barbell back squat');
    const squat = within(card('Barbell back squat')).getAllByLabelText(/^kg, set/);
    expect(squat.map((i) => (i as HTMLInputElement).value)).toEqual(['42.5', '42.5', '42.5']);
    const bench = within(card('Barbell bench press')).getAllByLabelText(/^kg, set/);
    expect((bench[0] as HTMLInputElement).value).toBe('30');
    const row = within(card('Barbell row')).getAllByLabelText(/^kg, set/);
    expect((row[0] as HTMLInputElement).value).toBe('20');
    const curl = within(card('Leg curl')).getAllByLabelText(/^kg, set/);
    expect((curl[0] as HTMLInputElement).value).toBe('');
    const raise = within(card('Dumbbell lateral raise')).getAllByLabelText(/^kg per hand, set/);
    expect((raise[0] as HTMLInputElement).value).toBe('5');
  });

  it('shows the last session text with the date', async () => {
    m.lastSetsForExercise.mockImplementation((_u: string, id: string) =>
      Promise.resolve({
        data:
          id === 'barbell_back_squat'
            ? [setRow(id, 60, 12, 1), setRow(id, 60, 12, 2), setRow(id, 60, 11, 3)]
            : [],
        error: null,
      }),
    );
    renderLogger();
    expect(await screen.findByText('Last time: 60 kg × 12, 12, 11 (7 Jan)')).toBeInTheDocument();
  });

  it('a deload session shows deloadSets and the Deload week label', async () => {
    m.listAllSessions.mockResolvedValue({ data: [{ ...SESSION, deload: true }], error: null });
    renderLogger();
    await screen.findByText('Barbell back squat');
    // 3 sets -> max(1, floor(3 x 0.6)) = 1
    expect(within(card('Barbell back squat')).getAllByLabelText(/^kg, set/)).toHaveLength(1);
    expect(within(card('Barbell back squat')).getByText('Deload week')).toBeInTheDocument();
    expect(within(card('Barbell back squat')).getByText(/Target: 1 × 8–12/)).toBeInTheDocument();
  });

  it('a normal session shows the template set count and no deload label', async () => {
    renderLogger();
    await screen.findByText('Barbell back squat');
    expect(within(card('Barbell back squat')).getAllByLabelText(/^kg, set/)).toHaveLength(3);
    expect(screen.queryByText('Deload week')).toBeNull();
  });

  it('bodyweight exercise hides the kg input', async () => {
    renderLogger();
    await screen.findByText('Plank');
    const plank = card('Plank');
    expect(within(plank).queryAllByLabelText(/^kg/)).toHaveLength(0);
    expect(within(plank).getAllByText('Bodyweight').length).toBeGreaterThan(0);
  });

  it('Done saves the set at once and starts the rest timer with the slot rest', async () => {
    renderLogger();
    await screen.findByText('Barbell back squat');
    const squat = card('Barbell back squat');
    await userEvent.click(within(squat).getByRole('button', { name: 'Done, set 1' }));
    expect(m.saveSet).toHaveBeenCalledTimes(1);
    expect(m.saveSet).toHaveBeenCalledWith(
      expect.objectContaining({
        session_id: 's1',
        exercise_id: 'barbell_back_squat',
        set_index: 1,
        kg: 20,
        reps: DAY?.slots[0]?.repMin,
        warmup: false,
      }),
    );
    expect(await screen.findByRole('timer')).toBeInTheDocument();
    expect(within(screen.getByRole('timer')).getByText(/^(2:00|1:59)$/)).toBeInTheDocument();
  });

  it('Done stays disabled for a machine lift until the kg is typed', async () => {
    renderLogger();
    await screen.findByText('Leg curl');
    const curl = card('Leg curl');
    const done = within(curl).getByRole('button', { name: 'Done, set 1' });
    expect(done).toBeDisabled();
    await userEvent.type(within(curl).getByLabelText('kg, set 1'), '25');
    expect(done).toBeEnabled();
  });
});

describe('program helpers', () => {
  it('programWeek counts user-local Monday weeks from the start week', () => {
    expect(programWeek('2026-01-07', '2026-01-07')).toBe(1);
    expect(programWeek('2026-01-07', '2026-01-11')).toBe(1);
    expect(programWeek('2026-01-07', '2026-01-12')).toBe(2);
    expect(programWeek('2026-01-05', '2026-02-09')).toBe(6);
  });

  it('nextDayIndex follows the last finished day and wraps', () => {
    const t = TEMPLATES.full_body_3;
    const fin = (day_key: string, finished_at: string) =>
      ({ day_key, finished_at }) as WorkoutSession;
    expect(nextDayIndex(t, [])).toBe(0);
    expect(nextDayIndex(t, [fin('fb_a', '2026-01-05T10:00:00Z')])).toBe(1);
    expect(
      nextDayIndex(t, [fin('fb_b', '2026-01-07T10:00:00Z'), fin('fb_a', '2026-01-05T10:00:00Z')]),
    ).toBe(2);
    expect(nextDayIndex(t, [fin('fb_c', '2026-01-09T10:00:00Z')])).toBe(0);
    expect(nextDayIndex(t, [fin('gone', '2026-01-09T10:00:00Z')])).toBe(0);
  });
});
