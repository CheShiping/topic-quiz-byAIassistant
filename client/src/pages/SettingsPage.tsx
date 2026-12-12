import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Plug, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { getJson } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import type { HealthInfo } from "@shared/types";

export function SettingsPage() {
  const provider = useAppStore((s) => s.provider);
  const setProvider = useAppStore((s) => s.setProvider);
  const clearProvider = useAppStore((s) => s.clearProvider);

  const [baseUrl, setBaseUrl] = useState(provider.baseUrl ?? "");
  const [model, setModel] = useState(provider.model ?? "");
  const [apiKey, setApiKey] = useState(provider.apiKey ?? "");
  const [accessCode, setAccessCode] = useState(provider.accessCode ?? "");
  const [showKey, setShowKey] = useState(false);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    getJson<HealthInfo>("/api/health")
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  async function test() {
    setTesting(true);
    setMessage(null);
    try {
      const h = await getJson<HealthInfo>("/api/health", {
        baseUrl: baseUrl || undefined,
        model: model || undefined,
        apiKey: apiKey || undefined,
      });
      setHealth(h);
      setMessage(
        h.configured
          ? `配置可用：${h.model} @ ${h.baseUrl}`
          : "配置不完整：base URL、模型、key 三者都要有",
      );
    } catch (e) {
      setMessage(`检测失败：${(e as Error).message}`);
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="max-w-[720px] space-y-4">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-[28px] font-semibold tracking-tight text-ink">AI 设置</h1>
        <span className="text-[13px] text-muted-ink">任何 OpenAI 兼容服务都可以，不限 DeepSeek</span>
      </header>

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="space-y-1.5">
            <Label htmlFor="baseUrl" className="text-[13px]">
              Base URL
            </Label>
            <Input
              id="baseUrl"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.deepseek.com/v1"
              className="h-12 rounded-[8px] border-[#bdbdbd]"
            />
            <p className="text-[12px] text-muted-ink">
              填到 <span className="num">/v1</span> 这一层即可；不同厂商的地址不一样。
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="model" className="text-[13px]">
              模型
            </Label>
            <Input
              id="model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="deepseek-chat"
              className="h-12 rounded-[8px] border-[#bdbdbd]"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="apiKey" className="text-[13px]">
              API Key
            </Label>
            <div className="flex gap-2">
              <Input
                id="apiKey"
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
                {showKey ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="accessCode" className="text-[13px]">
              访问码（服务端启用时填）
            </Label>
            <Input
              id="accessCode"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              placeholder="选填"
              className="h-12 rounded-[8px] border-[#bdbdbd]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              onClick={() => setProvider({ baseUrl, model, apiKey, accessCode })}
              className="h-11 rounded-full bg-etsy px-6 text-[15px] font-semibold text-white hover:bg-etsy-pressed"
            >
              保存到本机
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
                setMessage("已清除本机配置");
              }}
            >
              清除
            </Button>
          </div>

          {message ? (
            <p className="rounded-[8px] bg-surface-soft px-3 py-2 text-[13px] text-body">{message}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 pt-5 text-[12.5px] leading-6 text-muted-ink">
          <p className="flex items-start gap-1.5">
            <ShieldCheck className="mt-[3px] size-4 shrink-0 text-[#258635]" aria-hidden />
            <span>
              这里填的 key 只存在你这台设备的浏览器里，不写进仓库、不入库；每次请求由本站服务端转发给模型服务。
              服务端也可以在 .env 里预置一套默认配置，界面不填就用那套。
            </span>
          </p>
          {health ? (
            <p className="num">
              服务端默认配置：{health.baseUrl || "未设置"} · {health.model || "未设置"} ·{" "}
              {health.hasServerKey ? "已有 key" : "没有 key"}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
