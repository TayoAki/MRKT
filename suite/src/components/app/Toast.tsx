"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type ToastCtx = { toast: (message: string) => void };

const Ctx = createContext<ToastCtx>({ toast: () => {} });

/** App toaster (SITE_SPEC 7.0): fixed bottom-center ink pill, auto-hides after 2s. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ text: string; id: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  const toast = useCallback((text: string) => {
    seq.current += 1;
    setMsg({ text, id: seq.current });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2000);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <Ctx.Provider value={{ toast }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center">
        {msg && (
          <div
            key={msg.id}
            className="animate-pop rounded-[10px] bg-[#0e1318] px-[18px] py-3 text-[13px] font-medium text-white shadow-lg"
          >
            {msg.text}
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ToastCtx {
  return useContext(Ctx);
}
