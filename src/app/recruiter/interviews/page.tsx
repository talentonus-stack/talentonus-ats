import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { SAFE_USER_SUMMARY_SELECT } from "@/lib/userSelects"
import { authOptions } from "@/lib/auth"
import RecruiterInterviewsClient from "./RecruiterInterviewsClient"

export default async function RecruiterInterviewsPage() {
  const session = await getServerSession(authOptions)
  if (!session || !["RECRUITER", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/recruiter-login")
  }

  const recruiterId = (session.user as any).id

  let interviews: any[] = []
  try {
    interviews = await prisma.interview.findMany({
      where: { recruiterId },
      include: {
        application: true,
        candidate: true,
        job: { include: { company: true } },
        recruiter: { select: SAFE_USER_SUMMARY_SELECT },
      },
      orderBy: { createdAt: "desc" }
    })
  } catch (e) {
    console.error("Failed to load recruiter interviews", e)
  }

  return <RecruiterInterviewsClient initialInterviews={interviews} isRecruiter={(session.user as { role?: string }).role === "RECRUITER"} />
}
