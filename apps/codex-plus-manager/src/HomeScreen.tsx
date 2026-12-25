// 首页：双卡启动台（Codex / Claude）+ 今日数字 + 网关拓扑卡（本 fork 删掉上游的赞助推荐区）。
import { Suspense } from "react";
import {
  ChevronRight,
  Play,
  RotateCcw,
} from "lucide-react";
import { AgentGlyph, useGatewayPayload, useTodayUsage } from "./hub-shared";
import { ClaudeAutoTakeoverRow } from "./ClaudeAutoTakeover";
import { providerEnabled } from "./gateway-model";
import { TodayStats } from "./TodayStats";
import { t, tf } from "@/i18n";
import { CxCard, CxSection, CxStatusIcon } from "./cx-layout";
import type { Actions, AutoTakeoverResult, ToolEntry } from "./app-types";
import { autoTakeoverView, enhancementPlatform, StatusBadge, ToggleVisual } from "./app-shared";
import { lazyNamed } from "./lazy-page";
import { type Route, type ToolId } from "./routes";

// 拓扑卡在网关总览模块里（和网关页共用大量代码），按需加载：首页静态常驻，但不把整块网关代码带进主包。
const HubTopologyCard = lazyNamed(() => import("./HubOverview"), "HubTopologyCard");

