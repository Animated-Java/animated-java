// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

type DialogItemValueChecker<Value> =
	| ((
			value: Value
	  ) => { type: string; message: string } | Promise<{ type: string; message: string }>)
	| undefined

interface CollectionItem {
	icon?: string
	name: string
	value: string
}
