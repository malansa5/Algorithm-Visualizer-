import type { Event } from '../types';

// Pseudocode used by the code pane
export const codeLines = [
  'n ← length(a)',
  'for end from n down to 2:',
  '  swapped ← false',
  '  for i from 1 to end-1:',
  '    emit compare(i-1, i)',
  '    if a[i-1] > a[i]:',
  '      swap(a[i-1], a[i])',
  '      emit swap(i-1, i); swapped ← true',
  '  emit markSorted(end-1)',
  '  if ¬swapped: break',
  'return a',
];

// Pure generator that yields events
export function* bubble(arr: number[]): Generator<Event, number[]> {
  const a = arr.slice();
  for (let end = a.length; end > 1; end--) {
    let swapped = false;
    for (let i = 1; i < end; i++) {
      yield { t: 'compare', i: i - 1, j: i };      // code line 5
      if (a[i - 1] > a[i]) {                        // line 6
        [a[i - 1], a[i]] = [a[i], a[i - 1]];
        swapped = true;
        yield { t: 'swap', i: i - 1, j: i };       // line 8
      }
    }
    yield { t: 'markSorted', n: end - 1 };         // line 9
    if (!swapped) break;                            // line 10
  }
  return a;                                         // line 11
}
