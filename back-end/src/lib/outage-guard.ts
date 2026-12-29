export class OutageGuard {
  private pausedUntil = 0;

  constructor(private readonly pauseMs: number) {}

  get isPaused(): boolean {
    return Date.now() < this.pausedUntil;
  }

  pause() {
    this.pausedUntil = Date.now() + this.pauseMs;
  }
}
