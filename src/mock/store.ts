import {
  demoPosts,
  demoComments,
  demoUser,
  demoDexPayments,
  demoNotifications,
  demoChainCasts,
} from "./data/fixtures";

const CURRENT_USER_STORAGE_KEY = "zelario.mock.currentUser";
const CURRENT_USER_KEYS_STORAGE_KEY = "zelario.mock.currentUserKeys";

type StoredUserRecord = typeof demoUser;

function getUserKey(user: StoredUserRecord): string {
  if (user.walletAddress) {
    return `wallet:${user.walletAddress.toLowerCase()}`;
  }

  return `user:${user._id || user.email}`;
}

function getStoredUserKeys(): string[] {
  if (!canUseStorage()) {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(CURRENT_USER_KEYS_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredUserKeys(keys: string[]) {
  if (!canUseStorage()) {
    return;
  }

  try {
    window.localStorage.setItem(CURRENT_USER_KEYS_STORAGE_KEY, JSON.stringify(keys));
  } catch {
    // Ignore storage failures in demo mode.
  }
}

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function loadStoredCurrentUser() {
  if (!canUseStorage()) {
    return { ...demoUser };
  }

  try {
    const activeKey = window.localStorage.getItem(CURRENT_USER_STORAGE_KEY);
    if (!activeKey) {
      return { ...demoUser };
    }

    const stored = window.localStorage.getItem(activeKey);
    if (!stored) {
      return { ...demoUser };
    }

    const parsed = JSON.parse(stored) as StoredUserRecord;
    return {
      ...demoUser,
      ...parsed,
      dailyCheckin: {
        ...demoUser.dailyCheckin,
        ...(parsed.dailyCheckin ?? {}),
      },
    };
  } catch {
    return { ...demoUser };
  }
}

function persistCurrentUser(user: typeof demoUser) {
  if (!canUseStorage()) {
    return;
  }

  try {
    const key = getUserKey(user);
    const existingKeys = getStoredUserKeys();
    const nextKeys = existingKeys.includes(key)
      ? existingKeys
      : [key, ...existingKeys];

    window.localStorage.setItem(key, JSON.stringify(user));
    window.localStorage.setItem(CURRENT_USER_STORAGE_KEY, key);
    saveStoredUserKeys(nextKeys);
  } catch {
    // Ignore storage failures in demo mode.
  }
}

function readPersistedUser(key: string): StoredUserRecord | null {
  if (!canUseStorage()) {
    return null;
  }

  try {
    const stored = window.localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as StoredUserRecord) : null;
  } catch {
    return null;
  }
}

export const mockStore = {
  currentUser: loadStoredCurrentUser(),
  posts: [...demoPosts],
  comments: [...demoComments],
  dexPayments: [...demoDexPayments],
  notifications: [...demoNotifications],
  chainCasts: [...demoChainCasts],
  hiddenNftTokenIds: [] as string[],
  nftReports: [] as Array<{
    _id: string;
    tokenId: string;
    reason: string;
    detailedReason?: string;
    status: string;
    createdAt: number;
  }>,

  setCurrentUser(user: typeof demoUser) {
    mockStore.currentUser = user;
    persistCurrentUser(user);
  },

  rehydrateUser(user: StoredUserRecord) {
    const persisted = readPersistedUser(getUserKey(user));
    if (!persisted) {
      return user;
    }

    return {
      ...user,
      ...persisted,
      dailyCheckin: {
        ...user.dailyCheckin,
        ...(persisted.dailyCheckin ?? {}),
      },
    };
  },

  persistCurrentUser() {
    persistCurrentUser(mockStore.currentUser);
  },

  getHiddenTokenIds: () => [...mockStore.hiddenNftTokenIds],
  setTokenHidden(tokenId: string, hidden: boolean) {
    if (hidden && !mockStore.hiddenNftTokenIds.includes(tokenId)) {
      mockStore.hiddenNftTokenIds.push(tokenId);
    } else if (!hidden) {
      mockStore.hiddenNftTokenIds = mockStore.hiddenNftTokenIds.filter(
        (id) => id !== tokenId
      );
    }
  },
  getNftReports: () => [...mockStore.nftReports],
  addNftReport(report: Omit<(typeof mockStore.nftReports)[0], "_id">) {
    const entry = { ...report, _id: `report-${Date.now()}` };
    mockStore.nftReports = [entry, ...mockStore.nftReports];
    return entry;
  },
  resolveReport(id: string) {
    mockStore.nftReports = mockStore.nftReports.map((r) =>
      r._id === id ? { ...r, status: "solved" } : r
    );
  },
};
