// Sharing and reminders. Nothing here touches the farm or the chain.

export const SITE = 'https://coblyn.xyz/'; // the apex: the mainnet game (testnet.coblyn.xyz is the Onyx test site)

// Share a short text with the game's link: the system share sheet where there is one (phones), else a
// new X post in a new tab. Returns 'shared', 'x' or 'cancelled'.
export async function share(text) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: 'Coblyn', text, url: SITE });
      return 'shared';
    } catch {
      return 'cancelled';
    }
  }
  const u = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(SITE)}`;
  window.open(u, '_blank', 'noopener');
  return 'x';
}

// ---------- reminders ----------
// The rigs stop when the monitoring window ends. Two ways to be reminded:
// - a browser notification while the page is open (also in a background tab), 30 minutes before the
//   end and at the end;
// - a calendar event (an .ics file), which works with the page closed.
const ICS_STAMP = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export const canNotify = () => typeof Notification !== 'undefined';
export const notifyOn = () => canNotify() && Notification.permission === 'granted';
export async function askNotify() {
  if (!canNotify()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  return (await Notification.requestPermission()) === 'granted';
}

let timers = [];
let plannedFor = 0;
// (Re)plans the notifications for a window that ends at endMs. Cheap to call often: only a new end time
// replans.
export function planNotifications(endMs, enabled) {
  if (!enabled || !notifyOn()) {
    timers.forEach(clearTimeout);
    timers = [];
    plannedFor = 0;
    return;
  }
  if (Math.abs(endMs - plannedFor) < 1000) return;
  timers.forEach(clearTimeout);
  timers = [];
  plannedFor = endMs;
  const now = Date.now();
  const at = [
    [endMs - 30 * 60000, 'Your rigs stop in 30 minutes', 'Collect to keep them mining.'],
    [endMs, 'Your rigs stopped', 'Collect to start them again.'],
  ];
  for (const [t, title, body] of at) {
    const wait = t - now;
    if (wait <= 0 || wait > 2 ** 31 - 1) continue;
    timers.push(setTimeout(() => {
      try {
        const n = new Notification(title, { body, icon: 'assets/favicon-32.png', tag: 'coblyn-watch' });
        n.onclick = () => { window.focus(); n.close(); };
      } catch { /* notifications blocked */ }
    }, wait));
  }
}

// The reminder as an .ics file: a 15-minute event starting 30 minutes before the rigs stop (Apple
// Calendar, Outlook, Google Calendar import, any calendar app).
export function calendarFile(endMs) {
  const s = endMs - 30 * 60000;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Coblyn//reminder//EN', 'BEGIN:VEVENT',
    `UID:coblyn-${endMs}@coblyn.xyz`, `DTSTAMP:${ICS_STAMP(Date.now())}`,
    `DTSTART:${ICS_STAMP(s)}`, `DTEND:${ICS_STAMP(s + 15 * 60000)}`,
    'SUMMARY:Coblyn: collect before your rigs stop', `DESCRIPTION:Collect at ${SITE}`, `URL:${SITE}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Coblyn: collect', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' });
}
