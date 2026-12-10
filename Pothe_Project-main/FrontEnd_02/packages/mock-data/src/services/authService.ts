import { User, UserRole } from '../types';

export const DEMO_USERS: Record<string, User> = {
  passenger: {
    id: 'user-pax-1',
    name: 'Ramim Azad',
    phone: '+880 1712-345678',
    email: 'ramim@example.com',
    role: 'passenger',
    isVerified: true,
  },
  checker: {
    id: 'user-chk-8801',
    name: 'Rahim Uddin',
    phone: '+880 1812-345678',
    role: 'checker',
    isVerified: true,
    assignedCheckpointId: 'cp-mirpur-10',
    assignedRouteId: 'route-7',
    shift: '6:00 AM – 2:00 PM (Morning)',
  },
  bus_owner: {
    id: 'user-owner-1',
    name: 'Al-Haj Rafiqul Islam',
    phone: '+880 1912-345678',
    email: 'rafiqul@thikanabus.com',
    role: 'bus_owner',
    company: 'Thikana Paribahan',
    isVerified: true,
  },
  government: {
    id: 'user-gov-1',
    name: 'Dr. Shahabuddin Ahmed',
    phone: '+880 1512-345678',
    email: 'planning@dtca.gov.bd',
    role: 'government',
    isVerified: true,
  },
};

export class MockAuthService {
  private static STORAGE_KEY = 'pothe_auth_user';

  static getCurrentUser(fallbackRole: UserRole = 'passenger'): User {
    const raw = localStorage.getItem(this.STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        // ignore
      }
    }
    return DEMO_USERS[fallbackRole] || DEMO_USERS.passenger;
  }

  static setCurrentUser(user: User): void {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(user));
  }

  static logout(): void {
    localStorage.removeItem(this.STORAGE_KEY);
  }

  static getDemoUser(role: UserRole): User {
    return DEMO_USERS[role] || DEMO_USERS.passenger;
  }
}
