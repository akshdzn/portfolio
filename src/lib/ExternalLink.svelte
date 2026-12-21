<script lang="ts">
  import arrowIcon from '../assets/figma/arrow-up-right.svg'

  interface Props {
    href: string
    label: string
    size?: 'sm' | 'md'
    external?: boolean
  }

  let { href, label, size = 'sm', external = true }: Props = $props()
</script>

<a
  {href}
  class={['external-link', 'type-display-semibold', `is-${size}`]}
  target={external ? '_blank' : undefined}
  rel={external ? 'noopener noreferrer' : undefined}
>
  <span>{label}</span>
  <img src={arrowIcon} alt="" class="arrow" width="14" height="14" />
</a>

<style>
  .external-link {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    color: var(--accent-blue);
    text-decoration: none;
    line-height: 1.25;
    width: fit-content;
    transition: opacity 150ms ease;
  }

  .external-link:hover {
    opacity: 0.72;
  }

  .external-link:focus-visible {
    outline: 2px solid var(--accent-blue);
    outline-offset: 2px;
    border-radius: 3px;
  }

  .is-sm {
    font-size: 14px;
  }

  .is-md {
    font-size: 18px;
  }

  .arrow {
    width: 16px;
    height: 16px;
    display: block;
    flex-shrink: 0;
    transition: transform 150ms ease;
  }

  .external-link:hover .arrow {
    transform: translate(1px, -1px);
  }
</style>
