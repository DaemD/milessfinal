import { Button } from "@/components";
import { HelpCircleIcon, Loader2Icon } from "lucide-react";

interface HelpButtonProps {
  onClick: () => void;
  isLoading: boolean;
  disabled?: boolean;
}

export const HelpButton = ({ onClick, isLoading, disabled }: HelpButtonProps) => {
  return (
    <Button
      onClick={onClick}
      disabled={disabled || isLoading}
      className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-medium"
      size="lg"
    >
      {isLoading ? (
        <>
          <Loader2Icon className="h-4 w-4 mr-2 animate-spin" />
          AI is thinking...
        </>
      ) : (
        <>
          <HelpCircleIcon className="h-4 w-4 mr-2" />
          Help me out
        </>
      )}
    </Button>
  );
};

