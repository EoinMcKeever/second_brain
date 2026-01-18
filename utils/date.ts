import { format, formatDistanceToNow, isToday, isYesterday, isPast } from 'date-fns';

/**
 * Format a timestamp to a readable date string
 */
export function formatDate(timestamp: number): string {
  return format(timestamp, 'MMM d, yyyy');
}

/**
 * Format a timestamp to include time
 */
export function formatDateTime(timestamp: number): string {
  return format(timestamp, 'MMM d, yyyy h:mm a');
}

/**
 * Format a timestamp to a relative time (e.g., "2 hours ago")
 */
export function formatRelativeTime(timestamp: number): string {
  return formatDistanceToNow(timestamp, { addSuffix: true });
}

/**
 * Get a friendly date label (Today, Yesterday, or formatted date)
 */
export function getFriendlyDate(timestamp: number): string {
  if (isToday(timestamp)) {
    return 'Today';
  }
  if (isYesterday(timestamp)) {
    return 'Yesterday';
  }
  return formatDate(timestamp);
}

/**
 * Check if a timestamp is in the past
 */
export function isOverdue(timestamp: number): boolean {
  return isPast(timestamp);
}
