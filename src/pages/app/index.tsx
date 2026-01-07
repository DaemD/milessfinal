import { useState } from "react";
import { Card, Updater, DragButton, Button } from "@/components";
import { SystemAudio } from "./components/speech";
import { Completion } from "./components/completion";
import { StatusIndicator } from "./components/speech/StatusIndicator";
import { OverlaySettings } from "./components/settings";
import { useApp } from "@/hooks";
import { useMeetingMode } from "@/hooks";
import { RefreshCwIcon, CheckIcon } from "lucide-react";
import { ErrorBoundary } from "react-error-boundary";
import { ErrorLayout } from "@/layouts";
import { startNewMeeting } from "@/lib/meeting-id";

const App = () => {
  const { isHidden, systemAudio } = useApp();
  const { currentMode } = useMeetingMode();
  const [isCreatingMeeting, setIsCreatingMeeting] = useState(false);
  const [meetingCreated, setMeetingCreated] = useState(false);

  const handleNewMeeting = async () => {
    try {
      setIsCreatingMeeting(true);
      setMeetingCreated(false);
      await startNewMeeting();
      setMeetingCreated(true);
      // Reset success indicator after 2 seconds
      setTimeout(() => {
        setMeetingCreated(false);
      }, 2000);
    } catch (error) {
      setMeetingCreated(false);
    } finally {
      setIsCreatingMeeting(false);
    }
  };

  return (
    <ErrorBoundary
      fallbackRender={() => {
        return <ErrorLayout isCompact />;
      }}
      resetKeys={["app-error"]}
      onReset={() => {
        // Reset error boundary
      }}
    >
      <div
        className={`w-screen h-screen flex overflow-hidden justify-center items-start ${
          isHidden ? "hidden pointer-events-none" : ""
        }`}
      >
        <Card className="w-full flex flex-row items-center gap-2 p-2 relative">
          <SystemAudio {...systemAudio} />
          {systemAudio?.capturing ? (
            <div className="flex flex-row items-center gap-2 flex-shrink-0">
              {/* Mode Indicator */}
              <div className="px-2 py-1 rounded text-xs font-medium bg-muted text-muted-foreground">
                {currentMode === "interview" ? "Interview" : "Meeting"}
              </div>
              <StatusIndicator
                setupRequired={systemAudio.setupRequired}
                error={systemAudio.error}
                isProcessing={systemAudio.isProcessing}
                isAIProcessing={systemAudio.isAIProcessing}
                capturing={systemAudio.capturing}
              />
            </div>
          ) : null}

          <div className="w-full flex flex-row gap-2 items-center relative">
            <Completion isHidden={isHidden} />
            <Button
              size="icon"
              className="cursor-pointer relative overflow-visible"
              title="Start New Meeting"
              onClick={handleNewMeeting}
              disabled={isCreatingMeeting}
            >
              {isCreatingMeeting ? (
                <RefreshCwIcon className="h-4 w-4 animate-spin" />
              ) : meetingCreated ? (
                <>
                  <CheckIcon className="h-4 w-4 relative z-10" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="absolute w-8 h-8 rounded-full bg-green-500/30 animate-ping" />
                    <div className="absolute w-6 h-6 rounded-full bg-green-500/40 animate-ping" style={{ animationDelay: '0.2s' }} />
                  </div>
                </>
              ) : (
                <RefreshCwIcon className="h-4 w-4" />
              )}
            </Button>
            <OverlaySettings />
          </div>

          <Updater />
          <DragButton />
        </Card>
      </div>
    </ErrorBoundary>
  );
};

export default App;
