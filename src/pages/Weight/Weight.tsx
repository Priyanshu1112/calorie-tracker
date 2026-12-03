import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { EmptyState } from '../../components/EmptyState';
import { Input } from '../../components/Input';
import { OfflineChip } from '../../components/OfflineChip';
import { useToast } from '../../components/Toast';
import type { ChartData } from '../../hooks/useWeights';
import {
  buildChartData,
  formatWeeklyTrend,
  parseKg,
  useSaveWeight,
  useWeights,
  weeklyTrendKg,
} from '../../hooks/useWeights';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { localToday } from '../../lib/dates';
import { MeasurementsForm } from './MeasurementsForm';
import { WeightChart } from './WeightChart';
import { WeightList } from './WeightList';

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export default function Weight() {
  const toast = useToast();
  const online = useOnline();
  const { session } = useSession();
  const { data: profile } = useProfile(session?.user.id);
  const today = useMemo(() => {
    if (!profile) return null;
    try {
      return localToday(profile.timezone);
    } catch {
      return null;
    }
  }, [profile]);
  const weights = useWeights(today);
  const save = useSaveWeight();
  const [days, setDays] = useState<30 | 90>(30);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();

  const rows = weights.data;
  const chart = useMemo(
    () => (rows && today ? buildChartData(rows, days, today) : null),
    [rows, today, days],
  );
  const weekly = rows && today ? weeklyTrendKg(rows, today) : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const kg = parseKg(text);
    if (kg === null || !today) {
      setError('Enter a weight between 25 and 300 kg.');
      return;
    }
    setError(undefined);
    save.mutate(
      { date: today, kg },
      {
        onSuccess: () => setText(''),
        onError: () => toast.show("Couldn't save. Check internet and try again.", 'error'),
      },
    );
  };

  const shown = rows && today && chart ? rows.filter((w) => w.date >= (chart.dates[0] ?? '')) : [];

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-24 pt-4">
      <div className="flex items-center justify-between">
        <h1 className="text-[28px] font-semibold">Weight</h1>
        {!online && <OfflineChip />}
      </div>

      <Card>
        <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
          <Input
            label="Today's weight (kg)"
            type="number"
            inputMode="decimal"
            step="0.1"
            value={text}
            error={error}
            onChange={(e) => setText(e.target.value)}
          />
          <Button type="submit" loading={save.isPending} disabled={!online || !today}>
            Save weight
          </Button>
          {!online && <p className="text-sm text-muted dark:text-muted-dark">Needs internet</p>}
        </form>
      </Card>

      {weights.isError && (
        <p role="alert" className="text-sm text-danger">
          Couldn't load your weights. Check internet and refresh.
        </p>
      )}

      {weekly !== null ? (
        <p className="text-xl font-semibold" data-testid="trend">
          Trend: {formatWeeklyTrend(weekly)}
        </p>
      ) : (
        rows && (
          <p className="text-sm text-muted dark:text-muted-dark">
            Log at least 6 weigh-ins in 14 days to see your weekly trend.
          </p>
        )
      )}

      <Card>
        <div className="mb-3 flex gap-2" role="group" aria-label="Chart range">
          {([30, 90] as const).map((d) => (
            <Button
              key={d}
              variant={days === d ? 'primary' : 'secondary'}
              aria-pressed={days === d}
              onClick={() => setDays(d)}
            >
              {d} days
            </Button>
          ))}
        </div>
        {chart && rows && rows.length > 0 ? (
          <>
            <WeightChart data={chart} />
            <details className="mt-3">
              <summary className="min-h-[44px] cursor-pointer py-2 text-sm">
                Show data as table
              </summary>
              <table className="w-full text-sm">
                <caption className="sr-only">Weigh-ins and trend</caption>
                <thead>
                  <tr className="text-left text-muted dark:text-muted-dark">
                    <th scope="col">Date</th>
                    <th scope="col">Weight (kg)</th>
                    <th scope="col">Trend (kg)</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows(chart).map((r) => (
                    <tr key={r.date}>
                      <td>{r.date}</td>
                      <td>{r.raw}</td>
                      <td>{r.trend}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        ) : (
          <EmptyState title="No weigh-ins yet" text="Save today's weight to start your chart." />
        )}
      </Card>

      {shown.length > 0 && (
        <Card>
          <h2 className="text-xl font-semibold">History</h2>
          <WeightList weights={shown} online={online} />
        </Card>
      )}

      {today && <MeasurementsForm today={today} online={online} />}
      <Disclaimer />
    </main>
  );
}

function tableRows(chart: ChartData) {
  return chart.dates
    .map((date, i) => ({
      date,
      raw: chart.raw[i] == null ? '' : chart.raw[i].toFixed(1),
      trend: chart.trend[i] == null ? '' : (chart.trend[i]).toFixed(1),
    }))
    .filter((r) => r.raw !== '')
    .reverse();
}
