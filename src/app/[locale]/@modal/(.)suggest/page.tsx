import { RouteModal } from "@/components/RouteModal";
import SuggestPage from "../../suggest/page";

export default function SuggestModal(props: Parameters<typeof SuggestPage>[0]) {
  return (
    <RouteModal>
      <SuggestPage {...props} />
    </RouteModal>
  );
}
