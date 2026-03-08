import React from "react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { createPageUrl } from "../../utils";

export default function EmptyState({ icon: Icon, title, description, actionLabel, actionPage }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-6">
        <Icon className="w-8 h-8 text-emerald-400/60" />
      </div>
      <h3 className="text-lg font-semibold text-slate-200 mb-2">{title}</h3>
      <p className="text-sm text-slate-500 max-w-md mb-6">{description}</p>
      {actionLabel && actionPage && (
        <Link to={createPageUrl(actionPage)}>
          <Button className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-6">
            {actionLabel}
          </Button>
        </Link>
      )}
    </div>
  );
}