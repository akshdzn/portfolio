<script lang="ts">
  import { annotate } from '@shardsui/notation'
  import { parseDescription } from './parseDescription'
  import Tooltip from './Tooltip.svelte'

  interface Props {
    text: string
    underlineColor?: string
    wobble?: number
  }

  let { text, underlineColor = 'var(--accent-blue)', wobble = 2 }: Props = $props()

  let segments = $derived(parseDescription(text))

  function formatLinkText(href: string): string {
    return href.replace(/^https?:\/\//i, '').replace(/\/$/, '')
  }

  function notationUnderline(node: HTMLElement) {
    const annotation = annotate(node, {
      type: 'underline',
      color: underlineColor,
      strokeWidth: 2,
      padding: { bottom: 1 },
      iterations: 1,
      wobble,
    })
    annotation.show()

    return () => {
      annotation.remove()
    }
  }
</script>

{#each segments as segment, i (`${segment.type}-${i}`)}
  {#if segment.type === 'link'}
    <span class="tooltip-trigger">
      <a
        href={segment.href}
        class="inline-link"
        target={segment.external ? '_blank' : undefined}
        rel={segment.external ? 'noopener noreferrer' : undefined}
        {@attach notationUnderline}
      >{segment.label}</a>
      <span class="tooltip-slot">
        <Tooltip LinkText={formatLinkText(segment.href)} />
      </span>
    </span>
  {:else}
    {segment.text}
  {/if}
{/each}

<style>
  .tooltip-trigger {
    position: relative;
    display: inline;
  }

  .tooltip-slot {
    position: absolute;
    bottom: calc(100% + 10px);
    left: 50%;
    transform: translateX(-50%) translateY(4px);
    opacity: 0;
    pointer-events: none;
    z-index: 20;
    transition:
      opacity 150ms ease,
      transform 150ms ease;
  }

  .tooltip-trigger:hover .tooltip-slot,
  .tooltip-trigger:focus-within .tooltip-slot {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }

  .inline-link {
    color: inherit;
    text-decoration: none;
    transition: opacity 150ms ease;
  }

  .inline-link:hover {
    opacity: 0.72;
  }

  .inline-link:focus-visible {
    outline: 2px solid var(--accent-blue);
    outline-offset: 2px;
    border-radius: 3px;
  }
</style>
