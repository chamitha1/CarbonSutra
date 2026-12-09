# Research: emission factors for Scope 1 (diesel, petrol, LPG) and Scope 2 (Sri Lanka grid)

Researched 2026-12-10. Every value below was read from the primary document it's attributed to, except where the text says a source **could not be fetched**. A human must still check each seeded factor against the PDF/XLSX before committing it (ticket B1).

---

## 1. Sri Lanka grid emission factor (Scope 2)

### Source

Sri Lanka Sustainable Energy Authority (SLSEA), *Sri Lanka Energy Balance 2023*. This is the latest edition available:
- PDF: https://energy.gov.lk/images/energy-balance/energy-balance-2023.pdf (137 pages, fetched 2026-12-10)
- The same URL pattern for 2024 and 2025 (`.../energy-balance-2024.pdf`, `...-2025.pdf`) returns SLSEA's "page not found" HTML. A web search found no 2024 edition. **2023 is the latest year available.**

### Average Emission Factor (AEF): use this for corporate Scope 2

**2023 AEF = 0.4242 kg CO2/kWh = 0.4242 tCO2/MWh.** Confirmed from the primary source:

| Where in the 2023 PDF | What it says |
|---|---|
| Chapter 9, **Table 9.1 "Average Emission Factor"**, printed page **97** (PDF page **116**) | Emission Factor (kg CO2/kWh): 2010 0.3158; 2015 0.4753; 2020 0.5309; 2021 0.4357; **2022 0.4173; 2023 0.4242** |
| "Key Energy Statistics" table, printed page **VII** (PDF page **8**) | Average Emission Factor (kg-CO2/kWh): 2022 0.4173, **2023 0.4242** |
| Executive summary text, printed page **V** (PDF page **6**) | "The Average Emission Factor for **2022** was estimated to be 0.4242 kg-CO2/kWh." |

**Discrepancy to note:** the executive summary labels 0.4242 as the 2022 figure, but Table 9.1 and the Key Energy Statistics table both put 0.4242 under 2023 and 0.4173 under 2022. Two tables agree against one sentence, so the summary sentence looks like a typo. The secondary source's claim ("0.4242 tCO2/MWh for 2023") is **confirmed**. Cite Table 9.1, page 97, not the summary.

Definition (same page, section 9.1): "The 'Average Emission Factor (AEF)' is used mainly for reporting carbon footprint of electricity users. This emission factor is calculated by dividing the total emissions from the power sector from the total units of electricity used in the country in a given year. If the emission reductions due to any sustainable energy intervention are to be calculated, the appropriate emission factor would be the Grid Emission Factor (GEF)."

