import { useEffect, useRef } from 'react';
import { addDays, format, parseISO, startOfWeek } from 'date-fns';
import { useToday } from '../hooks/useToday';
import { useEventsForRange } from '../hooks/useEvents';
import { useDayColorsForRange } from '../hooks/useDayColors';
import { useAuthStore } from '../stores/authStore';
import type { Category, DayCategory, Event } from '../types/database';
import './WeekStrip.css';

type Colored<T> = T & { category: Pick<Category, 'color'> | null };
const iso = (date: Date) => format(date, 'yyyy-MM-dd');
const color = (value?: string) => value && /^#[0-9a-f]{6}$/i.test(value) ? value : '';

function background(colors: string[]) {
  if (colors.length <= 1) return colors[0];
  const bands = colors.map((c, i) =>
    `${c} ${100 * i / colors.length}% ${100 * (i + 1) / colors.length}%`
  );
  return `linear-gradient(to bottom, ${bands.join(', ')})`;
}

function Chore({ trash }: { trash: boolean }) {
  return <svg className="week-chore" viewBox="0 0 24 24" role="img"
    aria-label={trash ? 'Trash day' : 'Laundry day'} fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {trash ? <path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" /> :
      <><rect x="4" y="2" width="16" height="20" rx="2" /><circle cx="12" cy="14" r="5" />
        <path d="M7 6h1m3 0h1M8 15q2-3 4-1t4-1" /></>}
  </svg>;
}

export function WeekStrip() {
  const { user, loading } = useAuthStore();
  const today = useToday();
  const start = startOfWeek(today, { weekStartsOn: 0 });
  const first = iso(start);
  const last = iso(addDays(start, 6));
  const events = useEventsForRange(first, last);
  const paint = useDayColorsForRange(first, last);
  const root = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const bg = query.get('bg');
    if (bg && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(bg)) {
      document.documentElement.style.setProperty('--week-page', bg);
    }
    document.documentElement.dataset.weekTheme = query.get('theme') === 'light' ? 'light' : 'dark';
    if (!root.current || window.parent === window) return;
    // The parent only needs the frame height. Calendar contents stay on this origin.
    const observer = new ResizeObserver(() => {
      window.parent.postMessage({ type: 'everyweek:height', height: Math.ceil(root.current?.getBoundingClientRect().height ?? 0) }, '*');
    });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  const items = (events.data ?? []) as unknown as Colored<Event>[];
  const painted = (paint.data ?? []) as unknown as Colored<DayCategory>[];
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const key = iso(date);
    const active = items.filter(e => e.start_date <= key &&
      key < iso(addDays(parseISO(e.start_date), e.duration_days)));
    const colors = [...new Set(active.map(e => color(e.category?.color)).filter(Boolean))];
    const base = color(painted.find(p => p.date === key)?.category?.color);
    return { date, key, active, fill: background(colors) || base || undefined };
  });
  const agenda = days[today.getDay()].active;
  const status = loading ? 'Loading EveryWeek…' : !user ? 'Sign in to EveryWeek' :
    events.isError || paint.isError ? 'Couldn’t refresh EveryWeek' :
    events.isPending || paint.isPending ? 'Loading today…' : !agenda.length ? 'No events today' : '';

  return <a className="week-strip" ref={root} href="./" aria-label="Open EveryWeek">
    <div className="week-dots">
      {days.map(({ date, key, fill }, i) =>
        <div key={key} className="week-dot" title={format(date, 'EEEE, MMMM d')}
          aria-current={i === today.getDay() ? 'date' : undefined}>
          <span style={{ background: fill }} data-colored={!!fill}>{date.getDate()}</span>
          {(i === 2 || i === 5) && <Chore trash={i === 2} />}
        </div>)}
    </div>
    {status ? <div className="week-status">{status}</div> :
      <div className="week-agenda">
        <strong>Today</strong>
        <div>{agenda.map(e => <div key={e.id} className="week-event">
          <i style={{ background: color(e.category?.color) || undefined }} />{e.title}
        </div>)}</div>
      </div>}
  </a>;
}
