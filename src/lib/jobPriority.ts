export const JOB_PRIORITY_COLOR_MAPPING: Record<string, string> = {
  HIGH: "bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25",
  MEDIUM: "bg-[#D97706]/10 text-[#D97706] border-[#D97706]/25",
  LOW: "bg-[#475569]/10 text-[#475569] border-[#475569]/25",
}

export function getJobPriorityColorClass(priority: string): string {
  return JOB_PRIORITY_COLOR_MAPPING[priority] || JOB_PRIORITY_COLOR_MAPPING.LOW
}
