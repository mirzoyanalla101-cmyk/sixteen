// What wakes the scheduler. Accuracy doesn't matter here (lateness only eats
// look-ahead margin), but survival does: browsers throttle main-thread timers
// in hidden tabs to once a second or worse. Timers inside a dedicated Worker
// are not throttled that way, so we tick from a tiny inline worker and fall
// back to setInterval if workers are unavailable (e.g. blocked by CSP).

const WORKER_SRC =
  'let id;onmessage=e=>{clearInterval(id);if(e.data)id=setInterval(()=>postMessage(0),e.data)}';

export function createTicker(onTick) {
  let worker = null;
  let interval = null;
  let kind = 'worker';
  let running = 0;

  function fallback() {
    worker = null;
    kind = 'setInterval';
    if (running) start(running);
  }

  try {
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    worker = new Worker(url);
    worker.onmessage = onTick;
    worker.onerror = fallback;
  } catch {
    fallback();
  }

  function start(ms) {
    running = ms;
    if (worker) worker.postMessage(ms);
    else {
      clearInterval(interval);
      interval = setInterval(onTick, ms);
    }
  }

  function stop() {
    running = 0;
    if (worker) worker.postMessage(0);
    clearInterval(interval);
  }

  return { start, stop, get kind() { return kind; } };
}
