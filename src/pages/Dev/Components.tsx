import { useState } from 'react';
import { Avatar } from '../../anime/avatar/Avatar';
import type { AvatarProps } from '../../anime/avatar/Avatar';
import { BODY_TARGETS } from '../../lib/anime';
import type { BodyParams, PhysiqueGoal } from '../../lib/anime';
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

const FACES: AvatarProps['face'][] = [
  { skinTone: 2, hairColor: 'dark_brown', hairLength: 'short', faceShape: 'oval', beard: 'none', glasses: false },
  { skinTone: 5, hairColor: 'black', hairLength: 'buzz', faceShape: 'square', beard: 'short', glasses: true },
  { skinTone: 7, hairColor: 'dyed_pink', hairLength: 'long', faceShape: 'heart', beard: 'none', glasses: false },
];
const OUTFITS: AvatarProps['outfit'][] = ['tee', 'hoodie', 'gi', 'jacket', 'armor', 'cape'];
const POSES: AvatarProps['pose'][] = ['stand', 'flex', 'rest'];
const ZERO: BodyParams = { shoulder: 0, chest: 0, arm: 0, waist: 0, fat: 0 };

function AvatarCell({ caption, ...p }: Omit<AvatarProps, 'title' | 'size'> & { caption: string }) {
  return (
    <figure className="flex flex-col items-center gap-1">
      <div className="rounded-card bg-[#eef0ff] px-2 pt-2">
        <Avatar {...p} size={200} title={`Avatar: ${caption}`} />
      </div>
      <figcaption className="text-xs text-muted dark:text-muted-dark">{caption}</figcaption>
    </figure>
  );
}

function AvatarGallery() {
  const targets = Object.entries(BODY_TARGETS) as [PhysiqueGoal, BodyParams][];
  return (
    <div className="grid grid-cols-2 gap-3">
      {targets.map(([k, body], i) => (
        <AvatarCell key={k} caption={k} face={FACES[i % 3] as AvatarProps['face']} body={body} outfit="tee" pose="stand" aura={null} />
      ))}
      {FACES.map((f, i) => (
        <AvatarCell key={`z${i}`} caption={`body 0, face ${i + 1}`} face={f} body={ZERO} outfit="tee" pose="stand" aura={null} />
      ))}
      {OUTFITS.map((o, i) => (
        <AvatarCell key={o} caption={`outfit ${o}, ${POSES[i % 3]}`} face={FACES[i % 3] as AvatarProps['face']} body={BODY_TARGETS.v_taper} outfit={o} pose={POSES[i % 3] as AvatarProps['pose']} aura={null} />
      ))}
      <AvatarCell caption="aura level 3, flex" face={FACES[0] as AvatarProps['face']} body={BODY_TARGETS.mass} outfit="hoodie" pose="flex" aura={{ color: '#7c5cff', level: 3 }} />
      <AvatarCell caption="fat 3, hair white" face={{ ...(FACES[1] as AvatarProps['face']), hairColor: 'white', beard: 'full' }} body={{ ...ZERO, fat: 3, waist: 2 }} outfit="tee" pose="rest" aura={null} />
    </div>
  );
}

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

        <Section title="Avatar">
          <AvatarGallery />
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
