import { useEffect, useRef } from "react";
import { Card } from "@/components";
import { HeadphonesIcon } from "lucide-react";

interface TranscriptionChunk {
  text: string;
  timestamp: number;
  start: number;
  end: number;
}

interface TranscriptionListProps {
  transcriptions: TranscriptionChunk[];
  maxItems?: number;
}

export const TranscriptionList = ({ transcriptions, maxItems = 10 }: TranscriptionListProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new transcriptions arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcriptions]);

  if (transcriptions.length === 0) {
    return null;
  }

  const displayTranscriptions = transcriptions.slice(-maxItems);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <HeadphonesIcon className="w-3 h-3" />
        <h3 className="font-semibold text-xs">Recent Transcriptions</h3>
      </div>
      <div
        ref={scrollRef}
        className="max-h-48 overflow-y-auto space-y-2 pr-2"
        style={{ scrollbarWidth: "thin" }}
      >
        {displayTranscriptions.map((chunk, index) => {
          const isLatest = index === displayTranscriptions.length - 1;
          const timeString = new Date(chunk.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          });

          return (
            <Card
              key={`${chunk.timestamp}-${index}`}
              className={`p-3 bg-transparent border ${
                isLatest ? "border-primary/50 bg-primary/5" : "border-muted"
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <span className="text-xs text-muted-foreground font-mono">
                  {timeString}
                </span>
                {isLatest && (
                  <span className="text-xs text-primary font-medium">Latest</span>
                )}
              </div>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">
                {chunk.text}
              </p>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

