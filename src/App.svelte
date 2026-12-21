<script lang="ts">
  import faceIcon from './assets/figma/face.svg'
  import githubIcon from './assets/figma/github.svg'
  import instagramIcon from './assets/figma/instagram.svg'
  import squiggleSvg from './assets/figma/squiggle.svg'
  import ExternalLink from './lib/ExternalLink.svelte'
  import Prism from './lib/Prism.svelte'
  import ProjectCard from './lib/ProjectCard.svelte'
  import { defaultProjects } from './lib/defaultProjects'
  import type { Project } from './lib/types'

  interface Props {
    projects?: Project[]
  }

  let { projects = defaultProjects }: Props = $props()
</script>

<div class="prism-bg" aria-hidden="true">
  <Prism />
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
          <img src={githubIcon} alt="GitHub" class="social-icon" width="29" height="29" />
        </p>

        <p class="headline-row type-display-medium">
          <span>and Designer</span>
          <img src={instagramIcon} alt="Instagram" class="social-icon" width="29" height="29" />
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
      I’ve been recently exploring Linux and developing
      <span class="broski">
        Broski
        <img src={squiggleSvg} alt="" class="squiggle" width="46" height="5" />
      </span>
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
          href="mailto:akshay@example.com"
          label="Email"
          size="md"
          external={false}
        />
        <ExternalLink
          href="https://instagram.com"
          label="Instagram"
          size="md"
        />
      </div>
    </section>
  </div>
</main>

<style>
  .prism-bg {
    position: fixed;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    -webkit-mask-image: linear-gradient(
      to right,
      black 0%,
      black 16%,
      transparent 30%,
      transparent 70%,
      black 84%,
      black 100%
    );
    mask-image: linear-gradient(
      to right,
      black 0%,
      black 16%,
      transparent 30%,
      transparent 70%,
      black 84%,
      black 100%
    );
  }

  .page {
    position: relative;
    z-index: 1;
    min-height: 100svh;
    display: flex;
    justify-content: center;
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

  .broski {
    position: relative;
    display: inline-block;
  }

  .squiggle {
    position: absolute;
    left: 0;
    bottom: -5px;
    width: 100%;
    height: 6px;
    display: block;
    pointer-events: none;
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

  @media (max-width: 540px) {
    .prism-bg {
      opacity: 0;
    }

    .content {
      width: 100%;
      padding: 64px 24px 48px;
    }

    .headline-row {
      white-space: normal;
      flex-wrap: wrap;
    }

    .projects-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
