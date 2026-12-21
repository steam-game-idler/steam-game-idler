'use client'

import { useEffect } from 'react'

// Troubleshooting used to be one long page, and its `#anchor` links are spread across GitHub
// issues, Discord, changelogs and search results. Fragments never reach the server, so
// vercel.json can't redirect them; this sends an old `/docs/troubleshooting#id` link to the
// subpage that now holds that entry. Entry ids didn't change, only their page did. Old section
// headings map to the closest subpage.
const MOVED_ANCHORS: Record<string, string> = {
  // Old section headings
  'installation-issues': 'install-and-startup#installation',
  'startup-issues': 'install-and-startup#startup',
  'update-issues': 'install-and-startup#updates',
  'sign-in-issues': 'sign-in',
  'idling-issues': 'idling',
  'free-games-issues': 'free-games',
  'card-farming--inventory-manager-issues': 'card-farming-and-inventory',
  'achievement-manager--unlocker-issues': 'achievements',
  'settings--data-issues': 'settings-and-data',
  'general-performance-issues': 'performance',
  'linux-specific-notes': 'install-and-startup',
  'macos-specific-notes': 'install-and-startup',

  // Install & startup
  'install-fails': 'install-and-startup',
  'antivirus-blocking': 'install-and-startup',
  'dotnet-missing': 'install-and-startup',
  'admin-rights': 'install-and-startup',
  'remove-old-files': 'install-and-startup',
  'linux-which-format': 'install-and-startup',
  'linux-arm': 'install-and-startup',
  'linux-missing-deps': 'install-and-startup',
  'macos-gatekeeper': 'install-and-startup',
  'macos-intel': 'install-and-startup',
  'wont-start': 'install-and-startup',
  'tray-no-window': 'install-and-startup',
  'window-offscreen': 'install-and-startup',
  'crash-on-start': 'install-and-startup',
  'linux-nvidia-wayland': 'install-and-startup',
  'linux-visual-quirks': 'install-and-startup',
  'update-check-nothing': 'install-and-startup',
  'update-failed': 'install-and-startup',
  'update-stuck': 'install-and-startup',

  // Sign-in
  'agent-signin-stuck': 'sign-in',
  'no-accounts': 'sign-in',
  'local-account-switch-fails': 'sign-in',
  'steam-closed-warning': 'sign-in',
  'empty-games-list': 'sign-in',
  'linux-keyring-secret-service': 'sign-in',
  'macos-keychain-prompt': 'sign-in',

  // Idling
  'idle-wont-start': 'idling',
  'idle-not-reflected': 'idling',
  'idle-stops': 'idling',
  'steam-signed-out-while-idling': 'idling',
  'leftover-processes': 'idling',
  'max-playtime-cap-reached': 'idling',

  // Free games
  'free-games-scrape-fails': 'free-games',
  'free-games-store-signin-fails': 'free-games',
  'free-games-claim-fails': 'free-games',

  // Card farming & inventory
  'card-farming-not-logged-in': 'card-farming-and-inventory',
  'family-view-restricted': 'card-farming-and-inventory',
  'card-farming-no-drops': 'card-farming-and-inventory',
  'market-listing-fails': 'card-farming-and-inventory',
  'inventory-lookup-fails': 'card-farming-and-inventory',

  // Achievements
  'achievements-empty': 'achievements',
  'achievement-toggle-fails': 'achievements',
  'achievement-game-coordinator-unsupported': 'achievements',
  'achievement-unlocker-stuck': 'achievements',
  'import-timings-fails': 'achievements',

  // Settings & data
  'settings-reset': 'settings-and-data',
  'api-key-errors': 'settings-and-data',
  'background-image-invalid': 'settings-and-data',
  'license-key-activation-fails': 'settings-and-data',
  'full-reset': 'settings-and-data',
  // The two per-OS entries became one entry with OS tabs
  'linux-data-location': 'settings-and-data#data-location',
  'macos-data-location': 'settings-and-data#data-location',

  // Performance
  'high-cpu-memory': 'performance',
  'sgi-slow': 'performance',
  'linux-appimage-lag': 'performance',
}

export default function TroubleshootingAnchorRedirect() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    const target = MOVED_ANCHORS[id]
    if (!target) return
    // A target without its own `#` keeps the original id, which still exists on the new page.
    const [page, hash = id] = target.split('#')
    window.location.replace(`/docs/troubleshooting/${page}#${hash}`)
  }, [])

  return null
}
