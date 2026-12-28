type InstallEvent = Event & { prompt: () => Promise<unknown> };

let saved: InstallEvent | null = null;
const listeners = new Set<() => void>();

function set(event: InstallEvent | null) {
  saved = event;
  listeners.forEach((fn) => fn());
}

/** Chrome offers installing once, often before the button is on screen, so keep the event. */
export function watchInstall() {
  const offer = (e: Event) => {
    e.preventDefault();
    set(e as InstallEvent);
  };
  const done = () => set(null);
  window.addEventListener("beforeinstallprompt", offer);
  window.addEventListener("appinstalled", done);
  return () => {
    window.removeEventListener("beforeinstallprompt", offer);
    window.removeEventListener("appinstalled", done);
  };
}

export function subscribeInstall(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export const canInstall = () => saved !== null;

export async function install() {
  const event = saved;
  set(null);
  await event?.prompt();
}
