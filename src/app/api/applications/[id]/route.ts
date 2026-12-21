import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { canEditApplicationStatus, isValidApplicationStatus } from "@/lib/applicationStatus"

export const dynamic = "force-dynamic";

function revalidateApplicationPaths(candidateId: string) {
  revalidatePath("/candidates")
  revalidatePath("/applications")
  revalidatePath("/")
  revalidatePath("/jobs")
  revalidatePath(`/candidates/${candidateId}`)
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const userRole = (session.user as { role?: string }).role
  if (!canEditApplicationStatus(userRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const { id } = await context.params;

  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 })
    }

    const { status, offeredCTC, expectedJoiningDate, interviewData, interviewOutcome } = body
    let statusChangeReason = body.statusChangeReason

    if (!isValidApplicationStatus(status)) {
      return NextResponse.json({ error: "Invalid application status" }, { status: 400 })
    }

    // Validate statusChangeReason logic
    if (status === 'REJECTED' || status === 'BACKED_OUT') {
      if (typeof statusChangeReason !== 'string' || statusChangeReason.trim() === '') {
        return NextResponse.json({ error: `A reason is required when changing status to ${status.replace('_', ' ')}` }, { status: 400 })
      }
      statusChangeReason = statusChangeReason.trim();
    } else {
      statusChangeReason = null;
    }

    // --- NOTIFICATION PRE-CHECK ---
    const previousApplication = await prisma.application.findUnique({
      where: { id },
      include: {
        job: true,
        candidate: true,
        placement: true
      }
    })

    if (!previousApplication) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 })
    }

    const isMeaningfulStatusChange = previousApplication.status !== status;
    const recruiterId = previousApplication.candidate.recruiterId;
    let computedRecruiterShare: number | null = null;
    let isShareAmountChanged = false;
    let newShareAmount: number | null = null;
    // ------------------------------

    // Financial Lock validation
    if (previousApplication.placement) {
      if (previousApplication.placement.recruiterPaymentStatus === 'PAID') {
        if (offeredCTC && offeredCTC !== previousApplication.offeredCTC) {
          return NextResponse.json({ error: "Financial values are locked because payouts have already been processed." }, { status: 400 })
        }
      }

      const existingOpsPayout = await prisma.operationsPayout.findUnique({
        where: { placementId: previousApplication.placement.id }
      })
      if (existingOpsPayout && existingOpsPayout.status === 'PAID') {
        if (offeredCTC && offeredCTC !== previousApplication.offeredCTC) {
          return NextResponse.json({ error: "Financial values are locked because payouts have already been processed." }, { status: 400 })
        }
      }
    }

    // If changing to SELECTED, handle Placement creation logic
    if (status === 'SELECTED') {
      const application = await prisma.application.findUnique({
        where: { id },
        include: {
          job: { include: { company: true } },
          candidate: { include: { recruiter: { select: { id: true, commissionPercentage: true } } } }
        }
      })

      if (!application) {
        return NextResponse.json({ error: "Application not found" }, { status: 404 })
      }

      // Need CTC to calculate placement values
      if (!offeredCTC && !application.offeredCTC) {
        return NextResponse.json({ error: "Offered CTC is required for Selected candidates" }, { status: 400 })
      }

      if (!expectedJoiningDate) {
        return NextResponse.json({ error: "Expected Joining Date is required for Selected candidates" }, { status: 400 })
      }

      const finalCTC = offeredCTC !== undefined && offeredCTC !== null ? Number(offeredCTC) : application.offeredCTC
      if (finalCTC === null || !Number.isFinite(finalCTC) || finalCTC <= 0) {
        return NextResponse.json({ error: "Offered CTC must be a valid positive number" }, { status: 400 })
      }
      const parsedJoiningDate = new Date(expectedJoiningDate)
      if (isNaN(parsedJoiningDate.getTime())) {
        return NextResponse.json({ error: "Expected Joining Date is invalid" }, { status: 400 })
      }

      // Commercial calculation variables
      const companyId = application.job.companyId;

      if (!companyId) {
        return NextResponse.json({ error: "Cannot create placement: Job is not associated with a company." }, { status: 400 })
      }

      const companyFeePct = application.job.company?.recruitmentFeePercentage || 0
      const recruiterCommPct = application.candidate.recruiter?.commissionPercentage || 0

      const placementValue = finalCTC * (companyFeePct / 100)
      const recruiterShare = placementValue * (recruiterCommPct / 100)
      const talentonusShare = placementValue - recruiterShare

      computedRecruiterShare = recruiterShare;

      // Check if share amount actually changed during this update
      if (previousApplication.placement && previousApplication.placement.recruiterShare !== recruiterShare) {
        isShareAmountChanged = true;
        newShareAmount = recruiterShare;
      }

      // Perform transaction: Update app status, CTC, and create/update Placement
      const updatedApplication = await prisma.$transaction(async (tx) => {
        const updated = await tx.application.update({
          where: { id },
          data: {
            status,
            statusChangeReason: null,
            offeredCTC: finalCTC
          },
        })

        // Handle explicit interview outcome if transitioning out of L1 or L2 scheduled stages
        if (interviewOutcome && (previousApplication.status === 'L1_SCHEDULED' || previousApplication.status === 'L2_SCHEDULED')) {
           if (!['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(interviewOutcome)) {
             throw new Error("Invalid interview outcome provided.");
           }
           const roundToUpdate = previousApplication.status === 'L1_SCHEDULED' ? 'L1' : 'L2';
           const scheduledInterviews = await tx.interview.findMany({
             where: { applicationId: id, round: roundToUpdate, status: 'SCHEDULED' }
           });

           if (scheduledInterviews.length > 0) {
             await tx.interview.updateMany({
               where: { applicationId: id, round: roundToUpdate, status: 'SCHEDULED' },
               data: { status: interviewOutcome }
             });
           }
        }


        // Clean up FINAL_ROUND_SCHEDULED if moving out of it, as it doesn't have explicit outcomes in the UI
        if (previousApplication.status === 'FINAL_ROUND_SCHEDULED') {
            await tx.interview.updateMany({
               where: { applicationId: id, round: 'FINAL_ROUND', status: 'SCHEDULED' },
               data: { status: 'CANCELLED' }
            });
        }


        const placement = await tx.placement.upsert({
          where: { applicationId: id },
          update: {
            offeredCTC: finalCTC,
            placementValue,
            recruiterCommissionPercentage: recruiterCommPct,
            recruiterShare,
            talentonusShare,
            status: 'SELECTED',
            expectedJoiningDate: parsedJoiningDate
          },
          create: {
            applicationId: id,
            candidateId: application.candidateId,
            companyId: companyId,
            jobId: application.jobId,
            recruiterId: application.candidate.recruiterId,
            offeredCTC: finalCTC,
            placementValue,
            recruiterCommissionPercentage: recruiterCommPct,
            recruiterShare,
            talentonusShare,
            status: 'SELECTED',
            expectedJoiningDate: parsedJoiningDate
          }
        })

        // Operations Payout Logic
        // Dynamically find the Associate Partner instead of relying on env vars
        const opsPartner = await tx.user.findFirst({ where: { role: 'ASSOCIATE_PARTNER' }, select: { id: true } });

        if (opsPartner) {
          const isSelfSourced = application.candidate.recruiterId === opsPartner.id;

          // Explicit requirement: if Roshni is the recruiter, operationsPayout is NOT created.
          if (!isSelfSourced) {
            const operationsShareAmount = talentonusShare * 0.25;

            const existingOpsPayout = await tx.operationsPayout.findUnique({
              where: { placementId: placement.id }
            });

            // Do not update amount if it's already PAID
            if (!existingOpsPayout || existingOpsPayout.status !== 'PAID') {
              const candidateName = `${application.candidate.firstName} ${application.candidate.lastName || ''}`.trim()
              const companyName = application.job.company?.name || 'Unknown Company'

              await tx.operationsPayout.upsert({
                where: { placementId: placement.id },
                update: {
                  amount: operationsShareAmount
                },
                create: {
                  placementId: placement.id,
                  associatePartnerId: opsPartner.id,
                  amount: operationsShareAmount,
                  candidateName: candidateName,
                  companyName: companyName
                }
              })
            }
          }
        }

        return updated
      })

      revalidateApplicationPaths(previousApplication.candidateId)
      return NextResponse.json(updatedApplication)
    }

    let finalUpdatedApplication: any = null;

    // If scheduling an interview, handle atomic update + creation
    if (['L1_SCHEDULED', 'L2_SCHEDULED', 'FINAL_ROUND_SCHEDULED'].includes(status) && interviewData) {
      if (!interviewData.interviewDate || !interviewData.mode || !interviewData.round) {
        return NextResponse.json({ error: "Missing required interview data." }, { status: 400 });
      }
      const parsedInterviewDate = new Date(interviewData.interviewDate)
      if (isNaN(parsedInterviewDate.getTime())) {
        return NextResponse.json({ error: "Invalid interview date." }, { status: 400 });
      }

      finalUpdatedApplication = await prisma.$transaction(async (tx) => {

        // Handle explicit interview outcome if transitioning out of L1 or L2 scheduled stages
        if (interviewOutcome && (previousApplication.status === 'L1_SCHEDULED' || previousApplication.status === 'L2_SCHEDULED')) {
           if (!['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(interviewOutcome)) {
             throw new Error("Invalid interview outcome provided.");
           }
           const roundToUpdate = previousApplication.status === 'L1_SCHEDULED' ? 'L1' : 'L2';
           const scheduledInterviews = await tx.interview.findMany({
             where: { applicationId: id, round: roundToUpdate, status: 'SCHEDULED' }
           });

           if (scheduledInterviews.length > 0) {
             await tx.interview.updateMany({
               where: { applicationId: id, round: roundToUpdate, status: 'SCHEDULED' },
               data: { status: interviewOutcome }
             });
           }
        }


        // Clean up FINAL_ROUND_SCHEDULED if moving out of it, as it doesn't have explicit outcomes in the UI
        if (previousApplication.status === 'FINAL_ROUND_SCHEDULED' && status !== 'FINAL_ROUND_SCHEDULED') {
            await tx.interview.updateMany({
               where: { applicationId: id, round: 'FINAL_ROUND', status: 'SCHEDULED' },
               data: { status: 'CANCELLED' }
            });
        }


        // Create the new Interview record
        await tx.interview.create({
          data: {
            applicationId: id,
            candidateId: previousApplication.candidateId,
            jobId: previousApplication.jobId,
            recruiterId: previousApplication.candidate.recruiterId,
            round: interviewData.round,
            mode: interviewData.mode,
            interviewDate: parsedInterviewDate,
            meetingLink: interviewData.meetingLink || null,
            status: "SCHEDULED"
          }
        });

        // Update application status
        const updated = await tx.application.update({
          where: { id },
          data: {
            status,
            statusChangeReason: null
          },
        });

        // Remove placement if moving backwards
        const placement = await tx.placement.findUnique({ where: { applicationId: id } });
        if (placement) {
          // Explicitly delete PENDING Operations Payouts
          await tx.operationsPayout.deleteMany({
            where: { placementId: placement.id, status: 'PENDING' }
          });
        }
        await tx.placement.deleteMany({
          where: { applicationId: id }
        });

        return updated;
      });

      // Jump to Notification logic (handled automatically below since status was changed)
    }
    // If changing to JOINED, update application and placement status to JOINED
    else if (status === 'JOINED') {
      finalUpdatedApplication = await prisma.$transaction(async (tx) => {
        const updated = await tx.application.update({
          where: { id },
          data: {
            status,
            statusChangeReason: null
          },
        })

        // Handle explicit interview outcome if transitioning out of L1 or L2 scheduled stages
        if (interviewOutcome && (previousApplication.status === 'L1_SCHEDULED' || previousApplication.status === 'L2_SCHEDULED')) {
           if (!['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(interviewOutcome)) {
             throw new Error("Invalid interview outcome provided.");
           }
           const roundToUpdate = previousApplication.status === 'L1_SCHEDULED' ? 'L1' : 'L2';
           const scheduledInterviews = await tx.interview.findMany({
             where: { applicationId: id, round: roundToUpdate, status: 'SCHEDULED' }
           });

           if (scheduledInterviews.length > 0) {
             await tx.interview.updateMany({
               where: { applicationId: id, round: roundToUpdate, status: 'SCHEDULED' },
               data: { status: interviewOutcome }
             });
           }
        }


        // Clean up FINAL_ROUND_SCHEDULED if moving out of it, as it doesn't have explicit outcomes in the UI
        if (previousApplication.status === 'FINAL_ROUND_SCHEDULED') {
            await tx.interview.updateMany({
               where: { applicationId: id, round: 'FINAL_ROUND', status: 'SCHEDULED' },
               data: { status: 'CANCELLED' }
            });
        }


        await tx.placement.updateMany({
          where: { applicationId: id },
          data: {
            status: 'JOINED',
            joiningDate: new Date()
          }
        })

        return updated
      })

      revalidateApplicationPaths(previousApplication.candidateId)
      return NextResponse.json(finalUpdatedApplication)
    } else {
      // Default status update (not SELECTED, JOINED, or NEW_INTERVIEW)
      finalUpdatedApplication = await prisma.$transaction(async (tx) => {
        const updated = await tx.application.update({
          where: { id },
          data: {
            status,
            statusChangeReason
          },
        })

        // Handle explicit interview outcome if transitioning out of L1 or L2 scheduled stages
        if (interviewOutcome && (previousApplication.status === 'L1_SCHEDULED' || previousApplication.status === 'L2_SCHEDULED')) {
           if (!['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(interviewOutcome)) {
             throw new Error("Invalid interview outcome provided.");
           }
           const roundToUpdate = previousApplication.status === 'L1_SCHEDULED' ? 'L1' : 'L2';
           const scheduledInterviews = await tx.interview.findMany({
             where: { applicationId: id, round: roundToUpdate, status: 'SCHEDULED' }
           });

           if (scheduledInterviews.length > 0) {
             await tx.interview.updateMany({
               where: { applicationId: id, round: roundToUpdate, status: 'SCHEDULED' },
               data: { status: interviewOutcome }
             });
           }
        }


        // Clean up FINAL_ROUND_SCHEDULED if moving out of it, as it doesn't have explicit outcomes in the UI
        if (previousApplication.status === 'FINAL_ROUND_SCHEDULED' && status !== 'FINAL_ROUND_SCHEDULED') {
            await tx.interview.updateMany({
               where: { applicationId: id, round: 'FINAL_ROUND', status: 'SCHEDULED' },
               data: { status: 'CANCELLED' }
            });
        }




        // If moving FROM Selected TO any other status (e.g., BACKED_OUT, REJECTED), remove placement
        const placement = await tx.placement.findUnique({ where: { applicationId: id } });
        if (placement) {
          await tx.operationsPayout.deleteMany({
            where: { placementId: placement.id, status: 'PENDING' }
          });
        }
        await tx.placement.deleteMany({
          where: { applicationId: id }
        })

        return updated
      })
    }

    // --- NOTIFICATION CREATION ---
    if (recruiterId) {
      const candidateName = `${previousApplication.candidate.firstName} ${previousApplication.candidate.lastName || ''}`.trim()

      // 1. Share Amount Change Notification
      if (isShareAmountChanged && newShareAmount !== null && !isMeaningfulStatusChange) {
        try {
          await prisma.notification.create({
            data: {
              userId: recruiterId,
              message: `Recruiter share for Candidate ${candidateName} has been updated to ₹${(newShareAmount as number).toLocaleString('en-IN')}.`,
              type: "SUCCESS",
            }
          })
        } catch (notifError) {
          console.error("Failed to create share update notification:", notifError)
        }
      }

      // 2. Status Change Notification
      if (isMeaningfulStatusChange) {
        let formattedStatus = status.replace(/_/g, ' ')
        if (status === 'L1_SCHEDULED') formattedStatus = 'L1 Schedule'
        else if (status === 'L2_SCHEDULED') formattedStatus = 'L2 Schedule'
        else if (status === 'FINAL_ROUND_SCHEDULED') formattedStatus = 'Final Round Schedule'
        else if (status === 'L1_CLEARED') formattedStatus = 'cleared L1'
        else if (status === 'L2_CLEARED') formattedStatus = 'cleared L2'
        else if (status === 'SCREENING') formattedStatus = 'the Screening stage'
        else if (status === 'SHORTLISTED') formattedStatus = 'Shortlisted'
        else if (status === 'SUBMITTED_TO_CLIENT') formattedStatus = 'Submitted to Client'
        else if (status === 'SUBMITTED') formattedStatus = 'Submitted'
        else if (status === 'REJECTED') formattedStatus = 'Rejected'
        else if (status === 'BACKED_OUT') formattedStatus = 'Backed Out'

        let type: "SUCCESS" | "ERROR" | "NEUTRAL" = "SUCCESS"
        let message = ""

        if (status === 'BACKED_OUT') {
          type = "ERROR"
          message = `Candidate ${candidateName} has backed out.${statusChangeReason ? `\nReason: ${statusChangeReason.trim()}` : ''}`
        } else if (status === 'REJECTED') {
          type = "ERROR"
          message = `Candidate ${candidateName} has been rejected.${statusChangeReason ? `\nReason: ${statusChangeReason.trim()}` : ''}`
        } else if ((status as string) === 'SELECTED') {
          if (computedRecruiterShare !== null) {
            message = `Candidate ${candidateName} has been selected. ₹${(computedRecruiterShare as number).toLocaleString('en-IN')} recruiter share has been generated.`
          } else {
            message = `Candidate ${candidateName} has been selected.`
          }
        } else if (status === 'JOINED') {
          message = `Candidate ${candidateName} has joined.`
        } else if (status === 'SCREENING') {
          message = `Candidate ${candidateName} is now in the Screening stage.`
        } else if (status === 'SHORTLISTED') {
          message = `Candidate ${candidateName} is now Shortlisted.`
        } else if (status === 'SUBMITTED_TO_CLIENT') {
          message = `Candidate ${candidateName} has been Submitted to Client.`
        } else if (status === 'L1_SCHEDULED') {
          message = `Candidate ${candidateName} is now in L1 Schedule.`
        } else if (status === 'L2_SCHEDULED') {
          message = `Candidate ${candidateName} is now in L2 Schedule.`
        } else if (status === 'FINAL_ROUND_SCHEDULED') {
          message = `Candidate ${candidateName} is now in Final Round Schedule.`
        } else if (status === 'L1_CLEARED') {
          message = `Candidate ${candidateName} has cleared L1.`
        } else if (status === 'L2_CLEARED') {
          message = `Candidate ${candidateName} has cleared L2.`
        } else {
          message = `Candidate ${candidateName} has been moved to ${formattedStatus}.`
        }

        try {
          await prisma.notification.create({
            data: {
              userId: recruiterId,
              message,
              type,
            }
          })
        } catch (notifError) {
          console.error("Failed to create status notification:", notifError)
        }
      }
    }
    // -----------------------------

    revalidateApplicationPaths(previousApplication.candidateId)
    return NextResponse.json(finalUpdatedApplication)
  } catch (error: any) {

    console.error("Application Update Error:", error)
    console.error("Error Name:", error.name)
    console.error("Error Message:", error.message)
    return NextResponse.json({ error: "Failed to update application status" }, { status: 500 })
  }
}
