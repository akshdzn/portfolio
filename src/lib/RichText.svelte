<script lang="ts">
  import { annotate } from '@shardsui/notation'
  import { parseDescription } from './parseDescription'

  interface Props {
    text: string
    underlineColor?: string
    wobble?: number
  }

  let { text, underlineColor = 'var(--accent-blue)', wobble = 2 }: Props = $props()

  let segments = $derived(parseDescription(text))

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
    <a
      href={segment.href}
      class="inline-link"
      target={segment.external ? '_blank' : undefined}
      rel={segment.external ? 'noopener noreferrer' : undefined}
      {@attach notationUnderline}
    >{segment.label}</a>
  {:else}
    {segment.text}
  {/if}
{/each}

<style>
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
