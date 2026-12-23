import { Badge } from "@/components/ui/badge";
import {
  outboundStatusLabels,
  outboundStatusVariant,
} from "@/lib/notification-labels";

export function OutboundStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={outboundStatusVariant[status] ?? "warning"}>
      {outboundStatusLabels[status] ?? status}
    </Badge>
  );
}
