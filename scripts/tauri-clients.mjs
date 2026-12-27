#!/usr/bin/env node
// Puts the app's registrations at Google and Microsoft beside the built Tauri app, as the Electron
// package carries them. They are not in the repository (scripts/prepare-release.cjs writes them);
// without them the app runs, and its accounts say that this version cannot connect.
import { copyFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const path = name => fileURLToPath(new URL('../' + name, import.meta.url))
const from = path('build/desktop-clients.json')
if (existsSync(from)) copyFileSync(from, path('src-tauri/target/release/desktop-clients.json'))
else console.log('No build/desktop-clients.json: this build cannot connect accounts.')
