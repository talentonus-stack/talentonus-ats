import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { SAFE_USER_SUMMARY_SELECT } from "@/lib/userSelects"
import { authOptions } from "@/lib/auth"
import AdminInterviewsClient from "./AdminInterviewsClient"

export default async function InterviewsPage() {
  const session = await getServerSession(authOptions)
  if (!session || !["ADMIN", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/login")
  }

  let interviews: any[] = []
  try {
    interviews = await prisma.interview.findMany({
      include: {
        application: true,
        candidate: true,
        job: { include: { company: true } },
        recruiter: { select: SAFE_USER_SUMMARY_SELECT },
      },
      orderBy: { createdAt: "desc" }
    })
  } catch (e) {
    console.error("Failed to load interviews", e)
  }

  const isAdmin = (session.user as any).role === "ADMIN"
  const useBrandTheme = isAdmin || (session.user as { role?: string }).role === "ASSOCIATE_PARTNER"

  return <AdminInterviewsClient initialInterviews={interviews} isAdmin={isAdmin} useBrandTheme={useBrandTheme} />
}
