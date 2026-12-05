import { RouteModal } from "@/components/RouteModal";
import NotificationsPage from "../../notifications/page";

export const dynamic = "force-dynamic";

export default function NotificationsModal(props: Parameters<typeof NotificationsPage>[0]) {
  return (
    <RouteModal>
      <NotificationsPage {...props} />
    </RouteModal>
  );
}
