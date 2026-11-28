## Why

Off-the-shelf MSI tools are either very expensive or very generic. I wanted something where I can jump between a spectrum, an ion image and a note in seconds, and every experiment is saved together with its settings.

## What it does

- **workspaces** - each with its own imzML file, processed data and UI state,
- **spectrum and ion-image viewer** with bin and normalisation choice,
- **node graphs** - processing pipelines built from blocks, with a preview at every step,
- **a Miro-like board** for hypotheses and snapshots.

## How it is built

Tauri (Rust) as a lightweight shell, the UI in Svelte, and the heavy number crunching in Python (NumPy) in a side process.
