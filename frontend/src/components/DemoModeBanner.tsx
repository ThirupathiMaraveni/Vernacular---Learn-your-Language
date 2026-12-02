import React from "react";
import { FlaskConical } from "lucide-react";
import { Alert } from "@/components/ui/alert";

export const DemoModeBanner: React.FC<{
  providerMode?: string;
  providerName?: string;
  notice?: string | null;
}> = ({ providerMode, providerName, notice }) => {
  if (providerMode !== "demo") return null;
  return (
    <Alert variant="info" className="flex items-start gap-2.5">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
      <div className="text-xs sm:text-sm">
        <span className="font-semibold">Demo Mode ({providerName || "vernacular-demo-glossary"}): </span>
        <span>
          {notice ||
            "No external AI translation API key is configured. Showing transparent educational glossary mode — configure OPENAI_API_KEY or GEMINI_API_KEY in backend/.env for live neural translation."}
        </span>
      </div>
    </Alert>
  );
};
