// Shared solve timer for the puzzle pages.
//
// Phases: free (no timed attempt) -> ready (scrambled, waiting) ->
// running (started by the first counted move) -> done (solved).
//
//   const timer = new SolveTimer(() => updateDisplay());
//   timer.arm();     // after a scramble
//   timer.move();    // on every move that should start the clock
//   timer.finish();  // when solved: returns the time in ms, or null if not running
//   timer.clear();   // reset / abandon the attempt
//   timer.elapsed(); SolveTimer.fmt(ms) -> "1:23.45"
//
// onTick runs every animation frame while the clock is running.
// toJSON()/load() survive a page reload, including mid-solve.
//
// Display: every page uses the same markup and timer.css, and
//   timer.bind(timeEl, phaseEl); timer.render();
// so the time, its solved color and the phase wording match site-wide.
// A bound timer redraws itself every frame while running.
(function () {
  const LABELS = { free: 'Free play', ready: 'Starts on first move', running: 'Solving', done: 'Solved' };
  class SolveTimer {
    constructor(onTick) {
      this.onTick = onTick || (() => {});
      this.phase = 'free';
      this.startT = 0;
      this.endT = 0;
      this.timeEl = this.phaseEl = null;
      this._frame = this._frame.bind(this);
    }
    bind(timeEl, phaseEl) {
      this.timeEl = timeEl; this.phaseEl = phaseEl;
      // timer.css reserves this label's width so the strip doesn't jiggle between phases
      if (phaseEl) phaseEl.dataset.longest = Object.values(LABELS).reduce((a, b) => (b.length > a.length ? b : a));
      return this;
    }
    render() {
      if (this.timeEl) {
        this.timeEl.textContent = SolveTimer.fmt(this.elapsed());
        this.timeEl.classList.toggle('done', this.phase === 'done');
      }
      if (this.phaseEl) this.phaseEl.textContent = LABELS[this.phase];
    }
    arm() { this.phase = 'ready'; this.startT = this.endT = 0; }
    clear() { this.phase = 'free'; this.startT = this.endT = 0; }
    move() {
      if (this.phase !== 'ready') return false;
      this.phase = 'running';
      this.startT = performance.now();
      requestAnimationFrame(this._frame);
      return true;
    }
    finish() {
      if (this.phase !== 'running') return null;
      this.phase = 'done';
      this.endT = performance.now();
      return this.endT - this.startT;
    }
    elapsed() {
      if (this.phase === 'running') return Math.max(0, performance.now() - this.startT);
      if (this.phase === 'done') return this.endT - this.startT;
      return 0;
    }
    _frame() {
      if (this.phase !== 'running') return;
      this.render();
      this.onTick();
      requestAnimationFrame(this._frame);
    }
    // performance.now() resets on reload, so a running clock is saved as a wall-clock start.
    toJSON() {
      return {
        phase: this.phase,
        start: this.phase === 'running' ? Date.now() - this.elapsed() : 0,
        elapsed: this.phase === 'done' ? this.elapsed() : 0,
      };
    }
    load(d) {
      if (!d || !['free', 'ready', 'running', 'done'].includes(d.phase)) return;
      this.phase = d.phase;
      this.startT = this.endT = 0;
      if (d.phase === 'running') {
        this.startT = performance.now() - (Date.now() - d.start);
        requestAnimationFrame(this._frame);
      }
      if (d.phase === 'done') this.endT = d.elapsed || 0;
    }
    static fmt(ms) {
      const cs = Math.floor(ms / 10), m = Math.floor(cs / 6000), s = Math.floor(cs / 100) % 60, c = cs % 100;
      return m + ':' + String(s).padStart(2, '0') + '.' + String(c).padStart(2, '0');
    }
  }
  window.SolveTimer = SolveTimer;
})();
