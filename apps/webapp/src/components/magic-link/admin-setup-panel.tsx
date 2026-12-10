"use client";

import { useState } from "react";
import {
  ADMIN_SETUP_GUIDES,
  adminShareLink,
  adminShareMessage,
} from "./admin-setup-guides";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers that block the clipboard API on http://
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  }
}

/** Step-by-step setup instructions plus a "send this to your admin" option. */
export default function AdminSetupPanel({ provider }: { provider: string }) {
  const guide = ADMIN_SETUP_GUIDES[provider];
  const [copied, setCopied] = useState<"" | "link" | "message">("");
  if (!guide) return null;

  const copy = async (what: "link" | "message") => {
    const ok = await copyText(
      what === "link" ? adminShareLink(provider) : adminShareMessage(provider)
    );
    if (ok) {
      setCopied(what);
      setTimeout(() => setCopied(""), 2500);
    }
  };

  return (
    <div className="w-full mb-4 space-y-3 text-sm">
      <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-blue-900">
        <p className="font-semibold">Not the {guide.systemName} admin?</p>
        <p className="mt-1">
          This needs {guide.adminRole} ({guide.duration}). Send them this
          secure link: it opens straight on this form, with the steps below.
        </p>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => copy("message")}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-white font-medium hover:bg-blue-700"
          >
            {copied === "message" ? "Message copied ✓" : "Copy message for admin"}
          </button>
          <button
            type="button"
            onClick={() => copy("link")}
            className="rounded-md border border-blue-300 bg-white px-3 py-1.5 font-medium hover:bg-blue-100"
          >
            {copied === "link" ? "Link copied ✓" : "Copy link only"}
          </button>
        </div>
      </div>

      <details className="rounded-md border border-gray-200 p-3" open>
        <summary className="cursor-pointer font-semibold">
          Setup steps for the {guide.systemName} admin
        </summary>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-gray-700">
          {guide.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </details>
    </div>
  );
}
