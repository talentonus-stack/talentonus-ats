import React from 'react';
import { ApplicationStatus } from '@prisma/client';

export const applicationStatusColorMapping: Record<ApplicationStatus | string, string> = {
  SUBMITTED: 'bg-[#F5F5F5] text-[#0D0D0D] border border-[#0D0D0D]/15',
  SCREENING: 'bg-[#946104]/10 text-[#946104] border border-[#946104]/25',
  SHORTLISTED: 'bg-[#9E0FF7]/10 text-[#9E0FF7] border border-[#9E0FF7]/25',
  SUBMITTED_TO_CLIENT: 'bg-[#2563EB]/10 text-[#2563EB] border border-[#2563EB]/25',
  L1_SCHEDULED: 'bg-[#008000]/10 text-[#008000] border border-[#008000]/25',
  L1_CLEARED: 'bg-[#0A8000]/10 text-[#0A8000] border border-[#0A8000]/25',
  L2_SCHEDULED: 'bg-[#008000]/10 text-[#008000] border border-[#008000]/25',
  L2_CLEARED: 'bg-[#0A8000]/10 text-[#0A8000] border border-[#0A8000]/25',
  FINAL_ROUND_SCHEDULED: 'bg-[#26D396]/10 text-[#26D396] border border-[#26D396]/25',
  SELECTED: 'bg-[#DB2777]/10 text-[#DB2777] border border-[#DB2777]/25',
  JOINED: 'bg-[#0F766E]/10 text-[#0F766E] border border-[#0F766E]/25',
  REJECTED: 'bg-[#D91035]/10 text-[#D91035] border border-[#D91035]/25',
  BACKED_OUT: 'bg-[#475569]/10 text-[#475569] border border-[#475569]/25'
};

export function getApplicationStatusColorClass(status: ApplicationStatus | string): string {
  return applicationStatusColorMapping[status] || 'bg-[#F5F5F5] text-[#0D0D0D] border border-[#0D0D0D]/15';
}

const formatStatus = (status: string) => {
  if (status === 'SHORTLISTED') return 'SHORTLISTED';
  if (status === 'SUBMITTED_TO_CLIENT') return 'SUBMITTED TO CLIENT';
  if (status === 'L1_SCHEDULED') return 'L1 SCHEDULED';
  if (status === 'L2_SCHEDULED') return 'L2 SCHEDULED';
  if (status === 'FINAL_ROUND_SCHEDULED') return 'FINAL ROUND SCHEDULED';
  return status.replace(/_/g, ' ');
};

export default function ApplicationStatusBadge({ status, label, className = "" }: { status: ApplicationStatus | string, label?: string, className?: string }) {
  const colorClass = getApplicationStatusColorClass(status);
  const displayText = label || formatStatus(status);

  return (
    <span
      data-status-badge={status}
      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase truncate ${colorClass} ${className}`}
      title={displayText}
    >
      {displayText}
    </span>
  );
}
