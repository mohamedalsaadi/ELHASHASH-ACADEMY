import { RouteModal } from "@/components/RouteModal";
import AccountPage from "../../account/page";

export const dynamic = "force-dynamic";

/** Account settings as a popup over the current page; a direct visit still gets the full page. */
export default function AccountModal(props: Parameters<typeof AccountPage>[0]) {
  return (
    <RouteModal>
      <AccountPage {...props} />
    </RouteModal>
  );
}
