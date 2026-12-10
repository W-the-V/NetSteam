import { useSyncExternalStore } from "react";

// A15: how many thumbnails fit on one carousel page at the current width.
// Desktop keeps the original 5.
const STEPS = [
  [1100, 5],
  [820, 4],
  [600, 3],
  [420, 2],
];

const queries =
  typeof window !== "undefined" && window.matchMedia
    ? STEPS.map(([minWidth, count]) => [window.matchMedia(`(min-width: ${minWidth}px)`), count])
    : [];

const current = () => queries.find(([query]) => query.matches)?.[1] ?? (queries.length ? 1 : 5);

const subscribe = (onChange) => {
  queries.forEach(([query]) => query.addEventListener("change", onChange));
  return () => queries.forEach(([query]) => query.removeEventListener("change", onChange));
};

export default function useThumbsPerPage() {
  return useSyncExternalStore(subscribe, current, () => 5);
}
