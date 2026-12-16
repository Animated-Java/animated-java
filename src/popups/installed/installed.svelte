<!--
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2020-2026 Titus Evans
This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
See the LICENSE file in the repository root for the full text.
-->

<script lang="ts" module>
	import AnimatedJavaIcon from '../../assets/animated_java_icon.svg'
	import { PACKAGE } from '../../constants'
</script>

<div class="content-container">
	<div class="header-container">
		<!-- svelte-ignore a11y_missing_attribute -->
		<img src={AnimatedJavaIcon} width="256px" />
		<div>
			<h1>Welcome to Animated Java!</h1>
			<h3>{PACKAGE.description}</h3>
		</div>
	</div>
	<div class="another-container">
		<h2>Not Sure Where to Start?</h2>
		<p>
			Check out our <a
				href="https://animated-java.dev/docs/getting-started/your-first-blueprint"
				>getting started</a
			> page to learn how to use Animated Java!
		</p>
		<p>
			You can open our docs at any time via the Animated Java menu at the top of the screen.
		</p>
		<h2>Need Help?</h2>
		<p>
			Join our <a href="https://animated-java.dev/discord">Discord server</a> to ask questions via
			our support channel.
		</p>
	</div>
</div>

<style>
	.another-container {
		display: flex;
		align-items: flex-start;
		flex-direction: column;
		padding: 0 10%;
	}

	.content-container {
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	p {
		text-align: left;
	}

	h2 {
		text-align: center;
		margin-top: 2rem;
		/* color: var(--color-subtle_text); */
		font-weight: 500;
		border-bottom: 1px solid var(--color-accent);
		margin-bottom: 1rem;
	}

	.header-container {
		display: flex;
		align-items: center;
		margin-top: 1rem;
		justify-content: center;
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.header-container div {
		display: flex;
		flex-direction: column;
		justify-content: center;
		margin-left: 2rem;
	}
	.header-container img {
		border-radius: 16px;
		box-shadow: 4px 4px 8px -4px black;
	}
	.header-container h1 {
		margin: 0px;
		border-bottom: 1px solid var(--color-accent);
		margin-bottom: 4px;
	}
	.header-container h3 {
		margin: 0px;
		color: var(--color-subtle_text);
		font-size: medium;
		max-width: 23rem;
	}
</style>
