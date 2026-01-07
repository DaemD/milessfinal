import { useEffect, useState, useCallback, useRef } from "react";
import { useWindowResize, useGlobalShortcuts, useMeetingMode } from ".";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { fetch as tauriFetch } from "@tauri-apps/plugin-http";
import { useApp } from "@/contexts";
import {
  DEFAULT_QUICK_ACTIONS,
  STORAGE_KEYS,
} from "@/config";
import {
  safeLocalStorage,
} from "@/lib";
import { getMeetingId } from "@/lib/meeting-id";

// VAD Configuration interface matching Rust
export interface VadConfig {
  enabled: boolean;
  hop_size: number;
  sensitivity_rms: number;
  peak_threshold: number;
  silence_chunks: number;
  min_speech_chunks: number;
  pre_speech_chunks: number;
  noise_gate_threshold: number;
  max_recording_duration_secs: number;
}

// OPTIMIZED VAD defaults - more sensitive to catch all speech
const DEFAULT_VAD_CONFIG: VadConfig = {
  enabled: true,
  hop_size: 1024,
  sensitivity_rms: 0.008, // More sensitive - catches quieter speech
  peak_threshold: 0.025, // Lower threshold - catches more speech
  silence_chunks: 40, // ~0.9s of required silence (slightly faster)
  min_speech_chunks: 7, // ~0.16s - captures short answers (not very short)
  pre_speech_chunks: 12, // ~0.27s - enough to catch word start
  noise_gate_threshold: 0.002, // Lower noise gate - less aggressive filtering
  max_recording_duration_secs: 180, // 3 minutes default
};



export type useSystemAudioType = ReturnType<typeof useSystemAudio>;

// Transcription chunk interface for General Meeting Mode
interface TranscriptionChunk {
  text: string;
  timestamp: number;
  start: number;
  end: number;
}

