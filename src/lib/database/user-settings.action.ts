import { getDatabase } from "./config";

/**
 * User settings type
 */
export interface UserSettings {
  id: number;
  username: string;
  email: string;
  created_at: number;
  updated_at: number;
}

/**
 * User settings input type
 */
export interface UserSettingsInput {
  username: string;
  email: string;
}

/**
 * Get user settings (returns first user or null)
 */
export async function getUserSettings(): Promise<UserSettings | null> {
  const db = await getDatabase();
  const result = await db.select<UserSettings[]>(
    "SELECT * FROM user_settings ORDER BY id ASC LIMIT 1"
  );
  return result[0] || null;
}

/**
 * Save or update user settings
 */
export async function saveUserSettings(
  input: UserSettingsInput
): Promise<UserSettings> {
  const db = await getDatabase();

  // Validate input
  const username = input.username.trim();
  const email = input.email.trim();

  if (!username) {
    throw new Error("Username cannot be empty");
  }

  if (!email) {
    throw new Error("Email cannot be empty");
  }

  // Check if user settings already exist
  const existing = await getUserSettings();

  if (existing) {
    // Update existing user settings
    await db.execute(
      "UPDATE user_settings SET username = ?, email = ?, updated_at = strftime('%s', 'now') WHERE id = ?",
      [username, email, existing.id]
    );

    const updated = await db.select<UserSettings[]>(
      "SELECT * FROM user_settings WHERE id = ?",
      [existing.id]
    );

    if (!updated[0]) {
      throw new Error("Failed to retrieve updated user settings");
    }

    return updated[0];
  } else {
    // Insert new user settings
    const result = await db.execute(
      "INSERT INTO user_settings (username, email) VALUES (?, ?)",
      [username, email]
    );

    const inserted = await db.select<UserSettings[]>(
      "SELECT * FROM user_settings WHERE id = ?",
      [result.lastInsertId]
    );

    if (!inserted[0]) {
      throw new Error("Failed to retrieve created user settings");
    }

    return inserted[0];
  }
}

