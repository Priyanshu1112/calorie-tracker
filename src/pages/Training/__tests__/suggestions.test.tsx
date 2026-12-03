import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import type { Profile } from '../../../api/profiles';
import { ToastProvider } from '../../../components/Toast';
import { addDays, localToday, weekStartMonday } from '../../../lib/dates';
import { emitPr, onPr } from '../../../lib/prEvents';
import type { PrEvent } from '../../../lib/prEvents';
import { EXERCISES, TEMPLATES } from '../../../lib/training';

const m = vi.hoisted(() => ({
  listAllSessions: vi.fn(),
  listSetsForSession: vi.fn(),
  lastSetsForExercise: vi.fn(),
  listAllSets: vi.fn(),
  saveSet: vi.fn(),
  saveSession: vi.fn(),
  deleteSet: vi.fn(),
  getActiveProgram: vi.fn(),
  listExercises: vi.fn(),
  listSuggestions: vi.fn(),
  listAcceptedChanges: vi.fn(),
  respondSuggestion: vi.fn(),
  saveSuggestion: vi.fn(),
}));
vi.mock('../../../api/workouts', () => ({
  listAllSessions: m.listAllSessions,
  listSetsForSession: m.listSetsForSession,
  lastSetsForExercise: m.lastSetsForExercise,
  listAllSets: m.listAllSets,
  saveSet: m.saveSet,
  saveSession: m.saveSession,
  deleteSet: m.deleteSet,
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

import { applyAccepted } from '../../../hooks/useTrainingSuggestions';
import { prefillKg } from '../../../hooks/useWorkout';
import type { TrainingSuggestion } from '../../../api/trainingSuggestions';
import { ExerciseCard } from '../ExerciseCard';
import TrainingHome from '../TrainingHome';
import WorkoutLogger from '../WorkoutLogger';

function getEx(id: string): (typeof EXERCISES)[number] {
  const found = EXERCISES.find((e) => e.id === id);
  if (!found) throw new Error(`missing exercise ${id}`);
  return found;
}

const TZ = 'Asia/Kolkata';
const today = localToday(TZ);
const weekStart = weekStartMonday(today);
const exRow = (e: (typeof EXERCISES)[number]) => ({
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
});
const sug = (p: Partial<TrainingSuggestion>): TrainingSuggestion =>
  ({
    id: 'g',
    user_id: 'u',
    kind: 'load_up',
    status: 'pending',
    exercise_id: 'barbell_bench_press',
    from_kg: 60,
    to_kg: 62.5,
    to_exercise_id: null,
    week_start: weekStart,
    responded_at: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    deleted_at: null,
    ...p,
  });

function wrap(path: string, route: string, el: JSX.Element) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={route} element={el} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const setRow = (exercise_id: string, kg: number, reps: number, i: number, session_id: string) => ({
  id: `${session_id}-${exercise_id}-${i}`,
  session_id,
  exercise_id,
  set_index: i,
  kg,
  reps,
  warmup: false,
  deleted_at: null,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.getActiveProgram.mockResolvedValue({
    data: {
      id: 'p1',
      template_id: 'full_body_3',
      start_date: addDays(weekStart, -7),
      active: true,
    },
    error: null,
  });
  m.listExercises.mockResolvedValue({ data: EXERCISES.map(exRow), error: null });
  m.listSuggestions.mockResolvedValue({ data: [], error: null });
  m.listAcceptedChanges.mockResolvedValue({ data: [], error: null });
  m.listAllSets.mockResolvedValue({ data: [], error: null });
  m.listAllSessions.mockResolvedValue({ data: [], error: null });
  m.lastSetsForExercise.mockResolvedValue({ data: [], error: null });
  m.listSetsForSession.mockResolvedValue({ data: [], error: null });
  m.saveSuggestion.mockImplementation((row: Record<string, unknown>) =>
    Promise.resolve({ data: row, error: null }),
  );
  m.respondSuggestion.mockImplementation((id: string, status: string) =>
    Promise.resolve({ data: { id, status }, error: null }),
  );
});

describe('progression suggestions on finish', () => {
  const session = {
    id: 's1',
    program_id: 'p1',
    date: today,
    day_key: 'fb_a',
    deload: false,
    finished_at: null,
    deleted_at: null,
  };
  function finishSetup() {
    m.listAllSessions.mockResolvedValue({ data: [session], error: null });
    m.listSetsForSession.mockResolvedValue({
      data: [1, 2, 3].map((i) => setRow('barbell_back_squat', 40, 12, i, 's1')),
      error: null,
    });
    m.saveSession.mockImplementation((row: Record<string, unknown>) =>
      Promise.resolve({ data: row, error: null }),
    );
  }

  it('all sets at the top creates exactly one pending load_up row', async () => {
    finishSetup();
    wrap('/training/workout/s1', '/training/workout/:sessionId', <WorkoutLogger />);
    await userEvent.click(await screen.findByRole('button', { name: 'Finish workout' }));
    await waitFor(() => expect(m.saveSuggestion).toHaveBeenCalledTimes(1));
    expect(m.saveSuggestion).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'load_up',
        exercise_id: 'barbell_back_squat',
        from_kg: 40,
        to_kg: 42.5,
        status: 'pending',
        week_start: weekStart,
      }),
    );
    expect(m.respondSuggestion).not.toHaveBeenCalled(); // never auto-applied
  });

  it('finishing again the same week keeps one row (existing row, or unique-index conflict)', async () => {
    finishSetup();
    m.listSuggestions.mockResolvedValue({
      data: [sug({ exercise_id: 'barbell_back_squat' })],
      error: null,
    });
    wrap('/training/workout/s1', '/training/workout/:sessionId', <WorkoutLogger />);
    await userEvent.click(await screen.findByRole('button', { name: 'Finish workout' }));
    await waitFor(() => expect(m.saveSession).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    expect(m.saveSuggestion).not.toHaveBeenCalled();
  });

  it('a conflict from the unique index is ignored', async () => {
    finishSetup();
    m.saveSuggestion.mockResolvedValue({ data: null, error: { code: '23505', message: 'dup' } });
    wrap('/training/workout/s1', '/training/workout/:sessionId', <WorkoutLogger />);
    await userEvent.click(await screen.findByRole('button', { name: 'Finish workout' }));
    await waitFor(() => expect(m.saveSuggestion).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/Couldn't save/)).not.toBeInTheDocument();
  });

  it('a session below the top of the range creates nothing', async () => {
    finishSetup();
    m.listSetsForSession.mockResolvedValue({
      data: [12, 12, 11].map((r, i) => setRow('barbell_back_squat', 40, r, i + 1, 's1')),
      error: null,
    });
    wrap('/training/workout/s1', '/training/workout/:sessionId', <WorkoutLogger />);
    await userEvent.click(await screen.findByRole('button', { name: 'Finish workout' }));
    await waitFor(() => expect(m.saveSession).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    expect(m.saveSuggestion).not.toHaveBeenCalled();
  });
});

describe('suggestion cards on Training home', () => {
  it('shows the header and the exact load_up text; Accept / Not now only respond on tap', async () => {
    m.listSuggestions.mockResolvedValue({ data: [sug({})], error: null });
    wrap('/training', '/training', <TrainingHome />);
    expect(await screen.findByText('Suggestions only. You decide.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'You hit 12 reps on every set of Barbell bench press at 60 kg. Suggestion: 62.5 kg next time.',
      ),
    ).toBeInTheDocument();
    expect(m.respondSuggestion).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }));
    await waitFor(() => expect(m.respondSuggestion).toHaveBeenCalledWith('g', 'accepted'));
  });

  it('Not now dismisses', async () => {
    m.listSuggestions.mockResolvedValue({ data: [sug({})], error: null });
    wrap('/training', '/training', <TrainingHome />);
    await userEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(m.respondSuggestion).toHaveBeenCalledWith('g', 'dismissed'));
  });

  it('harder_variant and add_set texts', async () => {
    m.listSuggestions.mockResolvedValue({
      data: [
        sug({
          id: 'h',
          kind: 'harder_variant',
          exercise_id: 'push_up',
          to_exercise_id: 'decline_push_up',
        }),
        sug({ id: 'a', kind: 'add_set', exercise_id: 'push_up' }),
      ],
      error: null,
    });
    m.getActiveProgram.mockResolvedValue({
      data: { id: 'p1', template_id: 'home_3', start_date: addDays(weekStart, -7), active: true },
      error: null,
    });
    wrap('/training', '/training', <TrainingHome />);
    expect(
      await screen.findByText(/^Suggestion: add one set of Push-up \(\d sets\)\.$/),
    ).toBeInTheDocument();
    expect(
      screen.getByText('You hit 20 reps on every set of Push-up. Suggestion: try Decline push-up.'),
    ).toBeInTheDocument();
  });

  it('week 6 shows the deload card with the exact text and inserts one pending row', async () => {
    const rows: TrainingSuggestion[] = [];
    m.getActiveProgram.mockResolvedValue({
      data: {
        id: 'p1',
        template_id: 'full_body_3',
        start_date: addDays(weekStart, -35),
        active: true,
      },
      error: null,
    });
    m.listSuggestions.mockImplementation(() => Promise.resolve({ data: [...rows], error: null }));
    m.saveSuggestion.mockImplementation((row: Partial<TrainingSuggestion>) => {
      rows.push(sug({ ...row, id: 'd1' }));
      return Promise.resolve({ data: row, error: null });
    });
    wrap('/training', '/training', <TrainingHome />);
    expect(
      await screen.findByText(
        'Week 6: a lighter week helps you recover. Suggestion: about 40% fewer sets this week, same weights.',
      ),
    ).toBeInTheDocument();
    expect(m.saveSuggestion).toHaveBeenCalledTimes(1);
    expect(m.saveSuggestion).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'deload', status: 'pending', week_start: weekStart }),
    );
  });

  it('no deload in week 2', async () => {
    wrap('/training', '/training', <TrainingHome />);
    await screen.findByText('Week 2');
    await new Promise((r) => setTimeout(r, 50));
    expect(m.saveSuggestion).not.toHaveBeenCalled();
  });

  it('after Accept on a deload, the next session starts with deload = true', async () => {
    m.listSuggestions.mockResolvedValue({
      data: [sug({ kind: 'deload', exercise_id: null, status: 'accepted' })],
      error: null,
    });
    m.saveSession.mockImplementation((row: Record<string, unknown>) =>
      Promise.resolve({ data: { ...row, finished_at: null }, error: null }),
    );
    wrap('/training', '/training', <TrainingHome />);
    await userEvent.click(await screen.findByRole('button', { name: /^Start / }));
    await waitFor(() =>
      expect(m.saveSession).toHaveBeenCalledWith(expect.objectContaining({ deload: true })),
    );
  });
});

