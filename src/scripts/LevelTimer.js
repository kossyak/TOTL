export class LevelTimer {
	constructor() {
		this.accumulated = 0;
		this.lastStart = null;
		this.isRunning = false;

		document.addEventListener('visibilitychange', () => {
			if (document.hidden) {
				this.pause();
			} else if (this.wasRunningBeforeHide) {
				this.resume();
			}
		});
	}

	start() {
		this.accumulated = 0;
		this.lastStart = performance.now();
		this.isRunning = true;
		this.wasRunningBeforeHide = true;
	}

	pause() {
		if (!this.isRunning) return;
		this.accumulated += performance.now() - this.lastStart;
		this.isRunning = false;
	}

	resume() {
		if (this.isRunning) return;
		this.lastStart = performance.now();
		this.isRunning = true;
		this.wasRunningBeforeHide = true;
	}

	stop() {
		this.pause();
		this.wasRunningBeforeHide = false;
		return Math.round(this.accumulated);
	}

	getSeconds() {
		const totalMs = this.isRunning
			? this.accumulated + (performance.now() - this.lastStart)
			: this.accumulated;
		return +(totalMs / 1000).toFixed(1);
	}
}
