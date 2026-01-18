/**
 * Network connectivity monitor using NetInfo
 * Monitors network state for future backend sync integration
 */
import NetInfo, { NetInfoState, NetInfoSubscription } from '@react-native-community/netinfo';
import type { NetworkState } from '@/types/sync';

type NetworkListener = (state: NetworkState) => void;

class NetworkMonitor {
  private state: NetworkState = {
    isOnline: false,
    isWifi: false,
  };
  private listeners: Set<NetworkListener> = new Set();
  private subscription: NetInfoSubscription | null = null;
  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized) return;

    try {
      const initialState = await NetInfo.fetch();
      this.updateState(initialState);

      this.subscription = NetInfo.addEventListener((state) => {
        this.updateState(state);
      });

      this.initialized = true;
    } catch (error) {
      console.warn('Network monitor initialization failed:', error);
      // Default to online in case of error
      this.state = { isOnline: true, isWifi: false };
      this.initialized = true;
    }
  }

  private updateState(netInfoState: NetInfoState): void {
    this.state = {
      isOnline: netInfoState.isConnected ?? false,
      isWifi: netInfoState.type === 'wifi',
    };
    this.notifyListeners();
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.state));
  }

  getState(): NetworkState {
    return { ...this.state };
  }

  subscribe(listener: NetworkListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async refresh(): Promise<NetworkState> {
    const state = await NetInfo.fetch();
    this.updateState(state);
    return this.state;
  }

  cleanup(): void {
    if (this.subscription) {
      this.subscription();
      this.subscription = null;
    }
    this.listeners.clear();
    this.initialized = false;
  }
}

export const networkMonitor = new NetworkMonitor();
