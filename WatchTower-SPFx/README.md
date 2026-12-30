# Watch Tower for SharePoint Online · 1.1.0.0

This folder contains the standalone SharePoint pilot. The original demo runs from the repository root. Use a restricted site and synthetic data for acceptance testing.

1. **SharePoint administrator** — [Install or upgrade the pilot](ADMIN.md). Download [watch-tower.sppkg](release/watch-tower.sppkg) using Download raw file. The site needs four lists before first use.
2. **Pilot coordinator** — [Run the deployment tests](TEST-CASES.md). Record results privately. Tenant testing is pending.
3. **Developer** — Use Node 24 and run the following from this directory in PowerShell. The build embeds the separate ui folder. Run the bundle step again after UI changes.

```powershell
node bundle.cjs
Set-Location watch-tower
npm ci
node preview.cjs
node ../pilot/test.mjs
npm run build
```

The local preview at pilot/bridge.html simulates SharePoint in memory. Serve the parent directory on loopback and open that page. The independent pilot/index.html uses browser storage and demo roles. The production build outputs watch-tower/sharepoint/solution/watch-tower.sppkg. Copy the approved build to release and update the checksum when publishing a new version. Generated HTML, layout source, logs and installed dependencies are excluded from Git.
