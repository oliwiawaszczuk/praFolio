## Where I am
 
- ✔ **Where the data comes from.** A brain section (cut on a cryostat, mounted on an ITO slide) is sprayed with FMP-10. It attaches a permanent positive charge to neurotransmitters before the laser ever fires. The laser shoots spot by spot and releases molecules from the tissue. An electric field accelerates the ions, TOF measures their flight time, and m/z follows from it (m/z = k·t²). Every pixel is its own spectrum.
- ✔ **The imzML format.** The `.imzML` file (XML) holds metadata and pixel coordinates, the `.ibd` file holds binary m/z and intensity arrays. Continuous mode: one shared m/z axis for all pixels. Processed mode: each pixel has its own m/z list.
- ✔ **Ion images.** I pick an m/z (e.g. derivatised DA ≈ 674.28) with a tolerance window, sum the intensity in each pixel and get a map.
- ✔ **Normalisation (TIC, RMS).** Evens out pixel-to-pixel differences that come from the technique (matrix thickness, laser power), not from biology.
- ✔ PCA, clustering and segmentation,
- ◌ registration with histology and an atlas (Paxinos–Watson) to name regions,
- ◌ comparing the control with three treatment groups,
- ◌ isotopes and reading peak families.
## The key lesson
 
Every processing step changes the data, so I need to know what it does. Example: TIC normalisation divides each pixel by the sum of all its ions. If one strong ion (e.g. a matrix peak or a lipid) is unusually high in some region, every other ion there looks lower after normalisation, even though nothing changed in the tissue. That pattern comes from the maths, not from the brain.
 
That is why I test each method on synthetic data where I know the truth before using it on real data. Try it in the [MSI explorer](/en/p/praszczur-msi).
 