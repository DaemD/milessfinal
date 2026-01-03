import { useState, useEffect } from "react";
import { Input, Label, Button, Header } from "@/components";
import { saveUserSettings, getUserSettings } from "@/lib/database/user-settings.action";

export const UserSettings = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Load existing user settings on mount
  useEffect(() => {
    const loadUserSettings = async () => {
      setIsLoading(true);
      try {
        const settings = await getUserSettings();
        if (settings) {
          setUsername(settings.username);
          setEmail(settings.email);
        }
      } catch (err) {
        console.error("Failed to load user settings:", err);
        setError("Failed to load user settings");
      } finally {
        setIsLoading(false);
      }
    };

    loadUserSettings();
  }, []);

  const handleSave = async () => {
    if (!username.trim()) {
      setError("Username is required");
      return;
    }

    if (!email.trim()) {
      setError("Email is required");
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError("Please enter a valid email address");
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await saveUserSettings({
        username: username.trim(),
        email: email.trim(),
      });
      
      setSuccess("Settings saved successfully");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to save settings";
      setError(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div id="user-settings" className="space-y-4">
      <Header
        title="User Settings"
        description="Configure your user information. Username will be used as user_id when sending transcriptions."
        isMainTitle
      />

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="username" className="text-sm font-medium">
            Username
          </Label>
          <Input
            id="username"
            type="text"
            placeholder="Enter your username"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setError(null);
              setSuccess(null);
            }}
            disabled={isLoading || isSaving}
            className="w-full"
          />
          <p className="text-xs text-muted-foreground">
            This will be used as user_id in transcription requests
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email" className="text-sm font-medium">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
              setSuccess(null);
            }}
            disabled={isLoading || isSaving}
            className="w-full"
          />
        </div>

        {error && (
          <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md">
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        {success && (
          <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-md">
            <p className="text-sm text-green-600 dark:text-green-400">{success}</p>
          </div>
        )}

        <Button
          onClick={handleSave}
          disabled={isLoading || isSaving || !username.trim() || !email.trim()}
          className="w-full"
        >
          {isSaving ? "Saving..." : "Save Settings"}
        </Button>
      </div>
    </div>
  );
};

