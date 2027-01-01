import { createContext, useCallback, useContext, useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [confirmState, setConfirmState] = useState(null);
  const [promptState, setPromptState] = useState(null);
  const [promptValue, setPromptValue] = useState("");
  const [promptError, setPromptError] = useState("");

  const confirmResolverRef = useRef(null);
  const promptResolverRef = useRef(null);

  const settleConfirm = useCallback((result) => {
    const resolve = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setConfirmState(null);
    if (resolve) resolve(result);
  }, []);

  const settlePrompt = useCallback((result) => {
    const resolve = promptResolverRef.current;
    promptResolverRef.current = null;
    setPromptState(null);
    setPromptValue("");
    setPromptError("");
    if (resolve) resolve(result);
  }, []);

  const confirm = useCallback((options) => {
    const opts = typeof options === "string" ? { description: options } : options || {};
    if (confirmResolverRef.current) {
      confirmResolverRef.current(false);
    }
    return new Promise((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmState({
        title: opts.title || "Konfirmasi",
        description: opts.description || "",
        confirmLabel: opts.confirmLabel || "Lanjutkan",
        cancelLabel: opts.cancelLabel || "Batal",
        variant: opts.variant || "default",
      });
    });
  }, []);

  const prompt = useCallback((options) => {
    const opts = typeof options === "string" ? { label: options } : options || {};
    if (promptResolverRef.current) {
      promptResolverRef.current(null);
    }
    return new Promise((resolve) => {
      promptResolverRef.current = resolve;
      setPromptValue(opts.defaultValue || "");
      setPromptError("");
      setPromptState({
        title: opts.title || "Masukkan Catatan",
        description: opts.description || "",
        label: opts.label || "Catatan",
        placeholder: opts.placeholder || "",
        confirmLabel: opts.confirmLabel || "Simpan",
        cancelLabel: opts.cancelLabel || "Batal",
        required: Boolean(opts.required),
      });
    });
  }, []);

  const handlePromptSubmit = (e) => {
    e.preventDefault();
    if (promptState?.required && !promptValue.trim()) {
      setPromptError(`${promptState.label || "Catatan"} wajib diisi`);
      return;
    }
    settlePrompt(promptValue);
  };

  return (
    <ConfirmContext.Provider value={{ confirm, prompt }}>
      {children}

      <AlertDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open) settleConfirm(false);
        }}
      >
        <AlertDialogContent className="rounded-sm border-[#E4E4E7] bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-lg font-bold text-slate-900">
              {confirmState?.title}
            </AlertDialogTitle>
            {confirmState?.description && (
              <AlertDialogDescription className="text-sm text-slate-600 leading-relaxed">
                {confirmState.description}
              </AlertDialogDescription>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => settleConfirm(false)}
              className="rounded-sm border-slate-200 text-slate-700"
            >
              {confirmState?.cancelLabel || "Batal"}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => settleConfirm(true)}
              className={
                confirmState?.variant === "destructive"
                  ? "rounded-sm bg-[#DC2626] hover:bg-[#B91C1C] text-white"
                  : "rounded-sm bg-[#047857] hover:bg-[#065F46] text-white"
              }
            >
              {confirmState?.confirmLabel || "Lanjutkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={Boolean(promptState)}
        onOpenChange={(open) => {
          if (!open) settlePrompt(null);
        }}
      >
        <DialogContent className="rounded-sm border-[#E4E4E7] bg-white max-w-md">
          <form onSubmit={handlePromptSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="font-display text-lg font-bold text-slate-900">
                {promptState?.title}
              </DialogTitle>
              {promptState?.description && (
                <DialogDescription className="text-sm text-slate-600">
                  {promptState.description}
                </DialogDescription>
              )}
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="global-prompt-input" className="text-xs font-medium text-slate-700">
                {promptState?.label}
                {promptState?.required && <span className="text-[#DC2626] ml-0.5">*</span>}
              </Label>
              <Input
                id="global-prompt-input"
                autoFocus
                value={promptValue}
                onChange={(e) => {
                  setPromptValue(e.target.value);
                  if (promptError) setPromptError("");
                }}
                placeholder={promptState?.placeholder}
                aria-invalid={Boolean(promptError)}
                aria-describedby={promptError ? "global-prompt-error" : undefined}
                className="rounded-sm"
              />
              {promptError && (
                <p id="global-prompt-error" role="alert" className="text-xs text-[#DC2626]">
                  {promptError}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => settlePrompt(null)}
                className="rounded-sm border-slate-200 text-slate-700"
              >
                {promptState?.cancelLabel || "Batal"}
              </Button>
              <Button
                type="submit"
                className="rounded-sm bg-[#047857] hover:bg-[#065F46] text-white"
              >
                {promptState?.confirmLabel || "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error("useConfirm harus dipakai di dalam <ConfirmProvider>");
  }
  return ctx;
}
