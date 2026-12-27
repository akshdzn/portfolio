<script lang="ts">
  import faceIcon from './assets/figma/face.svg'
  import githubIcon from './assets/figma/github.svg'
  import instagramIcon from './assets/figma/instagram.svg'
  import ExternalLink from './lib/ExternalLink.svelte'
  import PhysicsIcons from './lib/PhysicsIcons.svelte'
  import Prism from './lib/Prism.svelte'
  import ProjectCard from './lib/ProjectCard.svelte'
  import RichText from './lib/RichText.svelte'
  import Tooltip from './lib/Tooltip.svelte'
  import { defaultProjects } from './lib/defaultProjects'
  import type { Project } from './lib/types'

  interface Props {
    projects?: Project[]
  }

  let { projects = defaultProjects }: Props = $props()

  const contactInfo = {
    github: 'https://github.com/akshdzn',
    instagram: 'https://instagram.com/akshznd',
    email: 'akshdzn@gmail.com',
  }

  const footerIcons = [
    { src: '/tools/affinity.png', name: 'Affinity' },
    { src: '/tools/agy.png', name: 'Antigravity' },
    { src: '/tools/figma.png', name: 'Figma' },
    { src: '/tools/npm.png', name: 'npm' },
    { src: '/tools/rust.png', name: 'Rust' },
    { src: '/tools/tauri.png', name: 'Tauri' },
    { src: '/tools/zed.png', name: 'Zed' },
  ]

  let isMobile = $state(false)

  $effect(() => {
    const mq = window.matchMedia('(max-width: 768px)')
    const sync = () => {
      isMobile = mq.matches
    }
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  })
</script>

<div class="prism-bg" aria-hidden="true">
  <Prism splitGap={isMobile ? 0 : 0.4} />
</div>

