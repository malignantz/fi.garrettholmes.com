<!-- "Same numbers as a table": a <details> holding a captioned table with tabular figures. -->
<script lang="ts" generics="Row extends Record<string, unknown>">
  import type { Column } from './table';

  interface Props {
    caption: string;
    columns: Column<Row>[];
    rows: Row[];
    /** Text of the disclosure line. */
    summary?: string;
    open?: boolean;
  }
  let { caption, columns, rows, summary = 'Same numbers as a table', open = $bindable(false) }: Props = $props();

  const cell = (c: Column<Row>, r: Row): string => {
    const v = r[c.key];
    if (c.format) return c.format(v, r);
    if (v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v))) return '—';
    return String(v);
  };
</script>

<details class="data-table" bind:open>
  <summary>{summary}</summary>
  {#if open}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (a scrollable region must be reachable by keyboard) -->
    <div class="table-scroll" role="region" aria-label={caption} tabindex="0">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {#each columns as c (c.key)}<th scope="col" class={{ num: c.align !== 'left' }}>{c.label}</th>{/each}
          </tr>
        </thead>
        <tbody>
          {#each rows as r, i (i)}
            <tr>
              {#each columns as c, j (c.key)}
                {#if j === 0}<th scope="row" class={{ num: c.align === 'right' }}>{cell(c, r)}</th>{:else}<td class={{ num: c.align !== 'left' }}>{cell(c, r)}</td>{/if}
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</details>
