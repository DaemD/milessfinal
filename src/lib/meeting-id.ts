/**
 * Meeting ID utility functions
 * Creates and manages meeting IDs via API, stored in localStorage
 */

import { fetch as tauriFetch } from "@tauri-apps/plugin-http";
import { getCustomizableState } from "./storage/customizable.storage";

const MEETING_ID_KEY = "meeting_id";
const MEETINGS_API_URL = "https://meetpmap-production.up.railway.app/api/meetings";

/**
 * Get user ID from settings
 * @returns The user ID or throws error if not set
 */
function getUserId(): string {
  const customizable = getCustomizableState();
  const userId = customizable.userId?.value?.trim();
  
  if (!userId) {
    throw new Error("User ID is not set. Please set it in Settings.");
  }
  
  return userId;
}

/**
 * Create a new meeting via API
 * @returns The new meeting ID
 */
async function createMeetingViaAPI(): Promise<string> {
  try {
    const userId = getUserId();
    
    const response = await tauriFetch(MEETINGS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        user_id: userId,
      }),
    });

    if (!response.ok) {
      let errorText = "";
      try {
        errorText = await response.text();
      } catch {}
      throw new Error(
        `Failed to create meeting: ${response.status} ${response.statusText}${
          errorText ? ` - ${errorText}` : ""
        }`
      );
    }

    const result = await response.json();

    if (result.status !== "success" || !result.meeting?.id) {
      throw new Error(
        result.error || "Failed to get meeting ID from API response"
      );
    }

    const meetingId = result.meeting.id;
    return meetingId;
  } catch (error) {
    throw error;
  }
}

/**
 * Get current meeting ID, creating one via API if it doesn't exist
 * @returns The meeting ID
 */
export async function getMeetingId(): Promise<string> {
  let meetingId = localStorage.getItem(MEETING_ID_KEY);
  if (!meetingId) {
    // First call - create meeting via API
    meetingId = await createMeetingViaAPI();
    localStorage.setItem(MEETING_ID_KEY, meetingId);
  }
  return meetingId;
}

/**
 * Start a new meeting by creating a new meeting via API
 * @returns The new meeting ID
 */
export async function startNewMeeting(): Promise<string> {
  const newMeetingId = await createMeetingViaAPI();
  localStorage.setItem(MEETING_ID_KEY, newMeetingId);
  return newMeetingId;
}

/**
 * Get current meeting ID without generating one
 * @returns The meeting ID or null if it doesn't exist
 */
export function getCurrentMeetingId(): string | null {
  return localStorage.getItem(MEETING_ID_KEY);
}

/**
 * Format meeting ID for display (truncated)
 */
export function formatMeetingId(meetingId: string, maxLength: number = 12): string {
  if (meetingId.length <= maxLength) {
    return meetingId;
  }
  return `${meetingId.substring(0, maxLength)}...`;
}