<main class="page">
  <div class="content">
    <header class="intro">
      <div class="headline">
        <h1 class="headline-row type-display-semibold">
          <span>Hi,</span>
          <img src={faceIcon} alt="" class="face-icon" width="38" height="20" />
          <span>I’m Akshay V V,</span>
        </h1>

        <p class="headline-row type-display-medium">
          <span>A software engineer</span>
          <span class="tooltip-trigger">
            <a
              href={contactInfo.github}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
              class="icon-link"
            >
              <img src={githubIcon} alt="" class="social-icon" width="29" height="29" />
            </a>
            <span class="tooltip-slot">
              <Tooltip LinkText="GitHub" />
            </span>
          </span>
        </p>

        <p class="headline-row type-display-medium">
          <span>and Designer</span>
          <span class="tooltip-trigger">
            <a
              href={contactInfo.instagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              class="icon-link"
            >
              <img src={instagramIcon} alt="" class="social-icon" width="29" height="29" />
            </a>
            <span class="tooltip-slot">
              <Tooltip LinkText="Instagram" />
            </span>
          </span>
        </p>
      </div>

      <p class="tagline type-display-medium">
        based in <span class="text-dark">India</span> who makes
        <span class="fun-word"
          ><span class="fun-f">f</span><span class="fun-u">u</span><span class="fun-n">n</span></span
        >
        and <span class="text-blue">functional</span> software
      </p>
    </header>

    <p class="recent type-text-medium">
      <RichText
        text="I’ve been recently exploring [unkernel](https://github.com/pithings/unkernel) and developing tools with it"
        underlineColor="var(--accent-pink)"
      />
    </p>

    {#if projects.length > 0}
      <section class="projects" aria-labelledby="projects-heading">
        <h2 id="projects-heading" class="section-heading type-display-semibold">
          Projects
        </h2>

        <div class="projects-grid">
          {#each projects as project, index (`${project.name}-${index}`)}
            <ProjectCard {project} />
          {/each}
        </div>
      </section>
    {/if}

    <section class="contacts" aria-labelledby="contacts-heading">
      <h2 id="contacts-heading" class="section-heading type-display-semibold">
        Contacts
      </h2>

      <div class="contacts-list">
        <ExternalLink
          href="mailto:{contactInfo.email}"
          label="Email"
          size="md"
          external={false}
        />
        <ExternalLink
          href={contactInfo.instagram}
          label="Instagram"
          size="md"
        />
      </div>
    </section>
  </div>

  <PhysicsIcons icons={footerIcons} scale={1.2} />
</main>

<style>
  .prism-bg {
    position: fixed;
    inset: 0;
    z-index: 0;
    pointer-events: none;
  }

  .page {
    position: relative;
    z-index: 1;
    min-height: 100svh;
    display: flex;
    flex-direction: column;
    align-items: center;
    overflow: clip;
  }

  .content {
    width: 40%;
    padding: 110px 32px 72px;
    display: flex;
    flex-direction: column;
  }

  .intro {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .headline {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .headline-row {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 28px;
    line-height: 1.22;
    color: var(--text);
    white-space: nowrap;
  }

  .face-icon {
    width: 44px;
    height: 23px;
    display: block;
    flex-shrink: 0;
  }

  .social-icon {
    width: 33px;
    height: 33px;
    display: block;
    flex-shrink: 0;
  }

  .tooltip-trigger {
    position: relative;
    display: inline-flex;
    align-items: center;
  }

  .icon-link {
    display: inline-flex;
    border-radius: 6px;
    transition: opacity 150ms ease;
  }

  .icon-link:hover {
    opacity: 0.72;
  }

  .icon-link:focus-visible {
    outline: 2px solid var(--accent-blue);
    outline-offset: 2px;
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

  .tagline {
    max-width: 345px;
    font-size: 18px;
    line-height: 1.3;
    color: var(--text-muted);
  }

  .text-dark {
    color: var(--text);
  }

  .text-blue {
    color: var(--accent-blue);
  }

  .fun-word {
    white-space: nowrap;
  }

  .fun-f {
    color: var(--fun-f);
  }

  .fun-u {
    color: var(--fun-u);
  }

  .fun-n {
    color: var(--fun-n);
  }

  .recent {
    margin-top: 40px;
    font-size: 18px;
    line-height: 1.3;
    color: var(--text);
  }

  .section-heading {
    font-size: 23px;
    line-height: 1.2;
    color: var(--text);
  }

  .projects {
    margin-top: 38px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .projects-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 24px;
    row-gap: 28px;
  }

  .contacts {
    margin-top: 42px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .contacts-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  @media (max-width: 1024px) {
    .content {
      width: 70%;
      padding: 88px 32px 64px;
    }
  }

  @media (max-width: 768px) {
    .prism-bg {
      top: 0;
      right: 0;
      bottom: auto;
      left: 0;
      height: 42svh;
      overflow: hidden;
      transform: scaleY(-1);
      mask-image: linear-gradient(to top, #000 50%, transparent 100%);
      -webkit-mask-image: linear-gradient(to top, #000 50%, transparent 100%);
    }

    .prism-bg :global(.prism-container) {
      height: 200%;
    }

    .content {
      width: 100%;
      padding: 132px 24px 240px;
    }

    .headline-row {
      white-space: normal;
      flex-wrap: wrap;
      font-size: 24px;
      gap: 8px;
    }

    .face-icon {
      width: 38px;
      height: 20px;
    }

    .social-icon {
      width: 29px;
      height: 29px;
    }

    .tagline {
      max-width: 100%;
      font-size: 17px;
    }

    .recent {
      margin-top: 32px;
      font-size: 17px;
    }

    .projects {
      margin-top: 32px;
    }

    .projects-grid {
      grid-template-columns: 1fr;
      row-gap: 24px;
    }

    .contacts {
      margin-top: 36px;
    }
  }

  @media (max-width: 420px) {
    .content {
      padding: 120px 18px 260px;
    }

    .headline-row {
      font-size: 22px;
    }
  }
</style>
