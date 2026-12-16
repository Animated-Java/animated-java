<!--
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2020-2026 Titus Evans
This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
See the LICENSE file in the repository root for the full text.
-->

<script lang="ts">
	import BaseDialogItem from './baseDialogItem.svelte'

	interface Props {
		label: string
		text: string
	}

	let { label, text }: Props = $props()
</script>

<BaseDialogItem>
	{#snippet children({ id })}
		<div class="dialog_bar form_bar bar">
			<label class="name_space_left" for={id}>{label}</label>
			<p>{@html text}</p>
		</div>
	{/snippet}
</BaseDialogItem>

<style>
	.bar {
		align-items: flex-start;
		flex-direction: column;
	}
	p {
		margin: 0;
		padding: 6px 24px;
		font-size: 16px;
		color: var(--color-subtle_text);
	}
</style>
