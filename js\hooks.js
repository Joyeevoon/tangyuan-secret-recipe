// Neta build: no platform features. The mini-tool build swaps in follow / share / leaderboard / shop / music.
export function createHooks() {
  return {
    ready: Promise.resolve(),
    beforeDay: (day, go) => go(),
    onDayEnd() {},
    onServe() {},
    onDayStart() {},
    frame() {},
    canBigFire: () => true,
    bigFireDenied() {},
    allowPortrait: () => false,
  };
}