/// 首页：整个程序的落脚页。
/// - 顶层：Codex / Claude 双卡启动台（各自整合连接方式摘要与自动接管底栏）
/// - 中层：今日数字一排（调用 / 成功率 / Tokens / 费用），明细去「用量」
/// - 下层：网关拓扑卡（本 fork 保留；上游的赞助推荐区在本 fork 里删掉）
export function HomeScreen({
  actions,
  tools,
  codexRunning,
  launchPending,
  onLaunchCodex,
  onNavigate,
  onOpenAgent,
  autoTakeover,
  autoTakeoverOn,
  watcherEnabled,
}: {
  actions: Actions;
  tools: ToolEntry[];
  codexRunning: boolean;
  launchPending: boolean;
  onLaunchCodex: () => void;
  onNavigate: (route: Route) => void;
  onOpenAgent: (agent: ToolId, destination?: Route) => void;
  autoTakeover: AutoTakeoverResult | null;
  /** 设置还没读到时为 null，开关先禁用。 */
  autoTakeoverOn: boolean | null;
  watcherEnabled: boolean | null;
}) {
  const gateway = useGatewayPayload(10_000);
  const usage = useTodayUsage();
  const connected = new Set((gateway?.agents ?? []).filter((agent) => agent.enabled).map((agent) => agent.agent as string));
  const gatewayInUse = connected.size > 0;
  const pool = gateway?.pool ?? [];

  // Codex 自动接管状态与提示：收进 Codex 卡底栏，异常或未开登录自启时再展开提醒。
  const takeover = autoTakeoverView(autoTakeover);
  const takeoverNeedsLogin = autoTakeoverOn === true && watcherEnabled === false;
  const codexOffTip = enhancementPlatform === "windows"
    ? t("打开后，直接打开 Codex（开始菜单、任务栏）也会自动接管并注入增强，不用再从 Codex # 启动。")
    : t("打开后，直接打开 Codex（Dock、启动台）也会自动接管并注入增强，不用再从 Codex # 启动。");
  const codexWarnTip = t("官方 App 已在运行且没有调试端口时，会先退出再带参数重开（可能中断正在进行的操作）。");
  const codexTakeoverNote = autoTakeoverOn === true && (takeover.status !== "ok" || takeoverNeedsLogin)
    ? [takeover.detail, takeoverNeedsLogin ? t("Codex # 没有设为登录时打开，退出 Codex # 后不会接管。") : ""].filter(Boolean).join(" ")
    : "";

  const codexExclude = new Set(gateway?.gateway.bindings?.codex?.poolExclude ?? []);
  const codexPoolCount = pool.filter((entry) => providerEnabled(entry) && !codexExclude.has(entry.id)).length;

  const claudeCodeAgent = gateway?.agents.find((agent) => agent.agent === "claude");
  const claudeDirectName = claudeCodeAgent?.directPoolProvider
    ? pool.find((entry) => entry.id === claudeCodeAgent.directPoolProvider)?.name ?? null
    : null;
  const claudeDesktopConnected = connected.has("claude-desktop");

  const hasClaudeCode = tools.some((tool) => tool.id === "claude");
  const hasClaudeDesktop = tools.some((tool) => tool.id === "claude-desktop");
  const homeTools = tools.filter((tool) => tool.id !== "claude-desktop" || !hasClaudeCode);

  const renderAgentCard = (tool: ToolEntry) => {
    const viaGateway = connected.has(tool.id);

    if (tool.id === "codex") {
      const modeText = viaGateway
        ? (codexPoolCount ? tf("经共享供应商 · {0} 家", [codexPoolCount]) : t("经共享供应商"))
        : tool.activeRelayName
          ? tf("直连 · {0}", [tool.activeRelayName])
          : t("直连");

      return (
        <div className="home-agent-card" key={tool.id}>
          <div className="home-agent-top">
            <div className="home-agent-identity" onClick={() => onOpenAgent(tool.id)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpenAgent(tool.id); } }}>
              <CxStatusIcon tone={codexRunning ? "ok" : "off"}>
                <AgentGlyph agent="codex" className="home-agent-glyph" />
              </CxStatusIcon>
              <div className="home-agent-title-wrap">
                <div className="home-agent-title-row">
                  <strong>{tool.name}</strong>
                  <span className={`home-status-pill${codexRunning ? " is-ok" : ""}`}>
                    <i aria-hidden="true" className="home-status-dot" />
                    {codexRunning ? t("运行中") : t("未运行")}
                  </span>
                </div>
              </div>
            </div>
            <button
              className={codexRunning ? "cx-secondary" : "cx-primary"}
              disabled={launchPending}
              onClick={onLaunchCodex}
              type="button"
            >
              {codexRunning ? <RotateCcw /> : <Play />}
              {codexRunning ? t("重启") : t("启动")}
            </button>
          </div>

          <div className="home-agent-links">
            <button className="home-agent-link" onClick={() => onOpenAgent("codex", "relay")} type="button">
              <span className="home-agent-link-k">{t("连接与供应商")}</span>
              <span className="home-agent-link-v">
                <span>{modeText}</span>
                <ChevronRight aria-hidden="true" />
              </span>
            </button>
            <button className="home-agent-link" onClick={() => onOpenAgent("codex", "userScripts")} type="button">
              <span className="home-agent-link-k">{t("万物皆拓展")}</span>
              <span className="home-agent-link-v">
                <span>{t("界面、工具与钩子")}</span>
                <ChevronRight aria-hidden="true" />
              </span>
            </button>
          </div>

          <div className="home-takeover-foot">
            <div className="home-takeover-main">
              <div className="home-takeover-title">
                <span>{t("自动接管 Codex")}</span>
                {autoTakeoverOn ? <StatusBadge status={takeover.status} label={takeover.label} /> : null}
                <button
                  aria-label={`${codexOffTip} ${codexWarnTip}`}
                  className="home-help-tip"
                  title={`${codexOffTip}\n${codexWarnTip}`}
                  type="button"
                >
                  ?
                </button>
              </div>
              <div className="home-takeover-controls">
                <label className="switch-row compact relay-master-switch relay-master-switch-compact home-takeover-switch">
                  <input
                    aria-label={t("开启自动接管")}
                    checked={autoTakeoverOn === true}
                    disabled={autoTakeoverOn === null}
                    onChange={(event) => void actions.setAutoTakeover(event.currentTarget.checked)}
                    type="checkbox"
                  />
                  <ToggleVisual />
                </label>
              </div>
            </div>
            {codexTakeoverNote || takeoverNeedsLogin ? (
              <div className="home-takeover-extra">
                {codexTakeoverNote ? <p className="home-takeover-note">{codexTakeoverNote}</p> : null}
                {takeoverNeedsLogin ? (
                  <div className="home-takeover-actions">
                    <button className="cx-secondary" onClick={() => void actions.setWatcherEnabled(true)} type="button">
                      {t("登录时打开 Codex #")}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      );
    }

    if (tool.id === "claude" || tool.id === "claude-desktop") {
      const claudeConnected = (hasClaudeCode && viaGateway) || (hasClaudeDesktop && claudeDesktopConnected);
      const codeStatus = viaGateway
        ? t("经本地服务")
        : claudeDirectName
          ? tf("直连 · {0}", [claudeDirectName])
          : t("直连");
      // Claude Desktop 只能经本地服务，没有直连一说：没接入就直说「未接入」，和侧栏一致。
      const desktopStatus = claudeDesktopConnected ? t("经本地服务") : t("未接入");
      const primaryClaudeTool: ToolId = hasClaudeCode ? "claude" : "claude-desktop";
      return (
        <div className="home-agent-card" key="claude">
          <div className="home-agent-top">
            <div className="home-agent-identity" onClick={() => onOpenAgent(primaryClaudeTool)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpenAgent(primaryClaudeTool); } }}>
              <CxStatusIcon tone={claudeConnected ? "ok" : "off"}>
                <AgentGlyph agent="claude" className="home-agent-glyph" />
              </CxStatusIcon>
              <div className="home-agent-title-wrap">
                <div className="home-agent-title-row">
                  <strong>Claude</strong>
                  <span className={`home-status-pill${claudeConnected ? " is-ok" : ""}`}>
                    <i aria-hidden="true" className="home-status-dot" />
                    {claudeConnected ? t("经本地服务") : hasClaudeCode ? t("直连") : t("未接入")}
                  </span>
                </div>
              </div>
            </div>
            <button className="cx-secondary" onClick={() => onOpenAgent(primaryClaudeTool)} type="button">
              {t("进入管理")}
              <ChevronRight aria-hidden="true" />
            </button>
          </div>

          <div className="home-agent-links">
            {hasClaudeCode ? (
              <button className="home-agent-link" onClick={() => onOpenAgent("claude", "claudeProviders")} type="button">
                <span className="home-agent-link-k">Claude Code</span>
                <span className="home-agent-link-v">
                  <span>{codeStatus}</span>
                  <ChevronRight aria-hidden="true" />
                </span>
              </button>
            ) : null}
            {hasClaudeDesktop ? (
              <button className="home-agent-link" onClick={() => onOpenAgent("claude-desktop", "claudeDesktopProviders")} type="button">
                <span className="home-agent-link-k">Claude Desktop</span>
                <span className="home-agent-link-v">
                  <span>{desktopStatus}</span>
                  <ChevronRight aria-hidden="true" />
                </span>
              </button>
            ) : null}
          </div>

          {hasClaudeDesktop ? (
            <ClaudeAutoTakeoverRow
              key="claude-auto-takeover"
              loginReminder
              onEnableLogin={() => actions.setWatcherEnabled(true)}
              title={t("自动接管 Claude")}
              variant="card-footer"
            />
          ) : null}
        </div>
      );
    }

    return (
      <div className="home-agent-card" key={tool.id}>
        <div className="home-agent-top">
          <div className="home-agent-identity" onClick={() => onOpenAgent(tool.id)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpenAgent(tool.id); } }}>
            <CxStatusIcon tone={viaGateway ? "ok" : "off"}>
              <AgentGlyph agent={tool.id} className="home-agent-glyph" />
            </CxStatusIcon>
            <div className="home-agent-title-wrap">
              <div className="home-agent-title-row">
                <strong>{tool.name}</strong>
                <span className={`home-status-pill${viaGateway ? " is-ok" : ""}`}>
                  <i aria-hidden="true" className="home-status-dot" />
                  {viaGateway ? t("经本地服务") : gatewayInUse ? t("未接入") : t("直连")}
                </span>
              </div>
            </div>
          </div>
          <button className="cx-secondary" onClick={() => onOpenAgent(tool.id)} type="button">
            {t("进入管理")}
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  };

  // 本地服务一行小字放在「状态」标题右侧：没接入时说明在直连，点进去就是它的总览。
  const serviceRunning = Boolean(gateway?.helperRunning && gatewayInUse);
  const serviceLabel = serviceRunning
    ? `${t("本地服务")} · ${tf("端口 {0}", [gateway?.port ?? 0])}`
    : gatewayInUse ? `${t("本地服务")} · ${t("未运行")}` : `${t("本地服务")} · ${t("直连模式")}`;

  return (
    <div className="tp-page home-page">
      <CxSection
        aside={gateway ? (
          <button className="home-service-link" onClick={() => onNavigate("hub")} type="button">
            <i aria-hidden="true" className={`home-status-dot${serviceRunning ? " is-ok" : ""}`} />
            {serviceLabel}
            <ChevronRight aria-hidden="true" />
          </button>
        ) : null}
        title={t("状态")}
      >
        <div className="home-agent-grid">
          {homeTools.map(renderAgentCard)}
        </div>
      </CxSection>

      <CxSection
        aside={(
          <button className="home-service-link" onClick={() => onNavigate("gatewayUsage")} type="button">
            {t("用量明细")}
            <ChevronRight aria-hidden="true" />
          </button>
        )}
        title={t("今日")}
      >
        <TodayStats usage={usage} />
      </CxSection>

      <Suspense fallback={<CxCard className="hub-topology-card">{null}</CxCard>}>
        {/* 和总览页同一套紧凑布局（不传宽松变体参数），两页图表保持一致。 */}
        <HubTopologyCard
          codex={{ running: codexRunning, providerName: tools.find((tool) => tool.id === "codex")?.activeRelayName ?? null }}
          notify={actions.showMessage}
          onNavigate={(next) => onNavigate(next)}
          onOpenAgent={(agent) => onOpenAgent(agent as ToolId)}
        />
      </Suspense>
    </div>
  );
}
