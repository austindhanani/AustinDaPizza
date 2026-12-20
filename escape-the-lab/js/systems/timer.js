export class Timer {
  constructor() {
    this.startedAt = null;
    this.stoppedAt = null;
    this.checkpointTimes = [];
  }
  start() {
    this.startedAt = performance.now();
    this.stoppedAt = null;
    this.checkpointTimes = [];
  }
  stop() {
    if (this.stoppedAt == null) this.stoppedAt = performance.now();
  }
  markCheckpoint(index) {
    if (this.startedAt == null) return;
    this.checkpointTimes.push({ index, ms: performance.now() - this.startedAt });
  }
  elapsedMs() {
    if (this.startedAt == null) return 0;
    const end = this.stoppedAt ?? performance.now();
    return end - this.startedAt;
  }
  isRunning() { return this.startedAt != null && this.stoppedAt == null; }
}

export function formatTime(ms) {
  if (ms == null || !isFinite(ms) || ms < 0) return '--:--.--';
  const totalCentis = Math.floor(ms / 10);
  const centis = totalCentis % 100;
  const totalSeconds = Math.floor(totalCentis / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  return `${pad(minutes)}:${pad(seconds)}.${pad(centis)}`;
}
