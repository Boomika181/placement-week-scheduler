import {
  ChangeType as PrismaChangeType,
  ReplanEventType as PrismaReplanEventType,
} from '@prisma/client';
import type { ReplanChange } from './types';

export type PersistableReplanChangeType =
  | Exclude<ReplanChange['changeType'], 'UNCHANGED'>
  | PrismaChangeType;

const CHANGE_TYPE_MAP: Record<PersistableReplanChangeType, PrismaChangeType> = {
  ROOM_SWAP: PrismaChangeType.MOVED_ROOM,
  TIME_SHIFT: PrismaChangeType.MOVED_TIME,
  PANEL_REASSIGN: PrismaChangeType.MOVED_PANEL,
  CANCELLED: PrismaChangeType.CANCELLED,
  UNSCHEDULED: PrismaChangeType.UNSCHEDULED,
  MOVED_ROOM: PrismaChangeType.MOVED_ROOM,
  MOVED_TIME: PrismaChangeType.MOVED_TIME,
  MOVED_PANEL: PrismaChangeType.MOVED_PANEL,
  REASSIGNED: PrismaChangeType.REASSIGNED,
};

const REPLAN_EVENT_TYPE_MAP: Record<string, PrismaReplanEventType> = {
  COMPANY_DELAY: PrismaReplanEventType.COMPANY_DELAY,
  COMPANY_LATE: PrismaReplanEventType.COMPANY_DELAY,
  PANEL_UNAVAILABLE: PrismaReplanEventType.PANEL_UNAVAILABLE,
  STUDENT_WITHDRAWAL: PrismaReplanEventType.STUDENT_WITHDRAWAL,
  STUDENT_WITHDRAWN: PrismaReplanEventType.STUDENT_WITHDRAWAL,
  ROOM_UNAVAILABLE: PrismaReplanEventType.ROOM_UNAVAILABLE,
  MANUAL_REPLAN: PrismaReplanEventType.MANUAL_REPLAN,
};

/**
 * Maps application-level replan change types (and canonical Prisma/domain ChangeType values)
 * to the Prisma ChangeType enum without unsafe casts.
 */
export function mapChangeTypeToPrisma(changeType: string): PrismaChangeType {
  if (changeType in CHANGE_TYPE_MAP) {
    return CHANGE_TYPE_MAP[changeType as PersistableReplanChangeType];
  }
  throw new Error(`Unsupported ScheduleChange changeType for persistence: "${changeType}"`);
}

/**
 * Maps application-level disruption/replan trigger types to the Prisma ReplanEventType enum.
 */
export function mapReplanEventTypeToPrisma(triggerType?: string): PrismaReplanEventType {
  if (!triggerType) {
    return PrismaReplanEventType.MANUAL_REPLAN;
  }
  if (triggerType in REPLAN_EVENT_TYPE_MAP) {
    return REPLAN_EVENT_TYPE_MAP[triggerType];
  }
  throw new Error(`Unsupported ReplanEvent type for persistence: "${triggerType}"`);
}

