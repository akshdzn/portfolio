<script lang="ts">
  interface Props {
    LinkText: string
  }

  let { LinkText }: Props = $props()
</script>

<span class="tooltip" role="tooltip">
  <span class="tooltip-label type-text-medium">{LinkText}</span>
  <span class="tooltip-tail" aria-hidden="true"></span>
</span>

<style>
  .tooltip {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 4px 10px;
    background-color: var(--bg);
    border-radius: 55px;
    filter: drop-shadow(0px 1px 3px rgba(0, 0, 0, 0.25));
    white-space: nowrap;
    pointer-events: none;
    user-select: none;
  }

  .tooltip-label {
    position: relative;
    z-index: 1;
    font-size: 16px;
    line-height: 1.2;
    color: var(--text);
  }

  .tooltip-tail {
    position: absolute;
    left: 50%;
    bottom: -4px;
    width: 11px;
    height: 11px;
    background-color: var(--bg);
    border-radius: 2px;
    transform: translateX(-50%) rotate(45deg);
    z-index: 0;
  }
</style>
