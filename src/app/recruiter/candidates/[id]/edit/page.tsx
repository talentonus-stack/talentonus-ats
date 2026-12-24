import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { authOptions } from "@/lib/auth"
import NewCandidateClientForm from "../../new/NewCandidateClientForm"

export const dynamic = "force-dynamic"

export default async function EditCandidatePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session || !["RECRUITER", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/recruiter-login")
  }

  const { id } = await params

  let candidate: any = null
  let jobs: any[] = []

  try {
    const [fetchedCandidate, fetchedJobs] = await Promise.all([
      prisma.candidate.findUnique({
        where: { id },
        select: {
          id: true,
          recruiterId: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          currentLocation: true,
          experience: true,
          currentSalary: true,
          expectedSalary: true,
          noticePeriod: true,
          skills: true,
          portfolioUrl: true,
          remarks: true,
          applications: {
            select: {
              jobId: true,
            },
          },
        },
      }),
      prisma.job.findMany({
        where: { status: "OPEN" },
        select: {
          id: true,
          title: true,
          location: true,
        },
        orderBy: { postedDate: "desc" },
      }),
    ])
    candidate = fetchedCandidate
    jobs = fetchedJobs
  } catch (error) {
    console.error("Failed to load candidate or jobs for editing", error)
  }

  if (!candidate || candidate.recruiterId !== (session.user as any).id) {
    redirect("/recruiter/candidates")
  }

  // Pre-select job if an application exists
  const jobId = candidate?.applications?.[0]?.jobId || ""

  return (
    <div className="animate-fade-in max-w-4xl mx-auto">
            {candidate && (
        <NewCandidateClientForm activeJobs={jobs} jobId={jobId} existingCandidate={candidate} isRecruiter={(session.user as { role?: string }).role === "RECRUITER"} />
      )}
    </div>
  )
}
