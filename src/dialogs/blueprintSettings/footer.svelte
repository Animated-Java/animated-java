<!--
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2020-2026 Titus Evans
This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
See the LICENSE file in the repository root for the full text.
-->

<script lang="ts">
	import { localize } from '../../util/lang'
</script>

<div><span>*</span> = {localize('dialog.blueprint_settings.required_footer')}</div>

<style>
	div {
		flex-grow: 1;
		display: flex;
		align-items: center;
		gap: 4px;
	}
	span {
		color: var(--color-accent);
	}
</style>