Notes for the factor record:
- Gas basis: the table is labelled **kg CO2/kWh** (CO2 only, not CO2e), so record `basis: CO2` and GWP set `n/a`.
- Grid losses: the definition divides by "total units of electricity used", which suggests a consumption basis. That's an interpretation; the PDF doesn't say explicitly whether T&D losses are included.
- Revisions between editions: the **2022 edition** (https://energy.gov.lk/images/energy-balance/energy-balance-2022.pdf) is inconsistent with itself. Its Table 9.1 (PDF page 118) gives 2022 = 0.4173, but its Key Energy Statistics table (PDF page 8) gives 2021 = 0.4278 and 2022 = 0.4062. Always cite the latest edition and its Table 9.1.

### Combined Margin (CDM grid emission factor): do NOT use for Scope 2

Same 2023 PDF, section 9.1.1–9.1.3, printed pages 97–98 (PDF pages 116–117). Calculated with CDM "Methodological Tool 07 'Tool to calculate the emission factor for an electricity system' (Version 07.0)":

| 2023 value (kg-CO2/kWh) | Source |
|---|---|
| Simple Operating Margin **0.7049** | Table 9.3 |
| Build Margin **0.6182** | Table 9.4 |
| Combined Margin, solar/wind projects **0.6832** | Table 9.5 |
| Combined Margin, all other projects, 1st crediting period **0.6616** | Table 9.5. This is the "Combined Margin as 0.6616" quoted in the executive summary (page V) |
| Combined Margin, all other projects, 2nd–3rd crediting period **0.6399** | Table 9.5 |

(The text extraction misaligns Table 9.5's row labels. I matched rows to labels by checking that each value equals the OM/BM weighted mean: 0.75/0.25 → 0.6832, 0.5/0.5 → 0.6616, 0.25/0.75 → 0.6399. The PDF says only that the CM "is a weighted average of OM and BM". The weights are my arithmetic check, not quoted.)

The PDF says: "The OM, BM and CM are required for the assessment of CO2 emission reductions for projects claiming carbon credits under UNFCC guidelines." These are marginal factors for avoided-emission projects. Corporate Scope 2 location-based reporting should use the AEF, as the brief already decided.

Worked check for the engine tests: 1,000 kWh × 0.4242 tCO2/MWh = 1 MWh × 0.4242 = **0.4242 tCO2**.

---

## 2. IPCC 2006 Guidelines, Volume 2 (Energy): COULD NOT BE FETCHED

All IPCC TFI hosts returned **HTTP 403 (Cloudflare "Just a moment..." JavaScript challenge)** to both curl and the fetch tool on 2026-12-10:
- https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/2_Volume2/V2_1_Ch1_Introduction.pdf
- https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/2_Volume2/V2_2_Ch2_Stationary_Combustion.pdf
- https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/2_Volume2/V2_3_Ch3_Mobile_Combustion.pdf
- the same paths on `efdb.ipcc-nggip.iges.or.jp`, plus the Volume 2 index and the EFDB (https://www.ipcc-nggip.iges.or.jp/EFDB/main.php)

The GHG Protocol cross-sector emission-factor tool page (https://ghgprotocol.org/calculation-tools-and-guidance) also returned 403. I didn't try any third-party copy, because it wouldn't be a primary source.

**So this file gives no IPCC numbers.** A human with a browser must open the PDFs above and fill in this table. The table locations are as requested in the brief and as named by search-result snippets (e.g. "Table 2.2 for energy industries and Table 2.3 for manufacturing industries and construction"). Treat them as unverified until the PDF is open:

| Quantity | Expected location (verify) | Gas/diesel oil | Motor gasoline | LPG |
|---|---|---|---|---|
| NCV (TJ/Gg) | Vol. 2 Ch. 1, Table 1.2 | _fill_ | _fill_ | _fill_ |
| Stationary CO2 / CH4 / N2O (kg/TJ) | Vol. 2 Ch. 2, Table 2.2 (energy industries). For generators at company sites, **Table 2.4 (commercial/institutional) is the closer category**; confirm the table number in the PDF | _fill_ | _fill_ | _fill_ |
| Road CO2 (kg/TJ) | Vol. 2 Ch. 3, Table 3.2.1 | _fill_ | _fill_ | _fill_ |
| Road CH4 / N2O (kg/TJ) | Vol. 2 Ch. 3, Table 3.2.2 (rows depend on vehicle/control technology) | _fill_ | _fill_ | _fill_ |

Which Chapter 2 table to cite: the brief named "Table 2.2 (stationary, commercial/institutional or energy industries)". Table 2.2 is the energy-industries table (search-result snippet above). A Sri Lankan company's diesel generator or LPG kitchen is closer to commercial/institutional. Pick deliberately and record the choice in the factor record.

---

## 3. Fuel densities (kg/L): citable primary source

**UK DESNZ, *Greenhouse gas reporting: conversion factors 2026*, full set, sheet "Fuel properties"**
- Page: https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2026 (published 2026-06-11, updated 2026-07-31)
- XLSX: https://assets.publishing.service.gov.uk/media/6a29392bade52dc0882218a8/ghg-conversion-factors-2026-full-set.xlsx
- The sheet says: "The fuel properties can be used to determine the typical calorific values/densities of most common fuels." Year column = 2026.

| Fuel (row label) | Net CV (GJ/t) | Density (kg/m³) | Density (L/t) | Net CV (kWh/L) | Row |
|---|---|---|---|---|---|
| Diesel (100% mineral diesel) | 43.031 | 830.565 (= **0.8306 kg/L**) | 1204 | 9.928 | 24 |
| Diesel (average biofuel blend) | 42.869 | 832.107 | 1201.768 | 9.909 | 25 |
| Petrol (100% mineral petrol) | 44.593 | 746.269 (= **0.7463 kg/L**) | 1340 | 9.244 | 35 |
| Petrol (average biofuel blend) | 42.976 | 750.368 | 1332.679 | 8.958 | 36 |
| LPG | 45.944 | 529.749 (= **0.5297 kg/L**) | 1887.685 | 6.761 | 29 |

Caveat: these are **UK fuel properties** (methodology report §13: "from UK GHGI data"). No Sri Lankan (CPC/LIOC) fuel density specification was found in this session. SLSEA publishes Sri Lankan calorific values but not densities:

**SLSEA Energy Balance 2023, Annex II "Conversion Factors and Calorific Values"**, printed page **115** (PDF page **134**), https://energy.gov.lk/images/energy-balance/energy-balance-2023.pdf. The annex doesn't say whether these are net or gross values:

| Product | toe/t | kJ/t | = TJ/Gg |
|---|---|---|---|
| Gas Oil / Diesel Oil | 1.05 | 43,961,400 | 43.96 |
| Motor Gasoline (Petrol) | 1.09 | 45,636,120 | 45.64 |
| LPG | 1.06 | 44,380,080 | 44.38 |

(1 toe = 41,868,000 kJ per the same annex. kJ/t → TJ/Gg: ×10⁻⁶.)

---

## 4. Per-litre factors published directly: UK DESNZ 2026 (recommended for today)

Same XLSX, **sheet "Fuels"** (Scope 1, Version 1, Year 2026, next publication June 2027). Units: kg CO2e per unit.

| Fuel | Unit | kg CO2e (total) | kg CO2e of CO2 | of CH4 | of N2O | Row |
|---|---|---|---|---|---|---|
| Diesel (100% mineral diesel) | litres | **2.66155** | 2.62818 | 0.00029 | 0.03308 | 76 |
| Diesel (100% mineral diesel) | tonnes | 3203.91143 | 3164.33 | 0.3472 | 39.23423 | 75 |
| Diesel (average biofuel blend) | litres | 2.58354 | 2.55035 | 0.00029 | 0.0329 | 72 |
| Petrol (100% mineral petrol) | litres | **2.35372** | 2.33955 | 0.0082 | 0.00597 | 100 |
| Petrol (average biofuel blend) | litres | 2.07500 | 2.06107 | 0.00806 | 0.00587 | 96 |
| LPG | litres | **1.55713** | 1.55491 | 0.00136 | 0.00086 | 36 |
| LPG | tonnes | **2939.36095** (= 2.93936 kg/kg) | 2935.18 | 2.5536 | 1.62735 | 35 |

GWP set: **IPCC AR5, 100-year**. Sources:
- "Introduction" sheet, row 35: "The GWPs used in the calculation of CO2e are based on the Intergovernmental Panel on Climate Change (IPCC) Fifth Assessment Report (AR5) over a 100-year period".
- Methodology report §1.9 (PDF page 14): "GWP for CH4 = 28, GWP for N2O = 265", https://assets.publishing.service.gov.uk/media/6a2940543b15d05a7ce3202e/2026-GHG-conversion-factors-methodology-report.pdf.

Which row to use: the "average biofuel blend" rows contain UK forecourt biofuel. The Fuels sheet note explains that biofuel content must be reported "outside of scopes". For Sri Lankan auto diesel and petrol, the **100% mineral** rows are the defensible choice *unless* local fuel contains bio-blend. I haven't verified whether it does.

Basis: the DESNZ fuel CO2 factors "are based on the same factors used in the UK GHGI" (methodology §2.6, PDF page 19), **not** the IPCC 2006 defaults. Record the source as DESNZ 2026, not IPCC.

---

## 5. Worked derivation: kg CO2e per litre of diesel

General formula (IPCC route):

```
kgCO2e/L = (EF_CO2 + GWP_CH4 × EF_CH4 + GWP_N2O × EF_N2O) [kg/TJ]
           × NCV [TJ/Gg] × 10^-6 [Gg/kg]
           × density [kg/L]
with AR5 GWPs: GWP_CH4 = 28, GWP_N2O = 265 (DESNZ methodology §1.9)
```

**IPCC column: cannot be completed.** The IPCC EF and NCV values couldn't be fetched (section 2). Once a human reads Table 1.2 (NCV) and the chosen Table 2.x / 3.2.x row, plug them into the formula with DESNZ density 0.830565 kg/L (or a Sri Lankan density if one is found).

What can be checked now, using only fetched primary data:

| Check | Calculation | Result |
|---|---|---|
| DESNZ published per-litre factor | Fuels row 76 | **2.66155 kg CO2e/L** |
| DESNZ per-tonne ÷ DESNZ litres per tonne | 3203.91143 / 1204 | 2.66106 kg CO2e/L (−0.02%; rounding in the published L/t) |
| DESNZ per kWh (net) × DESNZ kWh/L (net) | 0.26806 × 9.928 | 2.66130 kg CO2e/L |
| Implied DESNZ energy-basis factor | 0.26806 kg/kWh ÷ 3.6×10⁻⁶ TJ/kWh | ≈ 74,461 kg CO2e/TJ (CO2 only: 0.26473 → ≈ 73,536 kg CO2/TJ) |
| Sensitivity: swap in the SLSEA calorific value | 74,461 kg/TJ × 43.9614 TJ/Gg × 10⁻⁶ × 0.830565 kg/L | 2.7188 kg CO2e/L (+2.2% vs DESNZ) |

What the discrepancy shows: the energy-basis EF (~74.5 t CO2e/TJ) and the calorific value move the per-litre result by a few percent. SLSEA's 43.96 TJ/Gg is higher than DESNZ's net 43.031 GJ/t, possibly because SLSEA's annex is gross or rounded (unstated; its toe/t is given to 2 decimals). Don't mix an NCV from one source with an EF defined per TJ on a different calorific basis. Today, either:
1. **Use DESNZ 2026 per-litre factors as published** (one source, AR5, no derivation; fastest and fully cited), or
2. use IPCC 2006 EF × IPCC Table 1.2 NCV × a cited density. That's consistent with the brief's "IPCC 2006 defaults" wording but needs a human to read the IPCC PDFs first.

Suggested factor records (option 1):

| factorId | value | unit | basis | year | GWP | source |
|---|---|---|---|---|---|---|
| grid-lk-aef | 0.4242 | tCO2/MWh | CO2, average (AEF) | 2023 | n/a (CO2 only) | SLSEA Energy Balance 2023, Table 9.1, p. 97 (PDF p. 116) |
| diesel-mineral | 2.66155 | kgCO2e/L | CO2+CH4+N2O | 2026 | AR5 | DESNZ 2026 full set, sheet "Fuels", row 76 |
| petrol-mineral | 2.35372 | kgCO2e/L | CO2+CH4+N2O | 2026 | AR5 | DESNZ 2026 full set, sheet "Fuels", row 100 |
| lpg-litre | 1.55713 | kgCO2e/L | CO2+CH4+N2O | 2026 | AR5 | DESNZ 2026 full set, sheet "Fuels", row 36 |
| lpg-kg | 2.93936 | kgCO2e/kg | CO2+CH4+N2O | 2026 | AR5 | DESNZ 2026 full set, sheet "Fuels", row 35 (2939.36095 per tonne) |

(LPG invoices in Sri Lanka are usually in kg cylinders, e.g. 12.5 kg. That's general knowledge, not checked against a source, so the per-kg row is probably the one you'll use.)
