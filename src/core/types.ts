export type Event =
  | { t: 'compare'; i: number; j: number }
  | { t: 'swap'; i: number; j: number }
  | { t: 'markSorted'; n: number };

export type PlayerState = 'idle' | 'playing' | 'paused' | 'done';
