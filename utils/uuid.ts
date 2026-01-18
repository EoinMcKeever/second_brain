import uuid from 'react-native-uuid';

/**
 * Generate a unique UUID v4
 */
export function generateUuid(): string {
  return uuid.v4() as string;
}
