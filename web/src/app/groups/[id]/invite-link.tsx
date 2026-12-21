"use client";

import { useState, useTransition } from "react";
import { buttonClass, inputClass } from "../../ui";

// Fetches the Group's invite link on demand, shows it and copies it to the clipboard.
export function InviteLink({ getLink }: { getLink: () => Promise<string> }) {
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  const copy = () =>
    startTransition(async () => {
      const url = await getLink();
      setLink(url);
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      } catch {
        setCopied(false);
      }
    });

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={copy} disabled={pending} className={`${buttonClass} self-start`}>
        Copy invite link
      </button>
      {link && (
        <>
          <input
            readOnly
            value={link}
            aria-label="Invite link"
            onFocus={(event) => event.currentTarget.select()}
            className={`${inputClass} text-sm`}
          />
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {copied ? "Copied. " : ""}Anyone with this link can join for 7 days.
          </p>
        </>
      )}
    </div>
  );
}
