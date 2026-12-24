<script lang="ts">
  import { PREVIEW_WIDTHS, type PreviewDevice } from "./demo-adapter.ts";

  const options = [
    { id: "desktop", label: "Fit window", width: 0 },
    { id: "tablet", label: "Tablet", width: PREVIEW_WIDTHS.tablet },
    { id: "phone", label: "Phone", width: PREVIEW_WIDTHS.phone },
  ] as const;

  function resolveDefaultSha(): string {
    try {
      const sha = (globalThis as Record<string, unknown>).__MSO_BUILD_SHA__;
      if (typeof sha === "string" && sha.trim()) return sha.trim();
    } catch { /* ignore */ }
    return "dev";
  }

  let {
    height = $bindable(0),
    visible = true,
    viewportWidth,
    buildSha = resolveDefaultSha(),
    previewDevice = "desktop",
    onPreviewDeviceChange,
  }: {
    height?: number;
    visible?: boolean;
    viewportWidth: number;
    buildSha?: string;
    previewDevice?: PreviewDevice;
    onPreviewDeviceChange?: (device: PreviewDevice) => void;
  } = $props();

  let active = $derived(previewDevice !== "desktop" && PREVIEW_WIDTHS[previewDevice] < viewportWidth ? previewDevice : "desktop");
  let displaySha = $derived(buildSha.trim() || "dev");

  function selectDevice(device: PreviewDevice) {
    if (device !== previewDevice) onPreviewDeviceChange?.(device);
  }
</script>

{#if visible}
  <aside bind:offsetHeight={height} class="demo-banner" role="region" aria-label="Demo mode banner" data-preview-device={previewDevice}>
    <div class="demo-banner-info">
      <span class="demo-product">MSO</span>
      <span class="demo-badge">Demo</span>
      <span class="demo-copy">
        Offline synthetic data <span class="build">Build <code>{displaySha}</code></span>
      </span>
    </div>

    {#if viewportWidth > PREVIEW_WIDTHS.phone}
    <div class="demo-viewport-controls" role="group" aria-label="Viewport preview size">
      <span class="demo-viewport-label">Viewport</span>
      {#each options.filter(o => o.width < viewportWidth) as option (option.id)}
        <button
          type="button"
          class="demo-viewport-btn"
          data-device={option.id}
          class:active={active === option.id}
          aria-pressed={active === option.id}
          title={`${option.label} (${option.width || viewportWidth}px)`}
          onclick={() => selectDevice(option.id)}
        >
          {option.label}
          <span class="demo-width-hint">{option.width || viewportWidth}px</span>
        </button>
      {/each}
    </div>
    {/if}
  </aside>
{/if}

<style>
  .demo-banner {
    position: relative;
    z-index: 60;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem 1rem;
    min-height: 44px;
    padding: 0.25rem clamp(0.625rem, 1.5vw, 1.25rem);
    background: var(--panel-solid);
    color: var(--text);
    border-block-end: 1px solid var(--border);
    font: 500 0.75rem/1.35 var(--font-sans);
  }

  .demo-banner-info, .demo-viewport-controls, .demo-viewport-btn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
  }

  .demo-product {
    font-size: 1rem;
    font-weight: 750;
    letter-spacing: -0.055em;
  }
  .demo-badge {
    padding: 0.15rem 0.36rem;
    background: var(--text);
    color: var(--panel-solid);
    font: 600 0.6875rem/1.25 var(--font-mono);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .demo-copy { overflow-wrap: anywhere; }
  .build {
    margin-inline-start: 0.5rem;
    padding-inline-start: 0.75rem;
    border-inline-start: 1px solid var(--border);
    font-size: 0.6875rem;
  }
  .demo-copy code, .demo-width-hint {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }
  .demo-viewport-controls {
    flex-wrap: wrap;
    gap: 0.15rem;
  }
  .demo-viewport-label {
    margin-inline-end: 0.5rem;
    font-size: 0.6875rem;
  }
  .demo-viewport-btn {
    position: relative;
    justify-content: center;
    gap: 0.36rem;
    min-height: max(44px, var(--ui-control-height));
    padding: 0.26rem 0.625rem;
    border: 1px solid transparent;
    border-radius: var(--ui-control-radius, 0.375rem);
    color: var(--text);
    background: transparent;
    font: inherit;
    font-size: 0.75rem;
    cursor: pointer;
  }
  .demo-viewport-btn::before {
    content: "";
    width: 0.9rem;
    height: 0.6rem;
    border: 1.5px solid currentColor;
    border-radius: 2px;
  }
  .demo-viewport-btn[data-device="tablet"]::before { width: 0.66rem; height: 0.85rem; }
  .demo-viewport-btn[data-device="phone"]::before { width: 0.5rem; height: 0.85rem; }
  .demo-viewport-btn.active {
    background: var(--text);
    color: var(--panel-solid);
    font-weight: 650;
  }
  .demo-viewport-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .demo-width-hint { font-size: 0.6875rem; font-weight: 400; }

  @media (hover: hover) {
    .demo-viewport-btn:not(.active):hover { border-color: var(--text); }
  }
  @media (prefers-reduced-motion: no-preference) {
    .demo-viewport-btn { transition: color 140ms, background-color 140ms, border-color 140ms; }
  }
  @media (max-width: 1100px) { .build { display: none; } }
  @media (max-width: 910px) { .demo-viewport-label, .demo-width-hint { display: none; } }
  @media (max-width: 600px) {
    .demo-banner-info { flex-wrap: wrap; gap: 0.35rem; }
    .demo-viewport-controls { width: 100%; }
    .demo-viewport-btn { flex: 1; }
  }

  /* This banner is mounted only in the public demo. Leave installed shells alone. */
  .demo-banner ~ :global(.workspace[data-build-mode="demo"] .monitor-widget .head-actions button) {
    min-height: max(44px, var(--ui-control-height));
    min-width: 44px;
  }
  @media (max-width: 480px) {
    .demo-banner ~ :global(.workspace[data-build-mode="demo"] .monitor-widget .head-actions > button) {
      flex: 1;
      justify-content: center;
      color: var(--text);
      background: var(--panel-solid);
    }
  }
  @media (max-width: 345px) {
    /* Handset embeds are narrower than the device. Keep both units visible. */
    .demo-banner ~ :global(.workspace[data-build-mode="demo"] .monitor-widget .head-actions .interval-group) {
      flex: 1 0 100%;
      justify-content: space-between;
    }
    .demo-banner ~ :global(.workspace[data-build-mode="demo"] .monitor-widget.is-compact .kpi) {
      flex-direction: column;
      align-items: flex-start;
      gap: 1px;
    }
    .demo-banner ~ :global(.workspace[data-build-mode="demo"] .monitor-widget.is-compact .kpi-head) {
      height: auto;
      flex: none;
      line-height: 12px;
    }
    .demo-banner ~ :global(.workspace[data-build-mode="demo"] .monitor-widget.is-compact .kpi-value) {
      max-width: 100%;
      width: auto;
      line-height: 15px;
    }
  }
  @media (forced-colors: active) {
    .demo-viewport-btn.active { border-color: Highlight; text-decoration: underline; }
  }
</style>