describe('accepted suggestions change the plan, dismissed ones do not', () => {
  const bench = getEx('barbell_bench_press');

  it('prefill: accepted load_up gives toKg, dismissed keeps the last kg', () => {
    const last = [{ kg: 60, reps: 12, warmup: false } as never];
    expect(prefillKg(bench, [sug({ status: 'accepted' })], last)).toBe(62.5);
    expect(prefillKg(bench, [sug({ status: 'dismissed' })], last)).toBe(60);
    expect(prefillKg(bench, [sug({ status: 'pending' })], last)).toBe(60);
  });

  it('applyAccepted follows harder_variant and add_set only when accepted', () => {
    const slot = TEMPLATES.home_3.days.flatMap((d) => d.slots)[0];
    if (!slot) throw new Error('no slot');
    const id = slot.exerciseId;
    const rows = [
      sug({
        kind: 'harder_variant',
        exercise_id: id,
        to_exercise_id: 'decline_push_up',
        status: 'accepted',
      }),
      sug({ id: 'b', kind: 'add_set', exercise_id: 'decline_push_up', status: 'accepted' }),
      sug({ id: 'c', kind: 'add_set', exercise_id: id, status: 'dismissed' }),
    ];
    const got = applyAccepted(slot, rows);
    expect(got.exerciseId).toBe('decline_push_up');
    expect(got.sets).toBe(slot.sets + 1);
    expect(applyAccepted(slot, [{ ...rows[0], status: 'pending' } as TrainingSuggestion])).toEqual(
      slot,
    );
  });
});

