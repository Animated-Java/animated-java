<!--
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2020-2026 Titus Evans
This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
See the LICENSE file in the repository root for the full text.
-->

<script lang="ts" module>
	import BisectHostingBanner from '../../assets/banners/bisect-hosting-promo-banner.png'
	import HeartIcon from '../../assets/heart.png'
	import KoFiImage from '../../assets/kofi_tag_white.webp'
	import MinecraftFont from '../../assets/MinecraftFull.ttf'

	if (![...document.fonts.keys()].some(v => v.family === 'MinecraftFull')) {
		void new FontFace('MinecraftFull', MinecraftFont, {}).load().then(font => {
			document.fonts.add(font)
		})
	}

	localStorage.setItem('animated_java_settings_support_me_popup', 'true')
</script>

<script lang="ts">
	let showSupportMePopup =
		localStorage.getItem('animated_java_settings_support_me_popup') === 'true'

	const clickSupportMeXButton = () => {
		localStorage.setItem('animated_java_settings_support_me_popup', 'false')
		showSupportMePopup = false
	}

	const hoverCloseButton = (e: MouseEvent) => {
		if (!(e.target instanceof HTMLElement)) return
		e.target.textContent = 'sentiment_sad'
	}

	const leaveCloseButton = (e: MouseEvent) => {
		if (!(e.target instanceof HTMLElement)) return
		e.target.textContent = 'close'
	}
</script>

{#if showSupportMePopup}
	<div class="ko-fi-popup-container">
		<div class="ko-fi-popup">
			<div class="title">
				<img class="heart" src={HeartIcon} alt="❤️" />
				<span>Animated Java?</span>
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<i
					class="material-icons icon"
					onclick={clickSupportMeXButton}
					onmouseenter={hoverCloseButton}
					onmouseleave={leaveCloseButton}
				>
					close
				</i>
			</div>
			<a href="https://ko-fi.com/snavesutit" class="ko-fi-button">
				<img src={KoFiImage} alt="" />
			</a>
		</div>
	</div>
{/if}

<div>
	<div class="bisect-hosting-banner-container">
		<a href="https://www.bisecthosting.com/animated-java">
			<img class="bisect-hosting-banner" src={BisectHostingBanner} alt="" />
		</a>
	</div>
</div>

<style>
	.bisect-hosting-banner-container {
		position: absolute;
		left: 0;
		text-align: center;
		margin-left: auto;
		margin-right: auto;
		right: 0;
		width: 75%;
		margin-top: 4px;
	}
	.bisect-hosting-banner {
		width: 100%;
		border-radius: 8px;
		vertical-align: middle;
		image-rendering: auto;
		transition: transform 0.2s ease;
	}
	.bisect-hosting-banner:hover {
		transform: scale(1.02);
		transition: transform 0.2s ease;
	}

	i {
		cursor: pointer;
		height: fit-content;
		transition:
			transform 0.2s ease 0s,
			color 0.2s ease 0s;
		text-shadow: 1.5px 1.5px 0px rgba(0, 0, 0, 0.25);
		align-self: flex-start;
	}
	i:hover {
		transform: scale(1.25);
	}

	.ko-fi-popup-container {
		position: absolute;
		top: 30px;
		left: 100%;
		font-family: 'MinecraftFull';
		font-size: 24px;
		color: white;
		overflow: hidden;
	}
	.ko-fi-popup {
		position: relative;
		padding: 10px 12px;

		background-color: #00aced;
		border-radius: 0 8px 8px 0;
		animation: slideIn 1.5s;
		line-height: 1;
	}
	.heart {
		width: 28px;
		height: 28px;
		animation: heartbeat 2s ease infinite;
	}
	@keyframes heartbeat {
		0% {
			transform: scale(1);
		}
		10% {
			transform: scale(1.2);
		}
		20% {
			transform: scale(1);
		}
	}
	.ko-fi-popup span {
		text-shadow: 0.2rem 0.2rem 0px rgba(0, 0, 0, 0.25);
	}
	.ko-fi-button img {
		width: 100%;
		image-rendering: auto;
		transition: transform 0.2s ease;
	}
	.ko-fi-button img:hover {
		transform: scale(1.05);
	}
	.ko-fi-popup .title {
		display: flex;
		align-items: center;
		gap: 1rem;
		white-space: nowrap;
		margin-bottom: 8px;
	}
	@keyframes slideIn {
		0% {
			right: 100%;
		}
		50% {
			right: 100%;
		}
		100% {
			right: 0;
		}
	}
</style>
