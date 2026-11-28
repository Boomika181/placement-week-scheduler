import prisma, { checkDatabaseConnection } from '../db';
import { placementRepository } from '../../db/repository';
import { ReplanChange } from './types';
import { mapChangeTypeToPrisma, mapReplanEventTypeToPrisma } from './change-type-mapper';

export class ReplanAuditor {
  static async persistChanges(
    replanId: string,
    triggerType: string,
    reason: string,
    changes: ReplanChange[]
  ) {
    const isConnected = await checkDatabaseConnection();
    const persistableChanges = changes.filter((c) => c.changeType !== 'UNCHANGED');
    const prismaEventType = mapReplanEventTypeToPrisma(triggerType);

    if (isConnected) {
      return await prisma.$transaction(
        async (tx) => {
          // 1. Create ReplanEvent
          const event = await tx.replanEvent.create({
            data: {
              id: replanId,
              type: prismaEventType,
              description: reason,
            },
          });

          // 2. Apply Changes to Interviews and Create ScheduleChanges
          const sortedChanges = [...persistableChanges].sort((a, b) => a.interviewId.localeCompare(b.interviewId));

          for (const change of sortedChanges) {
            const prismaChangeType = mapChangeTypeToPrisma(change.changeType);

            if (change.changeType === 'UNSCHEDULED' || change.changeType === 'CANCELLED') {
              await tx.interview.update({
                where: { id: change.interviewId },
                data: {
                  status: change.changeType === 'CANCELLED' ? 'CANCELLED' : 'FAILED',
                  unscheduledReason: change.changeType === 'UNSCHEDULED' ? change.reason : null,
                },
              });
            } else {
              await tx.interview.update({
                where: { id: change.interviewId },
                data: {
                  roomId: change.newRoomId,
                  panelId: change.newPanelId,
                  startTime: change.newStartTime!,
                  endTime: change.newEndTime!,
                  status: 'SCHEDULED',
                  unscheduledReason: null,
                },
              });
            }

            // Create ScheduleChange record with explicit Prisma ChangeType mapping
            await tx.scheduleChange.create({
              data: {
                replanEventId: event.id,
                interviewId: change.interviewId,
                changeType: prismaChangeType,
                oldRoomId: change.oldRoomId,
                newRoomId: change.newRoomId,
                oldPanelId: change.oldPanelId,
                newPanelId: change.newPanelId,
                oldStartTime: change.oldStartTime,
                newStartTime: change.newStartTime,
                reason: change.reason,
                affectedStudent: change.studentId,
                affectedCompany: change.companyId,
              },
            });
          }

          return event;
        },
        {
          timeout: 30000,
        }
      );
    } else {
      // In-Memory Repository Persistence
      const repoChanges = persistableChanges.map((c) => ({
        interviewId: c.interviewId,
        changeType: mapChangeTypeToPrisma(c.changeType),
        beforeState: {
          roomId: c.oldRoomId,
          panelId: c.oldPanelId,
          startTime: c.oldStartTime || new Date(),
          studentId: c.studentId,
          companyId: c.companyId,
        },
        afterState: {
          roomId: c.newRoomId,
          panelId: c.newPanelId,
          startTime: c.newStartTime || new Date(),
          studentId: c.studentId,
          companyId: c.companyId,
        },
        reason: c.reason,
        createdAt: new Date(),
      }));

      const currentInterviews = await placementRepository.getInterviews();
      const updatedInterviewsMap = new Map();

      for (const inv of currentInterviews) {
        const change = persistableChanges.find((ch) => ch.interviewId === inv.id);
        if (change) {
          if (change.changeType === 'UNSCHEDULED' || change.changeType === 'CANCELLED') {
            updatedInterviewsMap.set(inv.id, {
              ...inv,
              status: change.changeType === 'CANCELLED' ? 'CANCELLED' : 'FAILED',
              unscheduledReason: change.reason,
            });
          } else {
            updatedInterviewsMap.set(inv.id, {
              ...inv,
              roomId: change.newRoomId || inv.roomId,
              panelId: change.newPanelId || inv.panelId,
              startTime: change.newStartTime || inv.startTime,
              endTime: change.newEndTime || inv.endTime,
              status: 'SCHEDULED',
            });
          }
        }
      }

      const updatedInterviews = Array.from(updatedInterviewsMap.values());

      return await placementRepository.saveReplanTransaction(
        {
          type: prismaEventType as any,
          description: reason,
          affectedInterviewsCount: persistableChanges.length,
          executionTimeMs: 15,
          frozenInterviewsCount: 0,
          rescheduledCount: persistableChanges.length,
          cancelledCount: 0,
          validated: true,
          timestamp: new Date(),
        },
        repoChanges as any,
        updatedInterviews
      );
    }
  }
}
