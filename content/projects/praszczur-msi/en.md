> The source data is not public. The widget above runs on a **synthetic** section that reproduces the same effects.
 
## Question
 
Mass spectrometry imaging (MALDI-MSI) gives a full mass spectrum at every pixel of the tissue. From thousands of these spectra I want to extract images of single compounds, e.g. neurotransmitters labelled with the FMP-10 reagent. Before comparing anything, though, I need to know **which processing steps help and which ones quietly break the result**.
 
## Data
 
- coronal section of a rat brain, MALDI-TOF, continuous mode,
- FMP-10 derivatisation, positive ion mode,
- spatial resolution: 150 µm,
- over ten thousand pixels, each with a spectrum of ~36k points,
- m/z range 300–1500.
## What is already visible
 
- **The detector offset** is not zero. It makes up most of the raw TIC, so TIC normalisation before baseline subtraction carries scan artefacts into the image.
- **Noise depends on m/z** and is correlated between neighbouring points, so the SNR threshold has to be local.
- **Peaks get wider with m/z.** With a typical 0.3 bin a whole peak fits into a single bin, so ions less than 0.3 apart land in the same bin and their images from different regions merge.
## Method
 
Semi-synthetic tests (peaks injected into real background), comparison of peak-detection methods at a fixed false-alarm rate, and validation on real data.
 
## Next
 
- choosing region markers (striatum, cortex, white matter),
- comparing normalisations after baseline correction,
- spatial segmentation and comparison with the atlas.
 