## Where I am

- ✔ how an image is made: a laser rasters matrix-coated tissue and stores a spectrum at every spot,
- ✔ the imzML format (continuous and processed),
- ✔ binning, ion images, TIC and RMS,
- ◌ registration with histology and an atlas,
- ◌ statistics: PCA, clustering, segmentation.

## The key lesson

Every processing step changes something. Order matters: normalising before baseline correction can produce a pattern the tissue does not have. That is why I test each method on synthetic data where I know the truth. Try it in the [MSI explorer](/en/p/praszczur-msi).
