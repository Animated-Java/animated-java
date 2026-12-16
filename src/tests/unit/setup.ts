// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2020-2026 Titus Evans
// This file is part of Animated Java, licensed under the GNU AGPL v3 or later.
// See the LICENSE file in the repository root for the full text.

import * as nodePath from 'node:path'

// Blockbench exposes Node's `path` module as the `PathModule` global, and some
// util modules use it directly instead of importing `node:path`. Give the unit
// lane the real thing (POSIX semantics on the CI/dev platform).
;(globalThis as Record<string, unknown>).PathModule = nodePath
