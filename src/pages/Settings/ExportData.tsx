import { useState } from 'react';
import { Link } from 'react-router-dom';
import { exportMyData } from '../../api/dataRights';
import type { ExportPayload } from '../../api/dataRights';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { useToast } from '../../components/Toast';
import { toCsv } from '../../lib/csv';

function download(filename: string, mime: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function ExportData() {
  const toast = useToast();
  const [data, setData] = useState<ExportPayload | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    const res = await exportMyData();
    setLoading(false);
    if (res.error || !res.data) {
      toast.show("Couldn't prepare your data. Check internet and try again.", 'error');
      return;
    }
    setData(res.data);
  }

  const stamp = data?.exported_at.slice(0, 10) ?? '';
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-4">
      <h1 className="text-[28px] font-semibold">Export my data</h1>
      <Card>
        <p className="text-sm text-muted dark:text-muted-dark">
          Download everything we hold about you: profile, targets, food log, weights and more. You
          can get one JSON file or one CSV file per table.
        </p>
        <Button className="mt-3" loading={loading} onClick={() => void load()}>
          Prepare my data
        </Button>
      </Card>
      {data && (
        <Card>
          <h2 className="mb-2 text-xl font-semibold">Your data is ready</h2>
          <Button
            onClick={() =>
              download(
                `physique-coach-${stamp}.json`,
                'application/json',
                JSON.stringify(data, null, 2),
              )
            }
          >
            Download JSON
          </Button>
          <ul className="mt-3">
            {Object.entries(data.tables).map(([table, rows]) => (
              <li key={table} className="flex min-h-[44px] items-center justify-between gap-2">
                <span>
                  {table}{' '}
                  <span className="text-sm text-muted dark:text-muted-dark">({rows.length})</span>
                </span>
                <Button
                  variant="secondary"
                  aria-label={`Download ${table} CSV`}
                  disabled={rows.length === 0}
                  onClick={() => download(`${table}-${stamp}.csv`, 'text/csv', toCsv(rows))}
                >
                  CSV
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Link to="/settings" className="min-h-[44px] text-sm underline">
        Back to settings
      </Link>
    </main>
  );
}
