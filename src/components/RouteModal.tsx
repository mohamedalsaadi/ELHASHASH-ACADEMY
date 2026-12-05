"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

/**
 * A page opened over the current one (intercepted route). Native dialog: focus trap, Escape and the
 * backdrop close it, and closing goes back, so the URL and the Back button stay honest.
 */
export function RouteModal({ children }: { children: React.ReactNode }) {
  const t = useTranslations("nav");
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const changed = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    // The page inside brings its own h1: that names the dialog.
    const title = dialog?.querySelector("h1");
    if (dialog && title) {
      title.id ||= "route-modal-title";
      dialog.setAttribute("aria-labelledby", title.id);
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      // A form sent from the popup may have changed what the page behind shows: refresh it once we are back on it.
      onSubmit={(e) => {
        if ((e.target as HTMLFormElement).method !== "dialog") changed.current = true;
      }}
      onClose={() => {
        if (changed.current) window.addEventListener("popstate", () => router.refresh(), { once: true });
        router.back();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      className="route-modal as-pop m-auto h-dvh max-h-none w-full max-w-none border-0 bg-transparent p-0 text-ink backdrop:bg-black/40 md:h-fit md:max-h-[88dvh] md:w-[min(100%-3rem,var(--container-reading))] md:rounded-lg md:shadow-float"
    >
      <div className="relative h-full overflow-y-auto bg-surface md:max-h-[88dvh] md:rounded-lg">
        <form method="dialog" className="sticky top-0 z-10 flex justify-end p-3">
          <button
            aria-label={t("close")}
            className="grid size-11 place-items-center rounded-full border border-hairline bg-surface text-ink transition-colors duration-(--dur-fast) ease-(--ease-out) hover:bg-raised"
          >
            <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </button>
        </form>
        {children}
      </div>
    </dialog>
  );
}
