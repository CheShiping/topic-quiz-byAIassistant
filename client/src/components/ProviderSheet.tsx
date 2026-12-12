import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Plug, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { getJson } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import type { HealthInfo } from "@shared/types";

/** AI 配置：从右侧抽屉打开，不再单开一个页面 */
export function ProviderSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const provider = useAppStore((s) => s.provider);
  const setProvider = useAppStore((s) => s.setProvider);
  const clearProvider = useAppStore((s) => s.clearProvider);

  const [baseUrl, setBaseUrl] = useState(provider.baseUrl ?? "");
  const [model, setModel] = useState(provider.model ?? "");
  const [apiKey, setApiKey] = useState(provider.apiKey ?? "");
  const [accessCode, setAccessCode] = useState(provider.accessCode ?? "");
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);

  // 打开时同步一次本机已保存的值
  useEffect(() => {
    if (!open) return;
    setBaseUrl(provider.baseUrl ?? "");
    setModel(provider.model ?? "");
    setApiKey(provider.apiKey ?? "");
    setAccessCode(provider.accessCode ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function test() {
    setTesting(true);
    try {
      const h = await getJson<HealthInfo>("/api/health", {
        baseUrl: baseUrl || undefined,
        model: model || undefined,
        apiKey: apiKey || undefined,
      });
      if (h.configured) {
        toast.success("配置可用", { description: `${h.model} @ ${h.baseUrl}` });
      } else {
        toast.error("配置不完整", { description: "base URL、模型、key 三者都要有" });
      }
    } catch (e) {
      toast.error("检测失败", { description: (e as Error).message });
    } finally {
      setTesting(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-[420px]">
        <SheetHeader className="border-b border-hairline-soft px-5 py-4 text-left">
          <SheetTitle className="text-[17px] font-semibold text-ink">AI 设置</SheetTitle>
          <SheetDescription className="text-[12.5px] text-muted-ink">
            任何 OpenAI 兼容服务都可以，不限 DeepSeek。留空则用服务端预置的默认配置。
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-4 px-5 py-5">
          <div className="space-y-1.5">
            <Label htmlFor="p-baseUrl" className="text-[13px]">
              Base URL
            </Label>
            <Input
              id="p-baseUrl"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://你的服务地址/v1"
              className="h-12 rounded-[8px] border-[#bdbdbd]"
            />
            <p className="text-[12px] text-muted-ink">
              填到 <span className="num">/v1</span> 这一层即可；不同厂商的地址不一样。
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-model" className="text-[13px]">
              模型
            </Label>
            <Input
              id="p-model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="模型名，如 gpt-5.6-luna"
              className="h-12 rounded-[8px] border-[#bdbdbd]"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-key" className="text-[13px]">
              API Key
            </Label>
            <div className="flex gap-2">
              <Input
                id="p-key"
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                className="h-12 rounded-[8px] border-[#bdbdbd]"
              />
              <Button
                variant="secondary"
                size="icon"
                className="size-12 shrink-0 rounded-[8px]"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? "隐藏密钥" : "显示密钥"}
              >
                {showKey ? (
                  <EyeOff className="size-4" aria-hidden />
                ) : (
                  <Eye className="size-4" aria-hidden />
                )}
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-code" className="text-[13px]">
              访问码（服务端启用时填）
            </Label>
            <Input
              id="p-code"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              placeholder="选填"
              className="h-12 rounded-[8px] border-[#bdbdbd]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              onClick={() => {
                setProvider({ baseUrl, model, apiKey, accessCode });
                toast.success("已保存到本机");
                onOpenChange(false);
              }}
              className="h-11 rounded-full bg-etsy px-6 text-[15px] font-semibold text-white hover:bg-etsy-pressed"
            >
              保存
            </Button>
            <Button
              variant="secondary"
              className="h-11 rounded-[8px]"
              onClick={() => void test()}
              disabled={testing}
            >
              {testing ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden />
              ) : (
                <Plug className="mr-1.5 size-4" aria-hidden />
              )}
              测试连接
            </Button>
            <Button
              variant="ghost"
              className="h-11 rounded-[8px] text-muted-ink"
              onClick={() => {
                clearProvider();
                setBaseUrl("");
                setModel("");
                setApiKey("");
                setAccessCode("");
                toast.success("已清除本机配置");
              }}
            >
              清除
            </Button>
          </div>

          <p className="flex items-start gap-1.5 border-t border-hairline-soft pt-3 text-[12px] leading-5 text-muted-ink">
            <ShieldCheck className="mt-[3px] size-4 shrink-0 text-[#258635]" aria-hidden />
            <span>
              这里填的 key 只存在你这台设备的浏览器里，不写进仓库、不入库；请求由本站服务端转发给模型服务。
            </span>
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
