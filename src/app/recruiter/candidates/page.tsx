import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import Link from "next/link"
import { authOptions } from "@/lib/auth"
import CandidateListingClient from "./CandidateListingClient"
import PageHeader from "@/components/PageHeader"
import { Users } from "lucide-react"

export default async function RecruiterCandidatesPage() {
  const session = await getServerSession(authOptions)
  if (!session || !["RECRUITER", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/recruiter-login")
  }

  const recruiterId = (session.user as any).id

  let candidates: any[] = []
  try {
    candidates = await prisma.candidate.findMany({
      where: { recruiterId, status: "ACTIVE" },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        createdAt: true,
        currentLocation: true,
        experience: true,
        currentSalary: true,
        expectedSalary: true,
        noticePeriod: true,
        skills: true,
        remarks: true,
        resumeUrl: true,
        resumeFileName: true,
        portfolioUrl: true,
        applications: {
          select: {
            id: true,
            status: true,
            statusChangeReason: true,
            job: { select: { title: true } },
            placement: { select: { expectedJoiningDate: true } },
          },
        },
        updateRequests: {
          where: { status: "OPEN" },
          select: {
            id: true,
            requestText: true,
            priority: true,
            createdAt: true,
            requestedBy: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" }
        }
      },
      orderBy: { createdAt: "desc" }
    })
  } catch (e) {
    console.error("Failed to load recruiter candidates", e)
  }

  const isRecruiter = (session.user as { role?: string }).role === "RECRUITER"

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="My Candidates"
        description="Track candidates you have submitted."
        icon={Users}
        action={
          <Link
            href="/recruiter/candidates/new"
            className={`inline-flex items-center rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors ${
              isRecruiter
                ? "bg-[#D91035] text-[#FFFFFF] hover:brightness-90"
                : "bg-accent text-primary hover:bg-accent-hover shadow-[0_0_15px_rgba(170,255,0,0.2)] hover:shadow-[0_0_20px_rgba(170,255,0,0.4)]"
            }`}
          >
            Submit Candidate
          </Link>
        }
      />
      <CandidateListingClient candidates={candidates} isRecruiter={isRecruiter} />
    </div>
  )
}
