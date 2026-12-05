import { useEffect, useRef, useState } from 'react';
import { OFF_BUSY_MESSAGE } from '../../api/offProducts';
import type { OffProduct } from '../../api/offProducts';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useBarcodeLookup } from '../../hooks/useBarcodeLookup';
import { useOnline } from '../../hooks/useOnline';
import type { FoodCandidate } from '../../lib/foodSearch';
import { startScan } from '../../scan/decode';
import type { ScanHandle } from '../../scan/decode';
import { CustomFoodForm } from '../Foods/CustomFoodForm';
import { FoodQtyForm } from './FoodQtyForm';
import type { QtyChoice } from './FoodQtyForm';

const CAMERA_TIMEOUT_MS = 20_000;
const PRIVACY_NOTE =
  'The camera picture stays on this phone. Only the barcode number is looked up on Open Food Facts.';

type CameraMode = 'intro' | 'running' | 'manual';

/** The product as a candidate for the quantity form (never verified, never logged as a user food). */
function toCandidate(p: OffProduct): FoodCandidate {
  return {
    kind: 'user',
    id: p.barcode,
    name: p.name,
    name_hi: null,
    per100: {
      kcal: p.kcal_100g,
      protein_g: p.protein_100g,
      fat_g: p.fat_100g,
      carbs_g: p.carbs_100g,
    },
    portions: p.serving_g !== null ? [{ unit: 'serving', grams: p.serving_g }] : [],
    verified: false,
  };
}

function ProductCard({ p, hideKcal }: { p: OffProduct; hideKcal: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-card bg-surface p-3 dark:bg-surface-dark">
      <h3 className="text-xl">{p.name}</h3>
      {p.brand && <p className="text-sm text-muted dark:text-muted-dark">{p.brand}</p>}
      <p className="text-sm tabular-nums">
        Per 100 g: {!hideKcal && <>{Math.round(p.kcal_100g)} kcal · </>}
        Protein {Math.round(p.protein_100g * 10) / 10} g · Fat {Math.round(p.fat_100g * 10) / 10} g
        · Carbs {Math.round(p.carbs_100g * 10) / 10} g
      </p>
      <p className="text-sm text-muted dark:text-muted-dark">Open Food Facts · not verified</p>
      {p.energy_warning === 'warning' && <p className="text-sm text-warn">Check the label</p>}
    </div>
  );
}

