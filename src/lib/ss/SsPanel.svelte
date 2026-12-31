<!--
  Placeholder for "work it out from my earnings record" and "quick estimate", shown under each
  person's Social Security fields. Replaced by the Social Security author; keep the props.
  The pasted record goes through app.setEarnings(person, text) and never into a link.
-->
<script lang="ts">
  interface Props {
    /** Which person: 1 (you) or 2 (partner). */
    person: 1 | 2;
  }
  let { person }: Props = $props();
</script>

<p class="field-note" data-ss-person={person}>Working the benefit out from an earnings record is not built yet.</p>
