> The source data is not public. The widget above runs on a **synthetic** section that reproduces the same effects.

## Question

Mass spectrometry imaging (MALDI-MSI) records a full mass spectrum in every pixel of a tissue section. From thousands of spectra I want images of single compounds, e.g. neurotransmitters tagged with the FMP-10 reagent. Before comparing anything, though, I need to know **which processing steps help and which ones quietly break the result**.

## Data

- coronal rat-brain section, MALDI-TOF, continuous mode,
- over ten thousand pixels, each with a ~36k-point spectrum,
- 300–1500 Da range.

## What is already visible

- **The detector offset** is not zero. It is most of the raw TIC, so TIC normalisation before baseline removal stamps scan artefacts onto the image.
- **Noise depends on m/z** and is correlated between neighbouring points, so the SNR threshold has to be local.
- **Peaks widen with m/z**, and a typical 0.3 Da bin squeezes a whole peak into one point. Close ions from different regions can then merge.

## Method

Semi-synthetic tests (peaks injected into real background), peak detection methods compared at a fixed false-alarm rate, then validation on real data.

## Next

- choosing region markers (striatum, cortex, white matter),
- comparing normalisations after baseline correction,
- spatial segmentation and comparison with an atlas.
