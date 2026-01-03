import { useState, useEffect } from "react";
import { PageLayout } from "@/layouts";
import { Header, Input, Label, Button } from "@/components";
import { safeLocalStorage } from "@/lib/storage";
import { STORAGE_KEYS } from "@/config";
import { CheckCircle2, Loader2, SaveIcon } from "lucide-react";

const DevSpace = () => {
  const [apiKey, setApiKey] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Load API key on mount
  useEffect(() => {
    const loadApiKey = () => {
      setIsLoading(true);
      try {
        const storedApiKey = safeLocalStorage.getItem(STORAGE_KEYS.OPENAI_API_KEY);
        if (storedApiKey) {
          setApiKey(storedApiKey);
        }
      } catch (err) {
        console.error("Failed to load API key:", err);
        setError("Failed to load API key");
      } finally {
        setIsLoading(false);
      }
    };

    loadApiKey();
  }, []);

  const handleSave = async () => {
    if (!apiKey.trim()) {
      setError("OpenAI API key is required");
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      safeLocalStorage.setItem(STORAGE_KEYS.OPENAI_API_KEY, apiKey.trim());
      setSuccess("API key saved successfully");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to save API key";
      setError(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PageLayout title="Dev Space" description="Manage your dev space">
      <div className="space-y-6">
        <Header
          title="AI Configuration"
          description="AI and STT providers are hardcoded to OpenAI. Configure your API key below."
          isMainTitle
        />

        {/* API Key Input Section */}
        <div className="space-y-4">
          <div className="p-4 border rounded-lg bg-muted/30 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="apiKey" className="text-sm font-semibold">
                OpenAI API Key
              </Label>
              <Input
                id="apiKey"
                type="password"
                placeholder="Enter your OpenAI API key"
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  setError(null);
                  setSuccess(null);
                }}
                disabled={isLoading || isSaving}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">
                Your API key is stored locally and used for AI chat and transcription. Get your key from{" "}
                <a
                  href="https://platform.openai.com/api-keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline hover:text-primary/80"
                >
                  platform.openai.com/api-keys
                </a>
              </p>
            </div>

            {error && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md">
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}

            {success && (
              <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-md">
                <p className="text-sm text-green-600 dark:text-green-400 flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> {success}
                </p>
              </div>
            )}

            <Button
              onClick={handleSave}
              disabled={isLoading || isSaving || !apiKey.trim()}
              className="w-full"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" /> Saving...
                </>
              ) : (
                <>
                  <SaveIcon className="h-4 w-4 mr-2" /> Save API Key
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Provider Information */}
        <div className="p-4 border rounded-lg bg-muted/30">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold mb-1">AI Provider</h3>
              <p className="text-xs text-muted-foreground">
                OpenAI GPT-4o-mini
              </p>
              <p className="text-xs text-muted-foreground font-mono mt-1">
                https://api.openai.com/v1/chat/completions
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold mb-1">STT Provider</h3>
              <p className="text-xs text-muted-foreground">
                OpenAI Whisper
              </p>
              <p className="text-xs text-muted-foreground font-mono mt-1">
                https://api.openai.com/v1/audio/transcriptions
              </p>
            </div>
          </div>
        </div>
      </div>
    </PageLayout>
  );
};

export default DevSpace;
