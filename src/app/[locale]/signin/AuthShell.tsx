import { Mark } from "@/components/brand/Mark";

/**
 * Every sign-in, sign-up and token page: the brand mark over one form, nothing competing with it. Flat on the page
 * background on phones, a card from md. Top-aligned (not centred in the height), so the keyboard never hides the button.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-shell mx-auto grid w-full max-w-md gap-6 px-5 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] md:px-4 md:py-20">
      <div className="auth-card grid content-start gap-6">
        <Mark size={64} className="justify-self-center text-ink" />
        {children}
      </div>
    </main>
  );
}
