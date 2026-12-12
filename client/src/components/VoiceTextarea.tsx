import { useCallback, useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { Mic, Square } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Textarea } from "@/components/ui/textarea";

/** Web Speech API 尚未进入 TS 标准库，这里只声明本项目用到的最小形状 */
type SpeechResult = { isFinal: boolean; 0?: { transcript?: string } };
type SpeechEvent = { resultIndex: number; results: ArrayLike<SpeechResult> };
type SpeechErrorEvent = { error: string };
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechEvent) => void) | null;
  onerror: ((e: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

type Props = {
  value: string;
  onChange: (value: string) => void;
} & Omit<ComponentProps<"textarea">, "value" | "onChange">;

/**
 * 作答输入框：浏览器原生语音转文字（Web Speech API，不接外部模型）。
 * 录音时把识别结果写入输入框；不支持的浏览器按钮禁用并给出提示。
 */
export function VoiceTextarea({ value, onChange, className, ...rest }: Props) {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const valueRef = useRef(value);
  const baseRef = useRef("");
  valueRef.current = value;

  useEffect(() => {
    setSupported(Boolean(getRecognitionCtor()));
    return () => recognitionRef.current?.abort();
  }, []);

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // 已经停止时忽略
    }
    setListening(false);
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      toast.error("这个浏览器不支持语音输入", {
        description: "换用 Chrome / Edge，或在手机上用系统浏览器的语音输入",
      });
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = "zh-CN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      // 录音期间以点按开始时的文本为底，识别结果追加在后面
      baseRef.current = valueRef.current;

      rec.onresult = (e) => {
        // Web Speech 每次事件带全部结果：已确认的拼进 final，临时的作为 interim 附在末尾。
        // 这样既不会重复累积，也能边说边出字。
        let finalText = "";
        let interimText = "";
        for (let i = 0; i < e.results.length; i++) {
          const r = e.results[i];
          const t = r[0]?.transcript ?? "";
          if (r.isFinal) finalText += t;
          else interimText += t;
        }
        onChange(baseRef.current + finalText + interimText);
      };

      rec.onerror = (e) => {
        setListening(false);
        const messages: Record<string, string> = {
          "not-allowed": "麦克风权限被拒绝，请在浏览器设置里允许",
          "service-not-allowed": "麦克风权限被拒绝，请在浏览器设置里允许",
          "no-speech": "没听清，点麦克风再试一次",
          network: "语音识别连不上，检查网络后再试",
        };
        toast.error("语音输入没成功", {
          description: messages[e.error] ?? "点麦克风再试一次",
        });
      };
      rec.onend = () => setListening(false);

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      toast.error("语音输入没能启动", { description: "点麦克风再试一次" });
    }
  }, [onChange]);

  return (
    <div className="relative">
      <Textarea
        {...rest}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn("pb-11", className)}
      />
      <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2">
        {listening ? (
          <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-error">
            <span className="size-1.5 animate-pulse rounded-full bg-error" aria-hidden />
            正在聆听…
          </span>
        ) : (
          <span />
        )}
        <button
          type="button"
          disabled={!supported}
          onClick={listening ? stop : start}
          aria-label={listening ? "停止语音输入" : "语音输入"}
          aria-pressed={listening}
          title={
            supported
              ? listening
                ? "停止录音"
                : "用浏览器语音输入"
              : "当前浏览器不支持语音输入"
          }
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full transition-colors",
            !supported
              ? "cursor-not-allowed bg-surface-soft text-muted-ink-soft opacity-60"
              : listening
                ? "animate-pulse bg-[#fdeeeb] text-error"
                : "bg-surface-soft text-muted-ink hover:bg-[#eae4db] hover:text-ink",
          )}
        >
          {listening ? (
            <Square className="size-3.5 fill-current" aria-hidden />
          ) : (
            <Mic className="size-4" aria-hidden />
          )}
        </button>
      </div>
    </div>
  );
}
