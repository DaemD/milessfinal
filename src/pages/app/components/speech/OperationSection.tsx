import { Card, Markdown } from "@/components";
import {
  BotIcon,
  HeadphonesIcon,
} from "lucide-react";
import { QuickActions } from "./QuickActions";
import { TranscriptionList } from "./TranscriptionList";
import { HelpButton } from "./HelpButton";
import { useMeetingMode } from "@/hooks";

interface TranscriptionChunk {
  text: string;
  timestamp: number;
  start: number;
  end: number;
}

type Props = {
  lastTranscription: string;
  lastAIResponse: string;
  isAIProcessing: boolean;
  isProcessing?: boolean;
  quickActions: string[];
  addQuickAction: (action: string) => void;
  removeQuickAction: (action: string) => void;
  isManagingQuickActions: boolean;
  setIsManagingQuickActions: (isManaging: boolean) => void;
  showQuickActions: boolean;
  setShowQuickActions: (show: boolean) => void;
  handleQuickActionClick: (action: string) => void;
  // General Meeting Mode props
  recentTranscriptions?: TranscriptionChunk[];
  handleHelpClick?: () => void;
};

export const OperationSection = ({
  lastTranscription,
  lastAIResponse,
  isAIProcessing,
  isProcessing = false,
  quickActions,
  addQuickAction,
  removeQuickAction,
  isManagingQuickActions,
  setIsManagingQuickActions,
  showQuickActions,
  setShowQuickActions,
  handleQuickActionClick,
  recentTranscriptions = [],
  handleHelpClick,
}: Props) => {
  const { currentMode } = useMeetingMode();

  // Mode-aware rendering
  const isGeneralMeetingMode = currentMode === "general";

  return (
    <div className="space-y-4">
      {isGeneralMeetingMode ? (
        // General Meeting Mode UI
        <>
          {/* Recent Transcriptions List */}
          {recentTranscriptions.length > 0 && (
            <TranscriptionList transcriptions={recentTranscriptions} />
          )}

          {/* Quick Actions */}
          <QuickActions
            actions={quickActions}
            onActionClick={handleQuickActionClick}
            onAddAction={addQuickAction}
            onRemoveAction={removeQuickAction}
            isManaging={isManagingQuickActions}
            setIsManaging={setIsManagingQuickActions}
            show={showQuickActions}
            setShow={setShowQuickActions}
          />

          {/* Help Button */}
          {handleHelpClick && (
            <HelpButton
              onClick={handleHelpClick}
              isLoading={isAIProcessing}
              disabled={recentTranscriptions.length === 0}
            />
          )}

          {/* Transcription (shown when quick action is clicked) */}
          {lastTranscription && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <HeadphonesIcon className="w-3 h-3" />
                <h3 className="font-semibold text-xs">Question</h3>
              </div>
              <Card className="p-3 bg-transparent">
                <p className="text-md leading-relaxed whitespace-pre-wrap">
                  {lastTranscription}
                </p>
              </Card>
            </div>
          )}

          {/* AI Response (only shows when AI responds proactively or via Help/Quick Actions) */}
          {(lastAIResponse || isAIProcessing) && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <BotIcon className="w-3 h-3" />
                <h3 className="font-semibold text-xs">AI Response</h3>
              </div>
              <Card className="p-3 bg-transparent">
                {isAIProcessing && !lastAIResponse ? (
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full animate-pulse" />
                    <p className="text-xs italic">Generating response...</p>
                  </div>
                ) : (
                  <p className="text-md leading-relaxed whitespace-pre-wrap">
                    {lastAIResponse ? (
                      <Markdown>{lastAIResponse}</Markdown>
                    ) : null}
                    {isAIProcessing && (
                      <span className="inline-block w-2 h-4 animate-pulse ml-1" />
                    )}
                  </p>
                )}
              </Card>
            </div>
          )}
        </>
      ) : (
        // Interview Mode UI (current implementation)
        <>
          {/* Transcription - Show immediately when available or show placeholder when processing */}
          {(lastTranscription || isProcessing) && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <HeadphonesIcon className="w-3 h-3" />
                <h3 className="font-semibold text-xs">Transcription</h3>
              </div>
              <Card className="p-3 bg-transparent">
                {isProcessing && !lastTranscription ? (
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full animate-pulse" />
                    <p className="text-xs italic">Transcribing audio...</p>
                  </div>
                ) : (
                  <p className="text-md leading-relaxed whitespace-pre-wrap">
                    {lastTranscription}
                  </p>
                )}
              </Card>
            </div>
          )}

          {/* AI Response */}
          {(lastAIResponse || isAIProcessing) && (
        <>
          <QuickActions
            actions={quickActions}
            onActionClick={handleQuickActionClick}
            onAddAction={addQuickAction}
            onRemoveAction={removeQuickAction}
            isManaging={isManagingQuickActions}
            setIsManaging={setIsManagingQuickActions}
            show={showQuickActions}
            setShow={setShowQuickActions}
          />
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <BotIcon className="w-3 h-3" />
              <h3 className="font-semibold text-xs">{`AI Assistant - answering to "${lastTranscription}"`}</h3>
            </div>
            <Card className="p-3 bg-transparent">
              {isAIProcessing && !lastAIResponse ? (
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full animate-pulse" />
                  <p className="text-xs italic">Generating response...</p>
                </div>
              ) : (
                <p className="text-md leading-relaxed whitespace-pre-wrap">
                  {lastAIResponse ? (
                    <Markdown>{lastAIResponse}</Markdown>
                  ) : null}
                  {isAIProcessing && (
                    <span className="inline-block w-2 h-4 animate-pulse ml-1" />
                  )}
                </p>
              )}
            </Card>
          </div>
        </>
          )}
        </>
      )}
    </div>
  );
};
