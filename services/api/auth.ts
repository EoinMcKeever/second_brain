/**
 * Authentication Service Stub
 * Placeholder for future backend authentication
 * Currently returns unauthenticated state
 */
import type { AuthState, User, LoginRequest, RegisterRequest } from '@/types/api';

class AuthService {
  private state: AuthState = {
    isAuthenticated: false,
    user: null,
    tokens: null,
  };

  async init(): Promise<void> {
    // No-op: Backend auth not yet implemented
  }

  getState(): AuthState {
    return { ...this.state };
  }

  async login(_credentials: LoginRequest): Promise<{ success: boolean; error?: string }> {
    // Backend auth not yet implemented
    return { success: false, error: 'Authentication not available yet' };
  }

  async register(_data: RegisterRequest): Promise<{ success: boolean; error?: string }> {
    // Backend auth not yet implemented
    return { success: false, error: 'Registration not available yet' };
  }

  async logout(): Promise<void> {
    this.state = {
      isAuthenticated: false,
      user: null,
      tokens: null,
    };
  }

  async getAccessToken(): Promise<string | null> {
    return null;
  }

  async refreshTokens(): Promise<boolean> {
    return false;
  }
}

export const authService = new AuthService();
