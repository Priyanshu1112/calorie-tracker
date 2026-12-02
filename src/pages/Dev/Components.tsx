import { useState } from 'react';
import { BottomNav } from '../../components/BottomNav';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { EmptyState } from '../../components/EmptyState';
import { Input } from '../../components/Input';
import { MacroBar } from '../../components/MacroBar';
import { NumberStepper } from '../../components/NumberStepper';
import { OfflineChip } from '../../components/OfflineChip';
import { ProgressRing } from '../../components/ProgressRing';
import { Select } from '../../components/Select';
import { ToastProvider, useToast } from '../../components/Toast';

const navItems = [
  { key: 'today', label: 'Today', icon: '◔' },
  { key: 'foods', label: 'Foods', icon: '🍽' },
  { key: 'weight', label: 'Weight', icon: '⚖' },
  { key: 'checkin', label: 'Check-in', icon: '✓' },
  { key: 'settings', label: 'Settings', icon: '⚙' },
];

const units = [
  { value: 'g', label: 'g' },
  { value: 'katori', label: 'katori' },
  { value: 'roti', label: 'roti' },
  { value: 'piece', label: 'piece' },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl">{title}</h2>
      {children}
    </section>
  );
}

function ToastDemo() {
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => toast.show('Saved', 'success')}>
        Success toast
      </Button>
      <Button
        variant="secondary"
        onClick={() => toast.show("Couldn't save. Check internet and try again.", 'error')}
      >
        Error toast
      </Button>
    </div>
  );
}

function Demo() {
  const [qty, setQty] = useState(100);
  const [sheet, setSheet] = useState(false);
  const [nav, setNav] = useState('today');
  return (
    <main className="min-h-screen bg-bg px-4 pb-28 pt-4 text-text dark:bg-bg-dark dark:text-text-dark">
      <div className="mx-auto flex max-w-xl flex-col gap-6">
        <h1 className="text-2xl">Components</h1>

        <Section title="Button">
          <div className="flex flex-wrap gap-2">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button loading>Loading</Button>
            <Button disabled>Disabled</Button>
          </div>
        </Section>

        <Section title="Card">
          <Card>A card with some content.</Card>
        </Section>

        <Section title="Input and Select">
          <Input label="Weight (kg)" inputMode="decimal" placeholder="72.5" />
          <Input label="Weight (kg)" defaultValue="abc" error="Enter a number like 72.5" />
          <Select label="Unit" options={units} defaultValue="katori" />
        </Section>

        <Section title="NumberStepper">
          <NumberStepper value={qty} onChange={setQty} min={0} max={500} step={25} />
          <NumberStepper value={0} onChange={() => {}} min={0} max={10} step={1} label="At min" />
          <NumberStepper value={10} onChange={() => {}} min={0} max={10} step={1} label="At max" />
        </Section>

        <Section title="ProgressRing">
          <div className="flex flex-wrap gap-4">
            <ProgressRing value={1250} max={2000} label="kcal left" />
            <ProgressRing value={2300} max={2000} label="kcal left" />
          </div>
        </Section>

        <Section title="MacroBar">
          <MacroBar label="Protein" value={90} max={140} />
          <MacroBar label="Fat" value={20} max={60} />
          <MacroBar label="Carbs" value={260} max={250} />
        </Section>

        <Section title="EmptyState">
          <EmptyState
            title="No foods logged"
            text="Add your first meal to see your day."
            action={<Button>Add food</Button>}
          />
        </Section>

        <Section title="OfflineChip">
          <div>
            <OfflineChip />
          </div>
        </Section>

        <Section title="BottomSheet and Toast">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setSheet(true)}>
              Open sheet
            </Button>
          </div>
          <ToastDemo />
          <BottomSheet open={sheet} onClose={() => setSheet(false)} title="Add food">
            <div className="flex flex-col gap-3">
              <Input label="Search" />
              <Button onClick={() => setSheet(false)}>Add</Button>
            </div>
          </BottomSheet>
        </Section>

        <Section title="Disclaimer">
          <Disclaimer />
        </Section>
      </div>
      <BottomNav items={navItems} activeKey={nav} onSelect={setNav} />
    </main>
  );
}

export default function Components() {
  return (
    <ToastProvider>
      <Demo />
    </ToastProvider>
  );
}
