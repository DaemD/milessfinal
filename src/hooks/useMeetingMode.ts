import { useApp } from "@/contexts";
import { MeetingMode } from "@/lib/storage";

export const useMeetingMode = () => {
  const { customizable, toggleMeetingMode } = useApp();

  const currentMode: MeetingMode = customizable.meetingMode?.mode || "interview";

  const setMode = (mode: MeetingMode) => {
    toggleMeetingMode(mode);
  };

  return {
    currentMode,
    setMode,
  };
};

