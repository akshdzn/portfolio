<script lang="ts">
  import ExternalLink from './ExternalLink.svelte'
  import RichText from './RichText.svelte'
  import type { Project } from './types'

  interface Props {
    project: Project
  }

  let { project }: Props = $props()
</script>

<article class="project-card">
  <div class="project-header">
    {#if project.icon}
      <img
        src={project.icon}
        alt="{project.name} icon"
        class="project-icon"
        width="24"
        height="24"
      />
    {/if}
    <h3 class="project-title type-display-medium">{project.name}</h3>
  </div>

  <div class="project-body">
    <p class="project-description type-text-regular">
      <RichText text={project.description} />
    </p>

    {#if project.githubUrl || project.websiteUrl}
      <div class="project-links">
        {#if project.githubUrl}
          <ExternalLink href={project.githubUrl} label="Github" size="sm" />
        {/if}
        {#if project.websiteUrl}
          <ExternalLink href={project.websiteUrl} label="Website" size="sm" />
        {/if}
      </div>
    {/if}
  </div>
</article>

<style>
  .project-card {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .project-header {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .project-icon {
    width: 28px;
    height: 28px;
    object-fit: cover;
    flex-shrink: 0;
    display: block;
  }

  .project-title {
    font-size: 22px;
    line-height: 1.2;
    color: var(--text);
  }

  .project-body {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .project-description {
    font-size: 17px;
    line-height: 1.35;
    color: var(--text);
  }

  .project-links {
    display: flex;
    align-items: center;
    gap: 14px;
  }
</style>
