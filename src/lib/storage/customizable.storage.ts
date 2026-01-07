import { STORAGE_KEYS } from "@/config";

export type CursorType = "invisible" | "default" | "auto";

export type MeetingMode = "interview" | "general";

export interface CustomizableState {
  appIcon: {
    isVisible: boolean;
  };
  alwaysOnTop: {
    isEnabled: boolean;
  };
  autostart: {
    isEnabled: boolean;
  };
  cursor: {
    type: CursorType;
  };
  screenShare: {
    showOnScreenShare: boolean;
  };
  meetingMode: {
    mode: MeetingMode;
  };
  userId: {
    value: string;
  };
}

export const DEFAULT_CUSTOMIZABLE_STATE: CustomizableState = {
  appIcon: { isVisible: true },
  alwaysOnTop: { isEnabled: true }, // Enabled by default
  autostart: { isEnabled: true },
  cursor: { type: "default" },
  screenShare: { showOnScreenShare: false }, // Hidden by default
  meetingMode: { mode: "interview" }, // Default to interview mode
  userId: { value: "" }, // User ID for meeting creation
};

/**
 * Get customizable state from localStorage
 */
export const getCustomizableState = (): CustomizableState => {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.CUSTOMIZABLE);
    if (!stored) {
      return DEFAULT_CUSTOMIZABLE_STATE;
    }

    const parsedState = JSON.parse(stored);

    return {
      appIcon: parsedState.appIcon || DEFAULT_CUSTOMIZABLE_STATE.appIcon,
      alwaysOnTop:
        parsedState.alwaysOnTop || DEFAULT_CUSTOMIZABLE_STATE.alwaysOnTop,
      autostart: parsedState.autostart || DEFAULT_CUSTOMIZABLE_STATE.autostart,
      cursor: parsedState.cursor || DEFAULT_CUSTOMIZABLE_STATE.cursor,
      screenShare: parsedState.screenShare || DEFAULT_CUSTOMIZABLE_STATE.screenShare,
      meetingMode: parsedState.meetingMode || DEFAULT_CUSTOMIZABLE_STATE.meetingMode,
      userId: parsedState.userId || DEFAULT_CUSTOMIZABLE_STATE.userId,
    };
  } catch (error) {
    return DEFAULT_CUSTOMIZABLE_STATE;
  }
};

/**
 * Save customizable state to localStorage
 */
export const setCustomizableState = (state: CustomizableState): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.CUSTOMIZABLE, JSON.stringify(state));
  } catch (error) {
    }
};

/**
 * Update app icon visibility
 */
export const updateAppIconVisibility = (
  isVisible: boolean
): CustomizableState => {
  const currentState = getCustomizableState();
  const newState = { ...currentState, appIcon: { isVisible } };
  setCustomizableState(newState);
  return newState;
};

/**
 * Update always on top state
 */
export const updateAlwaysOnTop = (isEnabled: boolean): CustomizableState => {
  const currentState = getCustomizableState();
  const newState = { ...currentState, alwaysOnTop: { isEnabled } };
  setCustomizableState(newState);
  return newState;
};

/**
 * Update cursor type
 */
export const updateCursorType = (type: CursorType): CustomizableState => {
  const currentState = getCustomizableState();
  const newState = { ...currentState, cursor: { type } };
  setCustomizableState(newState);
  return newState;
};

/**
 * Update autostart state
 */
export const updateAutostart = (isEnabled: boolean): CustomizableState => {
  const currentState = getCustomizableState();
  const newState = { ...currentState, autostart: { isEnabled } };
  setCustomizableState(newState);
  return newState;
};

/**
 * Update screen share visibility state
 */
export const updateScreenShareVisibility = (
  showOnScreenShare: boolean
): CustomizableState => {
  const currentState = getCustomizableState();
  const newState = { ...currentState, screenShare: { showOnScreenShare } };
  setCustomizableState(newState);
  return newState;
};

/**
 * Update meeting mode
 */
export const updateMeetingMode = (mode: MeetingMode): CustomizableState => {
  const currentState = getCustomizableState();
  const newState = { ...currentState, meetingMode: { mode } };
  setCustomizableState(newState);
  return newState;
};

/**
 * Update user ID
 */
export const updateUserId = (value: string): CustomizableState => {
  const currentState = getCustomizableState();
  const newState = { ...currentState, userId: { value } };
  setCustomizableState(newState);
  return newState;
};
