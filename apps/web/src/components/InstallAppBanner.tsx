"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    function handlePrompt(event: Event) {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", handlePrompt);
    return () => window.removeEventListener("beforeinstallprompt", handlePrompt);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  async function install() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  }

  return (
    <div className="install-banner" role="region" aria-label="Install PrintMesh app">
      <div>
        <strong>Use PrintMesh like an app</strong>
        <span>Add to your home screen for faster scanning and printing.</span>
      </div>
      <div className="install-actions">
        <button type="button" className="choice-button" aria-pressed="true" onClick={() => void install()}>
          Install app
        </button>
        <button type="button" className="choice-button" onClick={() => setDismissed(true)}>
          Not now
        </button>
      </div>
    </div>
  );
}
