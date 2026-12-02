import React from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { QualityStatusBadge } from "@/types";

export const QualityBadge: React.FC<{ status: QualityStatusBadge; compact?: boolean }> = ({
  status,
  compact = false,
}) => {
  if (status === "GREEN") {
    return (
      <Badge variant="green" title="High confidence – translation can be used.">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {compact ? "GREEN" : "GREEN · High Confidence"}
      </Badge>
    );
  }
  if (status === "YELLOW") {
    return (
      <Badge variant="yellow" title="Moderate confidence – review recommended.">
        <AlertTriangle className="h-3.5 w-3.5" />
        {compact ? "YELLOW" : "YELLOW · Review Recommended"}
      </Badge>
    );
  }
  if (status === "RED") {
    return (
      <Badge variant="red" title="Low confidence – human verification required.">
        <ShieldAlert className="h-3.5 w-3.5" />
        {compact ? "RED" : "RED · Verification Required"}
      </Badge>
    );
  }
  return (
    <Badge variant="slate" title="Quality assessment unavailable">
      <HelpCircle className="h-3.5 w-3.5" />
      {compact ? "UNAVAILABLE" : "Quality assessment unavailable"}
    </Badge>
  );
};