describe('PR events', () => {
  const bench = getEx('barbell_bench_press');
  const slot = { exerciseId: bench.id, sets: 1, repMin: 8, repMax: 12, restSec: 120 };

  function card(history: { kg: number; reps: number }[]) {
    m.saveSet.mockImplementation((row: Record<string, unknown>) =>
      Promise.resolve({ data: { ...row, deleted_at: null }, error: null }),
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <ExerciseCard
            sessionId="s2"
            slot={slot}
            exercise={bench}
            deload={false}
            savedSets={[]}
            lastSets={[]}
            lastDate={null}
            suggestions={[]}
            history={
              history.length
                ? [
                    {
                      date: '2026-01-01',
                      exerciseId: bench.id,
                      sets: history.map((h) => ({ ...h, warmup: false })),
                    },
                  ]
                : []
            }
            date="2026-01-08"
            onRest={() => undefined}
            onInfo={() => undefined}
          />
        </ToastProvider>
      </QueryClientProvider>,
    );
  }

  it('first ever session emits no PR', async () => {
    const seen: PrEvent[] = [];
    const off = onPr((e) => seen.push(e));
    card([]);
    await userEvent.click(screen.getByRole('button', { name: 'Done, set 1' }));
    await waitFor(() => expect(m.saveSet).toHaveBeenCalled());
    expect(seen).toHaveLength(0);
    expect(screen.queryByText('New PR!')).not.toBeInTheDocument();
    off();
  });

  it('a heavier second session emits exactly one PR and shows the badge', async () => {
    const seen: PrEvent[] = [];
    const off = onPr((e) => seen.push(e));
    card([{ kg: 50, reps: 8 }]);
    const kg = screen.getByLabelText('kg, set 1');
    await userEvent.clear(kg);
    await userEvent.type(kg, '60');
    await userEvent.click(screen.getByRole('button', { name: 'Done, set 1' }));
    expect(await screen.findByText('New PR!')).toBeInTheDocument();
    expect(seen).toEqual([{ exerciseId: bench.id, kind: 'weight' }]);
    off();
  });

  it('onPr unsubscribes', () => {
    const cb = vi.fn();
    const off = onPr(cb);
    off();
    emitPr({ exerciseId: 'x', kind: 'reps' });
    expect(cb).not.toHaveBeenCalled();
  });
});
