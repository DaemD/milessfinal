import { ScreenShareToggle, UserSettings } from "./components";
import { PageLayout } from "@/layouts";

const Dashboard = () => {
  return (
    <PageLayout
      title="Dashboard"
      description="miless dashboard"
    >
      {/* User Settings */}
      <UserSettings />

      {/* Screen Share Visibility Toggle */}
      <ScreenShareToggle />
    </PageLayout>
  );
};

export default Dashboard;
