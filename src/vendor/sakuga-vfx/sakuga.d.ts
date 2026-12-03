// Types for the vendored Sakuga VFX custom elements (see ./README.md). Only what we use.
import type { DetailedHTMLProps, HTMLAttributes, Ref } from 'react';

export interface SakugaButtonElement extends HTMLElement {
  disabled: boolean;
  /** Lands a check on the button; `hold` is how long it stays, in SECONDS (button.js default 1.8). */
  done(hold?: number): void;
  impact(): void;
}
export interface SakugaToggleElement extends HTMLElement {
  checked: boolean;
  disabled: boolean;
  flip(): void;
}
export interface SakugaTabsElement extends HTMLElement {
  selected: number;
  readonly value: string;
}
export interface SakugaToastElement extends HTMLElement {
  show(msg?: string): void;
  hide(): void;
}
export interface SakugaProgressElement extends HTMLElement {
  set(v: number, instant?: boolean): void;
  reset(): void;
}

interface SakugaProps<T extends HTMLElement> extends DetailedHTMLProps<HTMLAttributes<T>, T> {
  children?: React.ReactNode;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  checked?: boolean;
  label?: string;
  value?: string | number;
  selected?: number;
  duration?: number;
  message?: string;
  type?: 'button' | 'submit';
  ref?: Ref<T>;
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'sakuga-button': SakugaProps<SakugaButtonElement>;
      'sakuga-toggle': SakugaProps<SakugaToggleElement>;
      'sakuga-tabs': SakugaProps<SakugaTabsElement>;
      'sakuga-toast': SakugaProps<SakugaToastElement>;
      'sakuga-progress': SakugaProps<SakugaProgressElement>;
    }
  }
}

declare global {
  interface Window {
    /** Shared core of the vendored files; set when the first one loads. */
    SakugaFX?: { paused: boolean };
  }
}
