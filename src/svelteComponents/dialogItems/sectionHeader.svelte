<!--
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2020-2026 Titus Evans
This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
See the LICENSE file in the repository root for the full text.
-->

<script lang="ts">
	interface Props {
		label: string
	}

	let { label }: Props = $props()
</script>

<div class="dialog_bar form_bar animated-java-section-header">
	<h4 class="name_space_left">{label}</h4>
</div>

<style>
	.animated-java-section-header {
		display: flex;
		flex-direction: row;
		justify-content: flex-start;
		align-items: center;
	}
	h4 {
		padding: 6px 24px;
		font-size: 24px;
		border-bottom: 5px solid var(--color-back);
		background-color: var(--color-button);
		font-family: 'MinecraftFull';
	}
</style>