/** Scan or type a barcode, look the product up, and pick a quantity. Replaces the food picker in the sheet. */
export function ScanSheet({
  hideKcal,
  onBack,
  onAddProduct,
  onDone,
}: {
  hideKcal: boolean;
  onBack: () => void;
  onAddProduct: (product: OffProduct, choice: QtyChoice) => void;
  /** Called after the user saved their own food from here. */
  onDone: () => void;
}) {
  const online = useOnline();
  const { state, lookup, reset } = useBarcodeLookup();
  const [mode, setMode] = useState<CameraMode>('intro');
  const [cameraMsg, setCameraMsg] = useState<string | null>(null);
  const [digits, setDigits] = useState('');
  const [custom, setCustom] = useState<'none' | 'new' | 'fix'>('none');
  const videoRef = useRef<HTMLVideoElement>(null);
  const handleRef = useRef<ScanHandle | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    handleRef.current?.stop();
    handleRef.current = null;
  };
  // Camera tracks are stopped when the sheet closes or the component goes away.
  useEffect(() => stopCamera, []);
  useEffect(() => {
    if (!online) stopCamera();
  }, [online]);

  const toManual = (msg: string) => {
    stopCamera();
    setCameraMsg(msg);
    setMode('manual');
  };

  const begin = async () => {
    setCameraMsg(null);
    setMode('running');
    const video = videoRef.current;
    if (!video || !navigator.mediaDevices?.getUserMedia) {
      toManual('This device has no camera we can use. Type the barcode.');
      return;
    }
    timerRef.current = window.setTimeout(
      () => toManual("Couldn't read a barcode. Type the barcode instead."),
      CAMERA_TIMEOUT_MS,
    );
    try {
      handleRef.current = await startScan(video, (gtin) => {
        stopCamera();
        setMode('manual');
        setDigits(gtin);
        void lookup(gtin);
      });
    } catch {
      toManual('Camera not available or not allowed. Type the barcode.');
    }
  };

  if (!online) {
    return (
      <div className="flex flex-col gap-3">
        <p role="status">You're offline. Scanning needs internet to look up the product.</p>
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
      </div>
    );
  }

  const done = state.phase === 'done' ? state : null;

  if (done?.result.status === 'found') {
    const p = done.result.product;
    if (custom === 'fix') {
      return (
        <CustomFoodForm
          hint="Your correction is saved as your own food. The shared copy is not changed."
          initial={{
            name: p.name,
            kcal: p.kcal_100g,
            protein: p.protein_100g,
            fat: p.fat_100g,
            carbs: p.carbs_100g,
          }}
          formId={`custom-food:fix:${p.barcode}`}
          onDone={onDone}
        />
      );
    }
    return (
      <div className="flex flex-col gap-4">
        <ProductCard p={p} hideKcal={hideKcal} />
        <Button variant="ghost" onClick={() => setCustom('fix')}>
          Fix values
        </Button>
        <FoodQtyForm
          food={toCandidate(p)}
          hideTitle
          hideKcal={hideKcal}
          onBack={() => {
            reset();
            setDigits('');
          }}
          onSubmit={(choice) => onAddProduct(p, choice)}
        />
      </div>
    );
  }

  if (done?.result.status === 'not_found') {
    const pre = done.result.prefill;
    if (custom === 'new') {
      return (
        <CustomFoodForm
          hint={`Barcode ${done.barcode}`}
          formId={`custom-food:new:${done.barcode}`}
          initial={
            pre
              ? {
                  name: pre.name,
                  kcal: pre.kcal_100g,
                  protein: pre.protein_100g,
                  fat: pre.fat_100g,
                  carbs: pre.carbs_100g,
                }
              : undefined
          }
          onDone={onDone}
        />
      );
    }
    return (
      <div className="flex flex-col gap-3">
        <p role="status">Not found on Open Food Facts. Add it as your own food.</p>
        <p className="text-sm text-muted dark:text-muted-dark">Barcode {done.barcode}</p>
        <Button onClick={() => setCustom('new')}>Add as my own food</Button>
        <Button
          variant="secondary"
          onClick={() => {
            reset();
            setDigits('');
          }}
        >
          Try another barcode
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted dark:text-muted-dark">{PRIVACY_NOTE}</p>

      {mode !== 'manual' && (
        <>
          <video
            ref={videoRef}
            muted
            playsInline
            aria-label="Camera preview"
            className={`aspect-video w-full rounded-card bg-surface object-cover dark:bg-surface-dark ${mode === 'running' ? '' : 'hidden'}`}
          />
          {mode === 'intro' && (
            <Button onClick={() => void begin()} needsInternet>
              Start camera
            </Button>
          )}
          {mode === 'running' && (
            <p role="status" className="text-sm">
              Point the camera at the barcode.
            </p>
          )}
          <Button variant="secondary" onClick={() => toManual('')}>
            Type the barcode
          </Button>
        </>
      )}

      {mode === 'manual' && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void lookup(digits);
          }}
        >
          {cameraMsg && <p role="status">{cameraMsg}</p>}
          <Input
            label="Barcode number"
            inputMode="numeric"
            autoComplete="off"
            maxLength={13}
            value={digits}
            onChange={(e) => setDigits(e.target.value.replace(/\D/g, ''))}
          />
          <Button type="submit" needsInternet loading={state.phase === 'loading'}>
            Look up
          </Button>
        </form>
      )}

      {state.phase === 'invalid' && (
        <p role="alert" className="text-sm text-danger">
          That is not a valid barcode. Check the digits.
        </p>
      )}
      {done?.result.status === 'busy' && (
        <p role="alert" className="text-sm text-danger">
          {OFF_BUSY_MESSAGE}
        </p>
      )}
      <Button variant="ghost" onClick={onBack}>
        Back
      </Button>
    </div>
  );
}
