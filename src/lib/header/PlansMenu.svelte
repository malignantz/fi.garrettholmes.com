<!-- Placeholder for the saved-plans menu (save, open, duplicate, rename, delete, export, import). -->
<script lang="ts">
  import { app } from '../state/app.svelte';
</script>

<span class="plans-stub small muted">
  {app.active.name}{#if app.unsaved}<span> · not saved</span>{/if}
</span>
