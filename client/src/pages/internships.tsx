import { isValid, parseISO } from 'date-fns';
import { Briefcase, Building2, CalendarDays, MapPin, Wallet } from 'lucide-react';
import { ExternalAction, httpUrl } from '@/components/opportunities/ExternalAction';
import { OpportunityItem, OpportunityList } from '@/components/opportunities/OpportunityList';

interface Internship {
  id: number;
  role: string;
  company_name: string | null;
  location: string | null;
  type: string | null;
  domain: string | null;
  description: string | null;
  salary_range: string | null;
  deadline: string | null;
  apply_link: string | null;
}

function Deadline({ value }: { value: string }) {
  const day = value.slice(0, 10);
  const date = parseISO(day);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isValid(date)) return null;
  return (
    <span>
      <CalendarDays aria-hidden="true" />Apply by
      <time dateTime={day}>{date.toLocaleDateString(undefined, { dateStyle: 'medium' })}</time>
    </span>
  );
}

export default function InternshipsPage() {
  return (
    <OpportunityList<Internship> title="Internships" icon={Briefcase} endpoint="/api/internships"
      renderRow={job => {
        const url = httpUrl(job.apply_link);
        return (
          <OpportunityItem title={job.role} tags={[job.domain, job.type]} description={job.description}
            action={url ? <ExternalAction url={url} label="Apply" title={job.role} /> : 'No application link'}>
            {job.company_name && <span className="font-medium text-foreground"><Building2 aria-hidden="true" />{job.company_name}</span>}
            {job.location && <span><MapPin aria-hidden="true" />{job.location}</span>}
            {job.salary_range && <span><Wallet aria-hidden="true" />{job.salary_range}</span>}
            {job.deadline && <Deadline value={job.deadline} />}
          </OpportunityItem>
        );
      }} />
  );
}
