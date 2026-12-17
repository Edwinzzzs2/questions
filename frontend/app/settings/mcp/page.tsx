"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/features/shared/api";
import { PageLayout } from "@/features/shared/components/PageLayout";

interface MCPSettings {
  token: string;
}

async function copyText(text: string) {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // An embedded browser can deny the Clipboard API.
    }
  }

  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true;
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  try {
    field.select();
    if (!document.execCommand("copy")) throw new Error("浏览器未允许复制");
  } finally {
    field.remove();
  }
}

export default function MCPSettingsPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [settings, setSettings] = useState<MCPSettings | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const settingsUrl = settings ? new URL("/settings/mcp", window.location.href).href : "";
  const connectionUrl = settings ? new URL("/mcp", window.location.href).href : "";
  const isLoopbackUrl = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?=[:/]|$)/i.test(connectionUrl);

  async function openSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !password) return;
    setPending(true);
    setError("");
    try {
      setSettings(await apiFetch<MCPSettings>("/mcp-settings/unlock", {
        method: "POST",
        body: JSON.stringify({ password }),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "无法打开 MCP 设置");
    } finally {
      setPending(false);
    }
  }

  async function generateToken() {
    if (!settings || pending) return;
    if (settings.token && !window.confirm("重新生成会让通过页面生成的旧 Token 失效。继续吗？")) return;
    setPending(true);
    setError("");
    setFeedback("");
    try {
      setSettings(await apiFetch<MCPSettings>("/mcp-settings/generate", {
        method: "POST",
        body: JSON.stringify({ password, current_token: settings.token }),
      }));
      setFeedback("新 Token 已生效");
    } catch (err) {
      setError(err instanceof Error ? err.message : "生成 Token 失败");
    } finally {
      setPending(false);
    }
  }

  async function copy(value: string, label: string) {
    setFeedback("");
    setError("");
    try {
      await copyText(value);
      setFeedback(`已复制${label}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "复制失败");
    }
  }

  function copyAgentConfiguration() {
    if (!settings?.token) return;
    const config = JSON.stringify({
      mcp: {
        servers: {
          questions: {
            url: connectionUrl,
            transport: "streamable-http",
            headers: { Authorization: `Bearer ${settings.token}` },
            requestTimeoutMs: 120000,
          },
        },
      },
    }, null, 2);
    const instructions = [
      "请将下面的题库 MCP 配置合并到你的现有配置中，保留其他服务器。",
      "配置后连接 questions 并验证能否列出试卷。请勿在回复、日志或公开文件中回显 Token。",
      "导入题库时，请先自行识别试卷，再调用 create_paper 提交标准试卷 JSON。",
      "如果你的 MCP 客户端配置格式不同，使用相同 URL、Streamable HTTP 和 Bearer 请求头配置。",
    ].join("\n");
    void copy(`${instructions}\n\n${config}`, "Agent 配置");
  }

  return (
    <PageLayout title="MCP 设置" showBack onBack={() => router.push("/")}>
      <section className="space-y-5 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6">
        {settings ? (
          <>
            <div>
              <h2 className="text-sm font-semibold text-slate-800">连接地址</h2>
              <div className="mt-2 flex items-center gap-2">
                <code className="min-w-0 flex-1 break-all rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {connectionUrl}
                </code>
                <button
                  className="shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-primary hover:bg-blue-50"
                  onClick={() => copy(connectionUrl, "连接地址")}
                >复制地址</button>
              </div>
              {isLoopbackUrl && (
                <p className="mt-2 text-sm text-slate-500">
                  此地址仅本机可用。用服务器域名打开此页后，连接地址会自动切换。
                </p>
              )}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-800">访问 Token</h2>
              <p className="mt-1 text-sm text-slate-500">{settings.token ? "已生成，可复制使用。" : "尚未生成访问 Token。"}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50"
                  disabled={pending}
                  onClick={generateToken}
                >{pending ? "生成中…" : settings.token ? "重新生成" : "生成 Token"}</button>
                {settings.token && (
                  <button
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50"
                    disabled={pending}
                    onClick={() => copy(settings.token, " Token")}
                  >复制 Token</button>
                )}
              </div>
            </div>
            <button
              className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
              disabled={!settings.token || pending}
              onClick={copyAgentConfiguration}
            >一键复制 Agent 配置</button>
            <p className="text-sm text-slate-500">配置中包含 Token，请只发给需要连接的 Agent。</p>
            <button
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700"
              onClick={() => copy(settingsUrl, "设置入口")}
            >复制设置入口</button>
          </>
        ) : (
          <form onSubmit={openSettings} className="space-y-3">
            <label htmlFor="mcp-password" className="text-sm font-semibold text-slate-800">设置密码</label>
            <input
              id="mcp-password"
              type="password"
              autoComplete="current-password"
              maxLength={100}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="block w-full rounded-xl border border-slate-200 px-3 py-2.5"
            />
            <button
              className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
              disabled={!password || pending}
            >{pending ? "验证中…" : "进入 MCP 设置"}</button>
          </form>
        )}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {feedback && <p role="status" className="text-sm text-emerald-700">{feedback}</p>}
      </section>
    </PageLayout>
  );
}
