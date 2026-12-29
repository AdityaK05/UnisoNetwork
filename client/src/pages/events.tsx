import { isValid, parseISO } from 'date-fns';
import { CalendarDays, CalendarPlus, Clock, MapPin, Users } from 'lucide-react';
import { ExternalAction, httpUrl } from '@/components/opportunities/ExternalAction';
import { OpportunityItem, OpportunityList } from '@/components/opportunities/OpportunityList';
import { Button } from '@/components/ui/button';

interface CampusEvent {
  id: number;
  title: string;
  description: string | null;
  event_type: string | null;
  event_date: string | null;
  location: string | null;
  organizer: string | null;
  registration_link: string | null;
}

function eventTime(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(value)) return null;
  const timed = value.length > 10;
  const zoned = timed && /(Z|[+-]\d{2}:?\d{2})$/.test(value);
  const date = parseISO(zoned ? value : `${value}Z`);
  if (!isValid(date)) return null;
  const label = date.toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: timed ? 'numeric' : undefined, minute: timed ? '2-digit' : undefined,
    timeZone: zoned ? undefined : 'UTC', timeZoneName: zoned ? 'short' : undefined,
  });
  return { label, instant: zoned ? date : null };
}

function saveCalendarEvent(event: CampusEvent, start: Date) {
  const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const escapeText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
  const calendar = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//UNiSO//Events//EN', 'BEGIN:VEVENT',
    `UID:event-${event.id}@${window.location.hostname}`,
    `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`,
    `SUMMARY:${escapeText(event.title)}`,
    ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
  const file = new Blob([calendar], { type: 'text/calendar;charset=utf-8' });
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(file);
  anchor.download = `uniso-event-${event.id}.ics`;
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

export default function EventsPage() {
  return (
    <OpportunityList<CampusEvent> title="Events" icon={CalendarDays} endpoint="/api/events"
      renderRow={event => {
        const url = httpUrl(event.registration_link);
        const time = eventTime(event.event_date);
        const start = time?.instant;
        return (
          <OpportunityItem title={event.title} tags={[event.event_type]} description={event.description}
            action={<>
              {start && (
                <Button size="sm" variant="outline" aria-label={`Save ${event.title} to calendar`}
                  onClick={() => saveCalendarEvent(event, start)}>
                  <CalendarPlus aria-hidden="true" />Calendar
                </Button>
              )}
              {url ? <ExternalAction url={url} label="Register" title={event.title} /> : 'No registration link'}
            </>}>
            <span><Clock aria-hidden="true" />{time ? <time dateTime={event.event_date ?? undefined}>{time.label}</time> : 'Date unavailable'}</span>
            {event.location && <span><MapPin aria-hidden="true" />{event.location}</span>}
            {event.organizer && <span><Users aria-hidden="true" />{event.organizer}</span>}
          </OpportunityItem>
        );
      }} />
  );
}