export function useSystemAudio() {
  const { resizeWindow } = useWindowResize();
  const globalShortcuts = useGlobalShortcuts();
  const { currentMode } = useMeetingMode();
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAIProcessing, setIsAIProcessing] = useState(false);
  const [lastTranscription, setLastTranscription] = useState<string>("");
  const [lastAIResponse, setLastAIResponse] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [setupRequired, setSetupRequired] = useState<boolean>(false);
  const [quickActions, setQuickActions] = useState<string[]>([]);
  const [isManagingQuickActions, setIsManagingQuickActions] =
    useState<boolean>(false);
  const [showQuickActions, setShowQuickActions] = useState<boolean>(true);
  const [vadConfig, setVadConfig] = useState<VadConfig>(DEFAULT_VAD_CONFIG);
  const [recordingProgress, setRecordingProgress] = useState<number>(0); // For continuous mode
  const [isContinuousMode, setIsContinuousMode] = useState<boolean>(false);
  const [isRecordingInContinuousMode, setIsRecordingInContinuousMode] =
    useState<boolean>(false);
  const [stream, setStream] = useState<MediaStream | null>(null); // for audio visualizer
  const streamRef = useRef<MediaStream | null>(null);

  // General Meeting Mode state
  const [recentTranscriptions, setRecentTranscriptions] = useState<TranscriptionChunk[]>([]);
  const chunkIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const generalMeetingAudioChunksRef = useRef<Array<{ audio: string; start: number; end: number }>>([]);
  const generalMeetingStartTimeRef = useRef<number | null>(null);

  // Context management states
  const [useSystemPrompt, setUseSystemPrompt] = useState<boolean>(true);
  const [contextContent, setContextContent] = useState<string>("");

  const {
    systemPrompt,
    selectedAudioDevices,
  } = useApp();
  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const speechStartTimeRef = useRef<number | null>(null);
  const speechEndTimeRef = useRef<number | null>(null);
  const sessionStartTimeRef = useRef<number | null>(null);

  // Load context settings and VAD config from localStorage on mount
  useEffect(() => {
    const savedContext = safeLocalStorage.getItem(
      STORAGE_KEYS.SYSTEM_AUDIO_CONTEXT
    );
    if (savedContext) {
      try {
        const parsed = JSON.parse(savedContext);
        setUseSystemPrompt(parsed.useSystemPrompt ?? true);
        setContextContent(parsed.contextContent ?? "");
      } catch (error) {
        }
    }

    // Load VAD config
    const savedVadConfig = safeLocalStorage.getItem("vad_config");
    if (savedVadConfig) {
      try {
        const parsed = JSON.parse(savedVadConfig);
        setVadConfig(parsed);
      } catch (error) {
        }
    }
  }, []);

  // Load quick actions from localStorage on mount
  useEffect(() => {
    const savedActions = safeLocalStorage.getItem(
      STORAGE_KEYS.SYSTEM_AUDIO_QUICK_ACTIONS
    );
    if (savedActions) {
      try {
        const parsed = JSON.parse(savedActions);
        setQuickActions(parsed);
      } catch (error) {
        setQuickActions(DEFAULT_QUICK_ACTIONS);
      }
    } else {
      setQuickActions(DEFAULT_QUICK_ACTIONS);
    }
  }, []);

  // Track speech start time for local API
  useEffect(() => {
    let speechStartUnlisten: (() => void) | undefined;

    const setupSpeechStartListener = async () => {
      try {
        speechStartUnlisten = await listen("speech-start", () => {
          speechStartTimeRef.current = Date.now();
        });
      } catch (err) {
        }
    };

    setupSpeechStartListener();

    return () => {
      if (speechStartUnlisten) speechStartUnlisten();
    };
  }, []);

  // Handle continuous recording progress events AND error events
  useEffect(() => {
    let progressUnlisten: (() => void) | undefined;
    let startUnlisten: (() => void) | undefined;
    let stopUnlisten: (() => void) | undefined;
    let errorUnlisten: (() => void) | undefined;
    let discardedUnlisten: (() => void) | undefined;

    const setupContinuousListeners = async () => {
      try {
        // Progress updates (every second)
        progressUnlisten = await listen("recording-progress", (event) => {
          const seconds = event.payload as number;
          setRecordingProgress(seconds);
        });

        // Recording started
        startUnlisten = await listen("continuous-recording-start", () => {
          setRecordingProgress(0);
          setIsRecordingInContinuousMode(true);
        });

        // Recording stopped
        stopUnlisten = await listen("continuous-recording-stopped", () => {
          setRecordingProgress(0);
          setIsRecordingInContinuousMode(false);
        });

        // Audio encoding errors
        errorUnlisten = await listen("audio-encoding-error", (event) => {
          const errorMsg = event.payload as string;
          setError(`Failed to process audio: ${errorMsg}`);
          setIsProcessing(false);
          setIsAIProcessing(false);
          setIsRecordingInContinuousMode(false);
        });

        // Speech discarded (too short)
        discardedUnlisten = await listen("speech-discarded", () => {
          // Speech discarded - expected behavior
        });
      } catch (err) {
        }
    };

    setupContinuousListeners();

    return () => {
      if (progressUnlisten) progressUnlisten();
      if (startUnlisten) startUnlisten();
      if (stopUnlisten) stopUnlisten();
      if (errorUnlisten) errorUnlisten();
      if (discardedUnlisten) discardedUnlisten();
    };
  }, []);

  // Handle single speech detection event (both VAD and continuous modes)
  useEffect(() => {
    let speechUnlisten: (() => void) | undefined;

    const setupEventListener = async () => {
      try {
        speechUnlisten = await listen("speech-detected", async (event) => {
          try {
            if (!capturing) return;

            // Capture end time when silence is detected (when this event fires)
            speechEndTimeRef.current = Date.now();

            const base64Audio = event.payload as string;

            setIsProcessing(true);
            setError("");

            try {
              // Get username and timestamps
              // Use sessionStartTime as fallback if speech-start event didn't fire
              const startTime = speechStartTimeRef.current || sessionStartTimeRef.current;
              const endTime = speechEndTimeRef.current;
              const sessionStartTime = sessionStartTimeRef.current;

              if (startTime === null || endTime === null || sessionStartTime === null) {
                throw new Error("Timestamps not available");
              }

              // Get meeting ID (creates one via API if it doesn't exist)
              const meetingId = await getMeetingId();

              // Convert timestamps from milliseconds to seconds relative to session start
              const startSeconds = (startTime - sessionStartTime) / 1000.0;
              const endSeconds = (endTime - sessionStartTime) / 1000.0;

              // Call backend transcription endpoint
              const transcribeResponse = await tauriFetch(
                "https://meetpmap-production.up.railway.app/api/transcribe",
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    audio: base64Audio,
                    meeting_id: meetingId,
                    start: startSeconds,
                    end: endSeconds,
                  }),
                }
              );

              if (!transcribeResponse.ok) {
                let errorText = "";
                try {
                  errorText = await transcribeResponse.text();
                } catch {}
                throw new Error(
                  `Transcription failed: ${transcribeResponse.status} ${transcribeResponse.statusText}${
                    errorText ? ` - ${errorText}` : ""
                  }`
                );
              }

              const transcribeResult = await transcribeResponse.json();

              if (transcribeResult.status !== "success" || !transcribeResult.transcription) {
                throw new Error(
                  transcribeResult.error || "Failed to get transcription from backend"
                );
              }

              const transcription = transcribeResult.transcription.trim();

              if (!transcription) {
                setError("Received empty transcription");
                setIsProcessing(false);
                return;
              }

              // Display transcription immediately
              setLastTranscription(transcription);
              setIsProcessing(false); // Hide transcription loading
              setError("");

              // Reset times for next segment
              speechStartTimeRef.current = null;
              speechEndTimeRef.current = null;

              // In General Meeting Mode, add to recent transcriptions
              if (currentMode === "general") {
                const chunk: TranscriptionChunk = {
                  text: transcription,
                  timestamp: Date.now(),
                  start: startSeconds,
                  end: endSeconds,
                };
                setRecentTranscriptions((prev) => {
                  const updated = [...prev, chunk];
                  return updated.slice(-10); // Keep only last 10 chunks
                });
              }

              // Only call AI in Interview Mode
              // General Meeting Mode handles AI responses via Help button only
              if (currentMode === "interview") {
                await processWithAI(transcription);
              }
            } catch (transcribeError: any) {
              setError(transcribeError.message || "Failed to transcribe audio");
              setIsPopoverOpen(true);
              setIsProcessing(false);
            }
          } catch (err) {
            setError("Failed to process speech");
          } finally {
            setIsProcessing(false);
          }
        });
      } catch (err) {
        setError("Failed to setup speech listener");
      }
    };

    setupEventListener();

    return () => {
      if (speechUnlisten) speechUnlisten();
    };
  }, [
    capturing,
    currentMode,
    useSystemPrompt,
    systemPrompt,
    contextContent,
  ]);

  // Context management functions
  const saveContextSettings = useCallback(
    (usePrompt: boolean, content: string) => {
      try {
        const contextSettings = {
          useSystemPrompt: usePrompt,
          contextContent: content,
        };
        safeLocalStorage.setItem(
          STORAGE_KEYS.SYSTEM_AUDIO_CONTEXT,
          JSON.stringify(contextSettings)
        );
      } catch (error) {
        }
    },
    []
  );

  const updateUseSystemPrompt = useCallback(
    (value: boolean) => {
      setUseSystemPrompt(value);
      saveContextSettings(value, contextContent);
    },
    [contextContent, saveContextSettings]
  );

  const updateContextContent = useCallback(
    (content: string) => {
      setContextContent(content);
      saveContextSettings(useSystemPrompt, content);
    },
    [useSystemPrompt, saveContextSettings]
  );

  // Quick actions management
  const saveQuickActions = useCallback((actions: string[]) => {
    try {
      safeLocalStorage.setItem(
        STORAGE_KEYS.SYSTEM_AUDIO_QUICK_ACTIONS,
        JSON.stringify(actions)
      );
    } catch (error) {
      }
  }, []);

  const addQuickAction = useCallback(
    (action: string) => {
      if (action && !quickActions.includes(action)) {
        const newActions = [...quickActions, action];
        setQuickActions(newActions);
        saveQuickActions(newActions);
      }
    },
    [quickActions, saveQuickActions]
  );

  const removeQuickAction = useCallback(
    (action: string) => {
      const newActions = quickActions.filter((a) => a !== action);
      setQuickActions(newActions);
      saveQuickActions(newActions);
    },
    [quickActions, saveQuickActions]
  );


  // Start continuous recording manually
  const startContinuousRecording = useCallback(async () => {
    try {
      setRecordingProgress(0);
      setError("");

      // Set session start time for relative timestamps
      const now = Date.now();
      sessionStartTimeRef.current = now;
      // Initialize speech start time as fallback
      speechStartTimeRef.current = now;

      const deviceId =
        selectedAudioDevices.output !== "default"
          ? selectedAudioDevices.output
          : null;

      // Start a new continuous recording session
      await invoke<string>("start_system_audio_capture", {
        vadConfig: vadConfig,
        deviceId: deviceId,
      });
    } catch (err) {
      setError(`Failed to start recording: ${err}`);
    }
  }, [vadConfig, selectedAudioDevices.output]);

  // Ignore current recording (stop without transcription)
  const ignoreContinuousRecording = useCallback(async () => {
    try {
      if (!isContinuousMode || !isRecordingInContinuousMode) return;

      // Stop the capture without processing
      await invoke<string>("stop_system_audio_capture");

      // Reset states
      setRecordingProgress(0);
      setIsProcessing(false);
      setIsRecordingInContinuousMode(false);
    } catch (err) {
      setError(`Failed to ignore recording: ${err}`);
    }
  }, [isContinuousMode, isRecordingInContinuousMode]);

  // Send 15-second audio chunk for transcription (General Meeting Mode)
  // Note: This function is kept for future use when backend supports time-based chunking
  // eslint-disable-next-line @typescript-eslint/no-unused-vars

  // Handle Help button click (General Meeting Mode)
  const handleHelpClick = useCallback(async () => {
    if (currentMode !== "general" || !capturing) return;

    try {
      setIsAIProcessing(true);
      setError("");

      const meetingId = await getMeetingId();

      // Call AI - backend will use stored transcriptions for this meeting_id
      const aiResponse = await tauriFetch(
        "https://meetpmap-production.up.railway.app/api/chat/ask",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            question: "Please provide insights based on the meeting so far.",
            meeting_id: meetingId,
          }),
        }
      );

      if (!aiResponse.ok) {
        let errorText = "";
        try {
          errorText = await aiResponse.text();
        } catch {}
        throw new Error(
          `AI request failed: ${aiResponse.status} ${aiResponse.statusText}${
            errorText ? ` - ${errorText}` : ""
          }`
        );
      }

      const aiResult = await aiResponse.json();

      if (aiResult.status !== "success" || !aiResult.answer) {
        throw new Error(aiResult.error || "Failed to get AI response from backend");
      }

      setLastAIResponse(aiResult.answer);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to get AI response"
      );
    } finally {
      setIsAIProcessing(false);
    }
  }, [currentMode, capturing, recentTranscriptions]);

  // AI Processing function
  const processWithAI = useCallback(
    async (
      transcription: string
    ) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      abortControllerRef.current = new AbortController();
      const signal = abortControllerRef.current.signal;

      try {
        setIsAIProcessing(true);
        setLastAIResponse("");
        setError("");

        // Get meeting ID (creates one via API if it doesn't exist)
        const meetingId = await getMeetingId();

        // Check if aborted before making request
        if (signal.aborted) {
          return;
        }

        // Call backend /api/chat/ask endpoint
        const aiResponse = await tauriFetch(
          "https://meetpmap-production.up.railway.app/api/chat/ask",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              question: transcription,
              meeting_id: meetingId,
            }),
            signal,
          }
        );

        // Check if aborted after request
        if (signal.aborted) {
          return;
        }

        if (!aiResponse.ok) {
          let errorText = "";
          try {
            errorText = await aiResponse.text();
          } catch {}
          throw new Error(
            `AI request failed: ${aiResponse.status} ${aiResponse.statusText}${
              errorText ? ` - ${errorText}` : ""
            }`
          );
        }

        const aiResult = await aiResponse.json();

        if (aiResult.status !== "success" || !aiResult.answer) {
          throw new Error(aiResult.error || "Failed to get AI response from backend");
        }

        const fullResponse = aiResult.answer;

        // Display AI response
        setLastAIResponse(fullResponse);
      } catch (err) {
        if (!signal.aborted) {
          setError(
            err instanceof Error ? err.message : "Failed to get AI response"
          );
        }
      } finally {
        setIsAIProcessing(false);
        // No auto-restart - user manually controls when to start next recording
      }
    },
    []
  );

  const handleQuickActionClick = useCallback(async (action: string) => {
    setError("");
    
    if (currentMode === "general") {
      // General Meeting Mode: Send the question to AI API
      if (!capturing) return;
      
      try {
        setIsAIProcessing(true);
        setLastTranscription(action); // Show the action as if it were a transcription
        
        const meetingId = await getMeetingId();

        // Call AI with the specific question - backend will use stored transcriptions for this meeting_id
        const aiResponse = await tauriFetch(
          "https://meetpmap-production.up.railway.app/api/chat/ask",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              question: action,
              meeting_id: meetingId,
            }),
          }
        );

        if (!aiResponse.ok) {
          let errorText = "";
          try {
            errorText = await aiResponse.text();
          } catch {}
          throw new Error(
            `AI request failed: ${aiResponse.status} ${aiResponse.statusText}${
              errorText ? ` - ${errorText}` : ""
            }`
          );
        }

        const aiResult = await aiResponse.json();

        if (aiResult.status !== "success" || !aiResult.answer) {
          throw new Error(aiResult.error || "Failed to get AI response from backend");
        }

        setLastAIResponse(aiResult.answer);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to get AI response"
        );
      } finally {
        setIsAIProcessing(false);
      }
    } else {
      // Interview Mode: Use existing processWithAI
      setLastTranscription(action); // Show the action as if it were a transcription
      await processWithAI(action);
    }
  }, [currentMode, capturing, processWithAI]);

  const startCapture = useCallback(async () => {
    try {
      setError("");

      const hasAccess = await invoke<boolean>("check_system_audio_access");
      if (!hasAccess) {
        setSetupRequired(true);
        setIsPopoverOpen(true);
        return;
      }

      setCapturing(true);
      setIsPopoverOpen(true);
      setRecordingProgress(0);

      // Branch based on meeting mode
      if (currentMode === "general") {
        // General Meeting Mode: Use VAD to detect speech, collect transcriptions, AI responds via Help button only
        setIsContinuousMode(false);
        setIsRecordingInContinuousMode(false);
        
        // Clear previous transcriptions
        setRecentTranscriptions([]);
        generalMeetingAudioChunksRef.current = [];
        generalMeetingStartTimeRef.current = Date.now();

        // Stop any existing capture
        await invoke<string>("stop_system_audio_capture");

        // Set session start time for relative timestamps
        sessionStartTimeRef.current = Date.now();

        const deviceId =
          selectedAudioDevices.output !== "default"
            ? selectedAudioDevices.output
            : null;

        // Start capture with VAD (we still need VAD to detect speech chunks)
        // But we won't auto-call AI - only collect transcriptions
        await invoke<string>("start_system_audio_capture", {
          vadConfig: vadConfig,
          deviceId: deviceId,
        });
      } else {
        // Interview Mode: Use VAD as before
        const isContinuous = !vadConfig.enabled;
        setIsContinuousMode(isContinuous);
        setRecordingProgress(0);

        // If continuous mode (VAD disabled)
        if (isContinuous) {
          setIsRecordingInContinuousMode(false);
          return;
        }

        // VAD mode: Start recording immediately
        // Stop any existing capture
        await invoke<string>("stop_system_audio_capture");

        // Set session start time for relative timestamps
        sessionStartTimeRef.current = Date.now();

        const deviceId =
          selectedAudioDevices.output !== "default"
            ? selectedAudioDevices.output
            : null;

        // Start capture with VAD config
        await invoke<string>("start_system_audio_capture", {
          vadConfig: vadConfig,
          deviceId: deviceId,
        });
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
      setIsPopoverOpen(true);
    }
  }, [vadConfig, selectedAudioDevices.output, currentMode]);

  const stopCapture = useCallback(async () => {
    try {
      // Abort any ongoing AI requests
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }

      // Clear intervals for General Meeting Mode
      if (chunkIntervalRef.current) {
        clearInterval(chunkIntervalRef.current);
        chunkIntervalRef.current = null;
      }

      // Stop the audio capture
      await invoke<string>("stop_system_audio_capture");

      // Reset ALL states
      setCapturing(false);
      setIsProcessing(false);
      setIsAIProcessing(false);
      setIsContinuousMode(false);
      setIsRecordingInContinuousMode(false);
      setRecordingProgress(0);
      setLastTranscription("");
      setLastAIResponse("");
      setError("");
      setIsPopoverOpen(false);
      
      // Clear General Meeting Mode state
      setRecentTranscriptions([]);
      generalMeetingAudioChunksRef.current = [];
      generalMeetingStartTimeRef.current = null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(`Failed to stop capture: ${errorMessage}`);
      }
  }, []);

  // Manual stop for continuous recording
  const manualStopAndSend = useCallback(async () => {
    try {
      if (!isContinuousMode) {
        return;
      }

      // Show processing state immediately
      setIsProcessing(true);

      // Trigger manual stop event
      await invoke("manual_stop_continuous");
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(`Failed to manually stop: ${errorMessage}`);
      setIsProcessing(false); // Clear processing state on error
      }
  }, [isContinuousMode]);

  const handleSetup = useCallback(async () => {
    try {
      const platform = navigator.platform.toLowerCase();

      if (platform.includes("mac") || platform.includes("win")) {
        await invoke("request_system_audio_access");
      }

      // Delay to give the user time to grant permissions in the system dialog.
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const hasAccess = await invoke<boolean>("check_system_audio_access");
      if (hasAccess) {
        setSetupRequired(false);
        await startCapture();
      } else {
        setSetupRequired(true);
        setError("Permission not granted. Please try the manual steps.");
      }
    } catch (err) {
      setError("Failed to request access. Please try the manual steps below.");
      setSetupRequired(true);
    }
  }, [startCapture]);

  useEffect(() => {
    const shouldOpenPopover =
      capturing ||
      setupRequired ||
      isProcessing ||
      isAIProcessing ||
      !!lastTranscription ||
      !!lastAIResponse ||
      !!error;
    setIsPopoverOpen(shouldOpenPopover);
    resizeWindow(shouldOpenPopover);
  }, [
    capturing,
    setupRequired,
    isProcessing,
    isAIProcessing,
    lastTranscription,
    lastAIResponse,
    error,
    resizeWindow,
  ]);

  useEffect(() => {
    globalShortcuts.registerSystemAudioCallback(async () => {
      if (capturing) {
        await stopCapture();
      } else {
        await startCapture();
      }
    });
  }, [startCapture, stopCapture]);

  // Manage microphone stream for audio visualizer
  useEffect(() => {
    const getStream = async () => {
      if (capturing) {
        try {
          const mediaStream = await navigator.mediaDevices.getUserMedia({
            audio: true,
          });
          streamRef.current = mediaStream;
          setStream(mediaStream);
        } catch (error) {
          }
      } else {
        // Stop all tracks when not capturing
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }
        setStream(null);
      }
    };

    getStream();
  }, [capturing]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      // Clean up stream on unmount
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      invoke("stop_system_audio_capture").catch(() => { });
    };
  }, []);


  // Update VAD configuration
  const updateVadConfiguration = useCallback(async (config: VadConfig) => {
    try {
      setVadConfig(config);
      safeLocalStorage.setItem("vad_config", JSON.stringify(config));
      await invoke("update_vad_config", { config });
    } catch (error) {
      }
  }, []);

  useEffect(() => {
    if (capturing) {
      setIsContinuousMode(!vadConfig.enabled);

      if (!vadConfig.enabled) {
        setIsRecordingInContinuousMode(false);
      }
    }
  }, [vadConfig.enabled, capturing]);

  // Keyboard arrow key support for scrolling (local shortcut)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isPopoverOpen) return;

      const scrollElement = scrollAreaRef.current?.querySelector(
        "[data-radix-scroll-area-viewport]"
      ) as HTMLElement;

      if (!scrollElement) return;

      const scrollAmount = 100; // pixels to scroll

      if (e.key === "ArrowDown") {
        e.preventDefault();
        scrollElement.scrollBy({ top: scrollAmount, behavior: "smooth" });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        scrollElement.scrollBy({ top: -scrollAmount, behavior: "smooth" });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPopoverOpen]);

  // Keyboard shortcuts for continuous mode recording (local shortcuts)
  useEffect(() => {
    const handleRecordingShortcuts = (e: KeyboardEvent) => {
      if (!isPopoverOpen || !isContinuousMode) return;
      if (isProcessing || isAIProcessing) return;

      // Enter: Start recording (when not recording) or Stop & Send (when recording)
      if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        if (!isRecordingInContinuousMode) {
          startContinuousRecording();
        } else {
          manualStopAndSend();
        }
      }

      // Escape: Ignore recording (when recording)
      if (e.key === "Escape" && isRecordingInContinuousMode) {
        e.preventDefault();
        ignoreContinuousRecording();
      }

      // Space: Start recording (when not recording) - only if not typing in input
      if (
        e.key === " " &&
        !isRecordingInContinuousMode &&
        !e.metaKey &&
        !e.ctrlKey &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        startContinuousRecording();
      }
    };

    window.addEventListener("keydown", handleRecordingShortcuts);
    return () =>
      window.removeEventListener("keydown", handleRecordingShortcuts);
  }, [
    isPopoverOpen,
    isContinuousMode,
    isRecordingInContinuousMode,
    isProcessing,
    isAIProcessing,
    startContinuousRecording,
    manualStopAndSend,
    ignoreContinuousRecording,
  ]);

  return {
    capturing,
    isProcessing,
    isAIProcessing,
    lastTranscription,
    lastAIResponse,
    error,
    setupRequired,
    startCapture,
    stopCapture,
    handleSetup,
    isPopoverOpen,
    setIsPopoverOpen,
    // AI processing
    processWithAI,
    // Context management
    useSystemPrompt,
    setUseSystemPrompt: updateUseSystemPrompt,
    // General Meeting Mode
    recentTranscriptions,
    handleHelpClick,
    contextContent,
    setContextContent: updateContextContent,
    // Window resize
    resizeWindow,
    quickActions,
    addQuickAction,
    removeQuickAction,
    isManagingQuickActions,
    setIsManagingQuickActions,
    showQuickActions,
    setShowQuickActions,
    handleQuickActionClick,
    // VAD configuration
    vadConfig,
    updateVadConfiguration,
    // Continuous recording
    isContinuousMode,
    isRecordingInContinuousMode,
    recordingProgress,
    manualStopAndSend,
    startContinuousRecording,
    ignoreContinuousRecording,
    // Scroll area ref for keyboard navigation
    scrollAreaRef,
    stream,
  };
}
