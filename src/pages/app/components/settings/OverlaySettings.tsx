import { useState, useEffect, useRef } from "react";
import { Button, Switch, Card, Popover, PopoverTrigger, PopoverContent, Input } from "@/components";
import { SettingsIcon, RefreshCwIcon, CopyIcon, CheckIcon } from "lucide-react";
import { useApp } from "@/contexts";
import { getMeetingId, startNewMeeting, formatMeetingId, getCurrentMeetingId } from "@/lib/meeting-id";
import { useMeetingMode } from "@/hooks/useMeetingMode";

export const OverlaySettings = () => {
  const { customizable, toggleAlwaysOnTop, toggleAutostart, toggleScreenShareVisibility, setUserId } = useApp();
  const { currentMode, setMode } = useMeetingMode();
  const [isOpen, setIsOpen] = useState(false);
  const [meetingId, setMeetingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [userIdInput, setUserIdInput] = useState<string>("");
  const allowCloseRef = useRef(false);

  // Load meeting ID and user ID
  useEffect(() => {
    const loadData = async () => {
      // Load user ID from settings
      setUserIdInput(customizable.userId?.value || "");
      
      try {
        // Get or create meeting ID (will create via API if doesn't exist)
        const id = await getMeetingId();
        setMeetingId(id);
      } catch (error) {
        // Fallback to stored ID if API call fails
        const storedId = getCurrentMeetingId();
        setMeetingId(storedId);
      }
    };
    if (isOpen) {
      loadData();
    } else {
      // Just get stored ID when closed
      const storedId = getCurrentMeetingId();
      setMeetingId(storedId);
      setUserIdInput(customizable.userId?.value || "");
    }
  }, [isOpen, customizable.userId]);

  const handleStartNewMeeting = async () => {
    try {
      const newId = await startNewMeeting();
      setMeetingId(newId);
      // Optionally clear current session state here if needed
    } catch (error) {
      }
  };

  const handleCopyMeetingId = async () => {
    if (meetingId) {
      try {
        await navigator.clipboard.writeText(meetingId);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (error) {
        }
    }
  };

  const handleUserIdChange = (value: string) => {
    setUserIdInput(value);
    setUserId(value);
  };

  const handleOpenChange = (open: boolean) => {
    if (open) {
      // Always allow opening
      setIsOpen(true);
      allowCloseRef.current = false;
    } else {
      // Only allow closing if we explicitly allow it (button was clicked)
      if (allowCloseRef.current) {
        setIsOpen(false);
        allowCloseRef.current = false;
      }
      // Otherwise, ignore the close request (outside click) - keep it open
    }
  };

  const handleButtonClick = () => {
    // Mark that button was clicked so we can allow closing
    allowCloseRef.current = true;
    // Let Radix UI handle the toggle through onOpenChange
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange} modal={false}>
      <PopoverTrigger asChild>
        <Button
          size="icon"
          className="cursor-pointer relative z-10"
          title="Settings"
          type="button"
          onClick={handleButtonClick}
        >
          <SettingsIcon className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        className="w-80 p-3 space-y-3 text-xs !z-[9999] settings-popover"
        sideOffset={8}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          // Prevent closing when clicking outside - only close via settings button
          e.preventDefault();
        }}
        style={{ zIndex: 9999 }}
      >
        {/* User ID Section */}
        <div className="space-y-1.5">
          <h3 className="font-semibold text-xs">User ID</h3>
          <div className="space-y-1">
            <Input
              type="text"
              placeholder="Enter your user ID"
              value={userIdInput}
              onChange={(e) => handleUserIdChange(e.target.value)}
              className="w-full h-7 text-xs"
            />
            <p className="text-[10px] text-muted-foreground">
              Required for creating meetings
            </p>
          </div>
        </div>

        {/* Meeting ID Section */}
        <div className="space-y-1.5">
          <h3 className="font-semibold text-xs">Meeting ID</h3>
          <Card className="p-2 bg-muted/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-[10px] text-muted-foreground mb-0.5">Current Meeting</p>
                <p className="text-xs font-mono truncate">
                  {meetingId ? formatMeetingId(meetingId, 20) : "No meeting ID"}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6"
                  onClick={handleCopyMeetingId}
                  title="Copy meeting ID"
                >
                  {copied ? (
                    <CheckIcon className="h-3 w-3 text-green-500" />
                  ) : (
                    <CopyIcon className="h-3 w-3" />
                  )}
                </Button>
              </div>
            </div>
          </Card>
          <Button
            variant="outline"
            size="sm"
            className="w-full h-7 text-xs"
            onClick={handleStartNewMeeting}
          >
            <RefreshCwIcon className="h-3 w-3 mr-1.5" />
            Start New Meeting
          </Button>
        </div>

        <div className="border-t pt-3 space-y-3">
          {/* Meeting Mode Selection */}
          <div className="space-y-1.5">
            <h3 className="font-semibold text-xs">Meeting Mode</h3>
            <div className="space-y-1.5">
              <div className="flex items-center space-x-2">
                <input
                  type="radio"
                  id="mode-interview"
                  name="meeting-mode"
                  checked={currentMode === "interview"}
                  onChange={() => setMode("interview")}
                  className="w-3.5 h-3.5"
                />
                <label htmlFor="mode-interview" className="flex-1 cursor-pointer">
                  <div className="text-xs font-medium">Interview Mode</div>
                  <div className="text-[10px] text-muted-foreground">
                    Auto-responds after each question
                  </div>
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="radio"
                  id="mode-general"
                  name="meeting-mode"
                  checked={currentMode === "general"}
                  onChange={() => setMode("general")}
                  className="w-3.5 h-3.5"
                />
                <label htmlFor="mode-general" className="flex-1 cursor-pointer">
                  <div className="text-xs font-medium">General Meeting Mode</div>
                  <div className="text-[10px] text-muted-foreground">
                    AI listens, responds when needed or when you ask
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Always On Top */}
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-xs font-medium">Always On Top</p>
              <p className="text-[10px] text-muted-foreground">
                Window stays above all other applications
              </p>
            </div>
            <Switch
              checked={customizable.alwaysOnTop.isEnabled}
              onCheckedChange={toggleAlwaysOnTop}
            />
          </div>

          {/* Autostart */}
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-xs font-medium">Launch on Startup</p>
              <p className="text-[10px] text-muted-foreground">
                Automatically open on system start
              </p>
            </div>
            <Switch
              checked={customizable.autostart.isEnabled ?? true}
              onCheckedChange={toggleAutostart}
            />
          </div>

          {/* Screen Share Visibility */}
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-xs font-medium">Show on Screen Share</p>
              <p className="text-[10px] text-muted-foreground">
                Make window visible during screen sharing
              </p>
            </div>
            <Switch
              checked={customizable.screenShare.showOnScreenShare}
              onCheckedChange={toggleScreenShareVisibility}
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};

