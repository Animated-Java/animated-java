// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import { injectComponent } from 'svelte-patching-tools'
import { SvelteDialogSidebar } from 'svelte-patching-tools/blockbench'
import { updateRotationConstraints } from '../../formats/blueprint'
import {
	EXPORT,
	EXPORT_DEBUG,
	OPEN_ABOUT,
	OPEN_DOCUMENTATION,
} from '../../interface/animatedJavaBarItem'
import { updateAllCubeOutlines } from '../../mods/cube'
import { VanillaBlockDisplay } from '../../outliner/vanillaBlockDisplay'
import { VanillaItemDisplay } from '../../outliner/vanillaItemDisplay'
import { createScopedTranslator } from '../../util/lang'
import AdsComponent from './blueprintSettingsAds.svelte'
import FooterComponent from './footer.svelte'
import CollectionComponent from './pages/collection.svelte'
import DatapackComponent from './pages/datapack.svelte'
import EventFunctionsComponent from './pages/eventFunctions.svelte'
import GeneralComponent from './pages/general.svelte'
import MiscComponent from './pages/misc.svelte'
import PluginComponent from './pages/plugin.svelte'
import PreviewComponent from './pages/preview.svelte'
import ResourcepackComponent from './pages/resourcepack.svelte'
import RigComponent from './pages/rig.svelte'

const localize = createScopedTranslator('dialog.blueprint_settings')

export function openBlueprintSettings() {
	const dialog = new SvelteDialogSidebar({
		id: `animated_java_blueprint_settings`,
		title: localize('title'),
		pages: {
			general: {
				component: GeneralComponent,
				label: localize('pages.general.title'),
				icon: 'settings',
			},
			collection: {
				component: CollectionComponent,
				condition: () => !!Project.animated_java.collection,
				label: localize('pages.collection.title'),
				icon: 'collections_bookmark',
			},
			resourcepack: {
				component: ResourcepackComponent,
				condition: () => Project.pluginMode.get() === false,
				label: localize('pages.resource_pack.title'),
				icon: 'image',
			},
			datapack: {
				component: DatapackComponent,
				condition: () => Project.pluginMode.get() === false,
				label: localize('pages.datapack.title'),
				icon: 'database',
			},
			rig: {
				component: RigComponent,
				label: localize('pages.rig.title'),
				icon: 'fa-person',
				condition: () =>
					Project.pluginMode.get() === false &&
					Project.animated_java.data_pack_export_mode !== 'none',
			},
			eventFunctions: {
				component: EventFunctionsComponent,
				condition: () => Project.pluginMode.get() === false,
				label: localize('pages.event_functions.title'),
				icon: 'functions',
			},
			plugin: {
				component: PluginComponent,
				condition: () => Project.pluginMode.get() === true,
				label: localize('pages.plugin.title'),
				icon: 'fa-paper-plane',
			},
			preview: {
				component: PreviewComponent,
				label: localize('pages.preview.title'),
				icon: 'visibility',
			},
			misc: {
				component: MiscComponent,
				label: localize('pages.misc.title'),
				icon: 'tune',
			},
		},
		footer: {
			component: FooterComponent,
		},
		pageSwitchActions: [
			OPEN_DOCUMENTATION.get()!,
			OPEN_ABOUT.get()!,
			EXPORT_DEBUG.get()!,
			EXPORT.get()!,
		],
		width: 1024,
		defaultPage: 'general',
		disableKeybinds: true,
		buttons: [tl('dialog.close')],
		onOpen() {
			injectComponent({
				component: AdsComponent,
				elementSelector: () => dialog.object,
			})
		},
		onClose: () => {
			VanillaBlockDisplay.forceUpdateAll()
			VanillaItemDisplay.forceUpdateAll()
			VanillaItemDisplay.forceUpdateAll()
			updateRotationConstraints()
			updateAllCubeOutlines()
			Canvas.updateAll()
		},
	})
	dialog.show()
	return dialog
}
