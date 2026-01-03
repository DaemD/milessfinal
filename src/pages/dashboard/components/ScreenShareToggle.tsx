import { Switch, Label, Header } from "@/components";
import { useApp } from "@/contexts";

interface ScreenShareToggleProps {
  className?: string;
}

export const ScreenShareToggle = ({ className }: ScreenShareToggleProps) => {
  const { customizable, toggleScreenShareVisibility } = useApp();

  const handleSwitchChange = async (checked: boolean) => {
    await toggleScreenShareVisibility(checked);
  };

  return (
    <div id="screen-share" className={`space-y-2 ${className}`}>
      <Header
        title="Screen Share Visibility"
        description="Control whether the dashboard and miless assistant are visible during screen share"
        isMainTitle
      />
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div>
            <Label className="text-sm font-medium">
              {customizable.screenShare.showOnScreenShare
                ? "Visible on Screen Share"
                : "Hidden on Screen Share"}
            </Label>
            <p className="text-xs text-muted-foreground mt-1">
              {customizable.screenShare.showOnScreenShare
                ? "Dashboard and miless assistant will be visible when sharing your screen"
                : "Dashboard and miless assistant will be hidden during screen share (default)"}
            </p>
          </div>
        </div>
        <Switch
          checked={customizable.screenShare.showOnScreenShare}
          onCheckedChange={handleSwitchChange}
          aria-label="Toggle screen share visibility"
        />
      </div>
    </div>
  );
};



