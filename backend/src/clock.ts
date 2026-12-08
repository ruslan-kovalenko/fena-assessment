export type Clock = {
  now(): Date;
};

export const systemClock: Clock = {
  now: () => new Date(),
};

let current: Clock = systemClock;

export function clockNow(): Date {
  return current.now();
}

export function useClock(clock: Clock): void {
  current = clock;
}
