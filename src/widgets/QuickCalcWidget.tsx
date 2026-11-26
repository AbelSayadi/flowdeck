import { Check, Copy } from "lucide-react";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/Input";

function safeEvalMath(expr: string): string | null {
  const cleaned = expr.trim().replace(/,/g, "");
  if (!cleaned) return null;
  if (!/^[0-9+\-*/().%\s^]+$/.test(cleaned)) return null;
  try {
    const jsExpr = cleaned.replace(/\^/g, "**");
    // eslint-disable-next-line no-new-func
    const val = Function(`"use strict"; return (${jsExpr});`)() as unknown;
    if (typeof val === "number" && Number.isFinite(val)) {
      return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(6)));
    }
    return null;
  } catch {
    return null;
  }
}

function hexToRgb(hex: string): string | null {
  const m = hex.trim().match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

export function QuickCalcWidget() {
  const [expr, setExpr] = useState("1920 * 0.75");
  const [pxInput, setPxInput] = useState("16");
  const [hexInput, setHexInput] = useState("#38bdf8");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const mathResult = useMemo(() => safeEvalMath(expr), [expr]);
  const remResult = useMemo(() => {
    const n = Number(pxInput);
    return Number.isFinite(n) && pxInput.trim() !== ""
      ? `${Number((n / 16).toFixed(4))}rem`
      : "—";
  }, [pxInput]);
  const rgbResult = useMemo(() => hexToRgb(hexInput) ?? "Invalid hex", [hexInput]);

  const copyVal = (key: string, val: string) => {
    void navigator.clipboard.writeText(val);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1200);
  };

  return (
    <div className="space-y-2.5 text-xs">
      <div className="space-y-1">
        <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
          Math Expression
        </div>
        <div className="flex items-center gap-2">
          <Input
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            placeholder="e.g. (1920 / 16) * 9"
            className="h-8 font-mono text-xs"
          />
          <button
            type="button"
            disabled={!mathResult}
            onClick={() => mathResult && copyVal("math", mathResult)}
            className="fd-glass-well flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 font-mono font-semibold text-[var(--fd-accent)] cursor-pointer"
            title="Click to copy result"
          >
            <span>{mathResult ?? "—"}</span>
            {copiedKey === "math" ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3 text-zinc-500" />
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="fd-glass-well space-y-1 rounded-lg p-2">
          <div className="text-[10px] text-zinc-400">px → rem (16px base)</div>
          <div className="flex items-center gap-1.5">
            <Input
              value={pxInput}
              onChange={(e) => setPxInput(e.target.value)}
              className="h-7 w-16 font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => copyVal("rem", remResult)}
              className="truncate font-mono text-[11px] font-semibold text-zinc-200 hover:text-[var(--fd-accent)] cursor-pointer"
            >
              {copiedKey === "rem" ? "Copied!" : remResult}
            </button>
          </div>
        </div>

        <div className="fd-glass-well space-y-1 rounded-lg p-2">
          <div className="text-[10px] text-zinc-400">HEX → RGB</div>
          <div className="flex items-center gap-1.5">
            <span
              className="h-5 w-5 shrink-0 rounded border border-white/20"
              style={{ backgroundColor: hexToRgb(hexInput) ? hexInput : "transparent" }}
            />
            <Input
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              className="h-7 font-mono text-[11px]"
            />
          </div>
          <button
            type="button"
            onClick={() => copyVal("rgb", rgbResult)}
            className="truncate font-mono text-[10px] text-zinc-400 hover:text-[var(--fd-accent)] cursor-pointer"
          >
            {copiedKey === "rgb" ? "Copied!" : rgbResult}
          </button>
        </div>
      </div>
    </div>
  );
}
