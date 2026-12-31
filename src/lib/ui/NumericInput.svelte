<!--
  The text field behind MoneyField, PercentField and NumberField. The reader's text is never
  rewritten while the field has focus (so the caret stays put); it is formatted on blur. Values
  outside [min, max] are clamped and the field says so in words.
-->
<script lang="ts">
  import Hint from './Hint.svelte';
  import { clampWithMessage } from '../format';

  interface Props {
    label: string;
    value: number | null;
    parse: (text: string) => number | null;
    format: (value: number) => string;
    /** How a limit is written in the clamp message (default: format). */
    showLimit?: (value: number) => string;
    min?: number;
    max?: number;
    /** Round to whole numbers. */
    integer?: boolean;
    /** Empty text means null ("not entered"). */
    nullable?: boolean;
    hint?: string;
    /** Text after the label, e.g. "today's dollars". */
    unit?: string;
    inputmode?: 'decimal' | 'numeric' | 'text';
    placeholder?: string;
    /** 'block': label, hint and message around the input. 'inline': input only (for the hero sentence). */
    variant?: 'block' | 'inline';
    /** Label read by screen readers only. */
    hideLabel?: boolean;
    /** Called with each usable value instead of assigning `value`. */
    oncommit?: (value: number | null) => void;
    /** The current clamp or reading message (bindable, so a parent can place it). */
    message?: string | null;
    /** Extra ids for aria-describedby. */
    describedby?: string;
    id?: string;
    disabled?: boolean;
    class?: string;
  }

  let {
    label,
    value = $bindable(),
    parse,
    format,
    showLimit,
    min = -Infinity,
    max = Infinity,
    integer = false,
    nullable = false,
    hint,
    unit,
    inputmode = 'decimal',
    placeholder,
    variant = 'block',
    hideLabel = false,
    oncommit,
    message = $bindable(null),
    describedby,
    id: idProp,
    disabled = false,
    class: cls = '',
  }: Props = $props();

  const autoId = $props.id();
  const id = $derived(idProp ?? `f-${autoId}`);
  const hintId = $derived(`${id}-hint`);
  const msgId = $derived(`${id}-msg`);

  let focused = $state(false);
  let hintOpen = $state(false);
  let text = $state('');

  const shown = (v: number | null | undefined): string => (typeof v === 'number' && Number.isFinite(v) ? format(v) : '');

  // Follow outside changes (resets, loads) whenever the reader is not typing here.
  $effect(() => {
    const v = value;
    if (!focused) text = shown(v);
  });

  function commit(v: number | null): void {
    if (oncommit) oncommit(v);
    else value = v;
  }

  function read(raw: string, live: boolean): void {
    const t = raw.trim();
    if (t === '') {
      if (nullable) {
        commit(null);
        message = null;
      } else if (!live) {
        message = `Left as ${shown(value) || 'it was'}: this field needs a number.`;
      }
      return;
    }
    const p = parse(t);
    if (p === null && /^[-−–]\s*[$\d.]/.test(t)) {
      message = live ? 'This field cannot be negative.' : `This field cannot be negative; kept ${shown(value) || 'the last value'}.`;
      return;
    }
    if (p === null) {
      message = live ? 'Not a number this field can read yet.' : `Not a number this field can read; kept ${shown(value) || 'the last value'}.`;
      return;
    }
    let v = p;
    let note: string | null = null;
    if (integer && !Number.isInteger(v)) {
      v = Math.round(v);
      note = `Whole numbers only; using ${v}.`;
    }
    const c = clampWithMessage(v, min, max, showLimit ?? format);
    message = c.message ?? note;
    if (c.value !== value) commit(c.value);
  }

  function oninput(e: Event & { currentTarget: HTMLInputElement }): void {
    text = e.currentTarget.value;
    read(text, true);
  }

  function onblur(): void {
    read(text, false);
    focused = false;
  }

  const describedBy = $derived(
    [hint && variant === 'block' ? hintId : null, message ? msgId : null, describedby].filter(Boolean).join(' ') || undefined,
  );
</script>

{#if variant === 'inline'}
  <label class="sr-only" for={id}>{label}</label>
  <!-- The hidden copy of the text sizes the field to what is typed, in the field's own font. -->
  <span class="inline-wrap {cls}" data-text={(text || placeholder || '') + ' '}>
    <input
      {id}
      class="inline-input"
      type="text"
      size="1"
      {inputmode}
      autocomplete="off"
      spellcheck="false"
      {placeholder}
      {disabled}
      value={text}
      aria-describedby={describedBy}
      aria-invalid={message ? 'true' : undefined}
      onfocus={() => (focused = true)}
      {oninput}
      {onblur}
    />
  </span>
{:else}
  <div class="field {cls}">
    <div class="field-head">
      <label for={id} class={{ 'sr-only': hideLabel }}>{label}{#if unit}<span class="unit"> {unit}</span>{/if}</label>
      {#if hint}<Hint part="toggle" id={hintId} {label} bind:open={hintOpen} />{/if}
    </div>
    {#if hint}<Hint part="text" id={hintId} {label} text={hint} open={hintOpen} />{/if}
    <input
      {id}
      class="text-input"
      type="text"
      {inputmode}
      autocomplete="off"
      spellcheck="false"
      {placeholder}
      {disabled}
      value={text}
      aria-describedby={describedBy}
      aria-invalid={message ? 'true' : undefined}
      onfocus={() => (focused = true)}
      {oninput}
      {onblur}
    />
    <p class="field-msg" id={msgId} aria-live="polite">{message ?? ''}</p>
  </div>
{/if}
