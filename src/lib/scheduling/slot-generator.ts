import { SchedulingCompany, TimeSlot } from './types';

// Base reference date for placement week: Monday, Oct 12, 2026
const BASE_YEAR = 2026;
const BASE_MONTH = 9; // October (0-indexed)
const BASE_DAY = 12; // Monday Day 1

/**
 * Converts "HH:MM" 24-hour string to minutes from 00:00 (e.g. "09:30" -> 570)
 */
export function timeStringToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(':');
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  return hours * 60 + minutes;
}

/**
 * Converts minutes from 00:00 to "HH:MM" string (e.g. 570 -> "09:30")
 */
export function minutesToTimeString(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/**
 * Formats start and end minutes into human-readable range (e.g. "09:00 - 09:45")
 */
export function formatTimeRange(startMinutes: number, endMinutes: number): string {
  return `${minutesToTimeString(startMinutes)} - ${minutesToTimeString(endMinutes)}`;
}

/**
 * Constructs a precise Date object for a given placement day and minute offset
 */
export function createSlotDate(day: number, minutes: number): Date {
  const date = new Date(Date.UTC(BASE_YEAR, BASE_MONTH, BASE_DAY + (day - 1)));
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  date.setUTCHours(hours, mins, 0, 0);
  return date;
}

/**
 * Generates all candidate time slots for a company using 15-minute granularity.
 * 
 * Rules:
 * - Candidate start times must be spaced at 15-minute increments (e.g. 09:00, 09:15, 09:30, 09:45, 10:00).
 * - End time is calculated as start time + company.interviewDuration.
 * - The entire interval [start, end] must fit completely within [company.startTime, company.endTime].
 * - Allows back-to-back interviews (e.g., 09:00-09:45 and 09:45-10:30).
 */
export function generateCompanyTimeSlots(
  company: SchedulingCompany,
  stepGranularityMinutes: number = 15
): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const windowStart = timeStringToMinutes(company.startTime || '09:00');
  const windowEnd = timeStringToMinutes(company.endTime || '18:00');
  const duration = company.interviewDuration || 45;
  const day = company.day || 1;

  for (let start = windowStart; start + duration <= windowEnd; start += stepGranularityMinutes) {
    const end = start + duration;
    slots.push({
      day,
      startTime: minutesToTimeString(start),
      endTime: minutesToTimeString(end),
      startMinutes: start,
      endMinutes: end,
      startDate: createSlotDate(day, start),
      endDate: createSlotDate(day, end),
    });
  }

  return slots;
}

/**
 * Checks if two time intervals [startA, endA) and [startB, endB) overlap.
 * Back-to-back intervals (e.g. 540-585 and 585-630) do NOT overlap.
 */
export function isOverlapping(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): boolean {
  return Math.max(startA, startB) < Math.min(endA, endB);
}
