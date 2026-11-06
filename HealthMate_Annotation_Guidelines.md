# HealthMate AI Dataset Annotation Guidelines
**Version:** 1.0.0 (Production Standard)  
**Target Domain:** Indian Institutional Dining & Compartment Mess Trays (IIM Sambalpur)  
**Primary Models:** YOLOv11-FoodNet (Object Detection & Instance Segmentation), Monocular Depth Calibrator (DepthAnything-V2)  
**Author:** Lead Full-Stack Architect & Principal AI Architect  

---

## 1. Executive Summary & Objective

HealthMate is an AI-powered nutrition intelligence platform designed for institutional dining halls, specifically calibrated for the standard 5-compartment stainless steel dining tray used at IIM Sambalpur. 

Unlike Western single-plate datasets (e.g., Food-101, Nutrition5k) where foods are placed openly on flat ceramic plates, Indian mess dining presents unique challenges:
1. **Metallic Reflectivity & Specular Glare:** Stainless steel trays generate strong reflections from mess dining hall tube-lights and LEDs.
2. **Compound / Mixed Dishes:** Solid food items (Paneer cubes, Chicken chunks, Kofta balls, Pakoras) are submerged inside viscous liquid gravies.
3. **Stacked / Count-Based Foods:** Breads (Roti, Paratha, Kulcha) are frequently stacked in piles of 2 to 5 pieces, preventing flat 2D area volume derivation.
4. **Compartment Boundary Proximity:** Food frequently touches or overflows compartment dividing ridges.

These guidelines define the **immutable annotation protocols** for human annotators and automated pseudo-labeling pipelines to ensure consistent, production-grade training data.

---

## 2. Standard Tray Geometry Reference

Annotations must be spatially anchored to the **IIM Sambalpur Standard 5-Compartment Stainless Steel Dining Tray**:

| Compartment | Physical Dimensions (L × W × D) | Typical Contents | Volume Derivation Mode |
|---|---|---|---|
| **Slot 1 (Large Bottom Left)** | 18.0 cm × 12.0 cm × 2.8 cm | Steamed Rice / Jeera Rice / Pulao / Biryani | Bulk Volumetric Integration (Density: 0.85 g/cm³) |
| **Slot 2 (Bottom Right)** | 14.0 cm × 12.0 cm × 2.2 cm | Tawa Roti / Paratha / Poori / Toast | Count-Based (Ask-Once Dialog: 35g/roti) |
| **Slot 3 (Top Left Bowl)** | 10.0 cm × 9.0 cm × 3.2 cm | Arhar Dal / Moong Dal / Sambar / Kadhi | Liquid Meniscus Volume (Density: 1.02 g/cm³) |
| **Slot 4 (Top Center Bowl)** | 10.0 cm × 9.0 cm × 3.2 cm | Paneer Gravy / Chicken Curry / Kofta Curry / Mix Veg | Dual-Entity: Solids Count + Gravy Volume |
| **Slot 5 (Top Right Bowl)** | 9.0 cm × 8.0 cm × 2.8 cm | Fresh Curd / Jeera Chaach / Gulab Jamun / Salad | Discrete Volume / Unit Piece Count |

---

## 3. Core Annotation Rules: Solid Pieces vs. Gravy Separation

### 3.1. General Dual-Entity Rule
Whenever a dish contains solid discrete food pieces submerged in or coated by a sauce/gravy, annotators **MUST NOT** annotate the entire compartment as a single homogenous blob. Instead, a strict **Dual-Entity Hierarchy** applies:

```
[Compartment Polygon / Bounding Box]
   ├── [Discrete Solid Instances] -> Class: <DISH_NAME>_PIECE (Countable)
   └── [Surrounding Liquid Base]  -> Class: <DISH_NAME>_GRAVY (Volumetric)
```

### 3.2. Paneer in Gravy (Paneer Butter Masala, Paneer Lababdar, Shahi Paneer, Kadai Paneer)
* **Rule:** Every visible paneer cube or chunk must be annotated with an individual polygon mask labelled `paneer_cube`.
* **Gravy Boundary:** The remaining sauce area inside the compartment must be annotated as `paneer_gravy`.
* **Partially Submerged Solids:** If a paneer cube is submerged with at least 20% of its upper face visible, annotate the visible portion as `paneer_cube` and flag attribute `partially_occluded=true`.
* **Nutrition Resolution:**
  - Standard solid paneer piece default: **25.0 grams** per cube (70 kcal, 4.5g protein, 5.2g fat).
  - Residual sauce volume calculated at gravy density **0.95 g/cm³**.

### 3.3. Chicken in Gravy (Chicken Curry, Butter Chicken, Kadai Chicken)
* **Rule:** Each visible chicken piece (bone-in or boneless) must be annotated as `chicken_piece`.
* **Gravy Boundary:** The surrounding curry sauce is annotated as `chicken_gravy`.
* **Piece Granularity:** Shredded chicken or chicken mince (Keema) is annotated as `chicken_curry_keema` (homogenous bulk). Distinct curry pieces are annotated individually.
* **Nutrition Resolution:**
  - Standard chicken curry piece default: **45.0 grams** per piece (95 kcal, 12.5g protein, 4.8g fat).
  - Residual sauce calculated at curry density **0.95 g/cm³**.

### 3.4. Kofta in Gravy (Malai Kofta, Lauki Kofta)
* **Rule:** Each round or cylindrical kofta ball is annotated as `kofta_piece`.
* **Gravy Boundary:** The cashew/tomato cream gravy is annotated as `kofta_gravy`.
* **Piece Granularity:** Broken or mashed kofta is annotated as `kofta_broken` with percentage coverage.
* **Nutrition Resolution:**
  - Standard kofta piece default: **45.0 grams** per ball (110 kcal, 2.8g protein, 8.2g fat).
  - Residual gravy density: **0.98 g/cm³**.

### 3.5. Pakora in Kadhi (Punjabi Kadhi Pakora)
* **Rule:** Gram-flour (besan) pakora fritters submerged in yogurt kadhi are annotated as `pakora_piece`.
* **Gravy Boundary:** The yellow turmeric yogurt base is annotated as `kadhi_liquid`.
* **Nutrition Resolution:**
  - Standard pakora piece default: **30.0 grams** per piece (75 kcal, 2.2g protein, 4.5g fat).
  - Residual kadhi liquid density: **1.01 g/cm³**.

### 3.6. Boiled Eggs (Egg Curry)
* **Rule:** Whole or halved boiled eggs in curry are annotated as `boiled_egg_whole` or `boiled_egg_half`.
* **Gravy Boundary:** Surrounding egg gravy is annotated as `egg_curry_gravy`.
* **Nutrition Resolution:**
  - Standard whole boiled egg: **50.0 grams** (74 kcal, 6.3g protein, 5.0g fat).

---

## 4. Bread & Count-Based Foods Annotation Protocol

### 4.1. The "Ask Once" Principle for Stacked Breads (Roti / Paratha / Kulcha / Poori)
* **Challenge:** In mess trays, students receive 2, 3, or 4 rotis stacked vertically on top of each other in Slot 2. A top-down 2D image cannot reliably infer the exact stack height due to occluded layers.
* **Annotation Rule:**
  - Annotate the entire visible stack outline as `roti_stack` or `paratha_stack`.
  - Add tag `stack_estimated_count=X` where X is the count visible from diagonal rim layers.
* **Production Pipeline Enforcement:**
  - Whenever `roti_stack` is detected, the frontend review interface triggers the **Mandatory Roti Ask Once dialog**:
    `"We detected Roti. How many rotis are present?" [1, 2, 3, 4, 5+]`
  - The user selection overrides any neural depth heuristic. Each tawa roti is standardized at **35 grams** (105 kcal, 3.2g protein, 22.0g carbs).

---

## 5. Bulk Grains & Homogenous Liquids (Volume Estimation Rules)

### 5.1. Steamed Rice, Jeera Rice, Pulao, Biryani
* **Rule:** Annotate the entire contiguous rice mound as `rice_bulk`.
* **Void Spaces:** Do not include empty compartment steel areas inside the polygon mask. The polygon must follow the exact grain boundary.
* **Volume Derivation:**
  $$\text{Volume} = \iint_{S} \text{Depth}(x, y) \, dx \, dy$$
  $$\text{Mass (g)} = \text{Volume (cm}^3\text{)} \times 0.85 \, \text{g/cm}^3$$

### 5.2. Arhar Dal, Moong Dal, Sambar
* **Rule:** Annotate the liquid surface boundary as `dal_liquid`.
* **Volume Derivation:**
  $$\text{Mass (g)} = \text{Area (cm}^2\text{)} \times \text{Mean Liquid Depth (cm)} \times 1.02 \, \text{g/cm}^3$$

---

## 6. Mixed Food & Edge Case Handling Rules

| Scenario | Annotation Behavior | Class Label |
|---|---|---|
| **Dal poured over Rice (Dal-Chawal Mix)** | Annotate the mixed zone as a single hybrid mask | `rice_dal_mix` (Macro ratio: 60% rice, 40% dal) |
| **Pickle / Achaar on Tray Rim** | Annotate small rim dollops (< 25g) | `condiment_pickle` |
| **Salted Papad placed over Dal** | Annotate papad boundary; dal beneath is flagged `occluded_by_papad` | `papad_crisp` |
| **Katori (Small Steel Bowl) inside Tray** | Annotate the bowl rim as `katori_container`; annotate contents inside | `container_katori` + interior food class |
| **Partially Eaten Food (Waste Scan)** | Annotate remaining food residues | `waste_<food_class>` |

---

## 7. Quality Assurance Checklist for Datasets

Before exporting any dataset batch to YOLO format (YOLO TXT + GeoJSON polygon masks):
1. [x] **No Multi-Tray Contamination:** Verify that only one individual mess tray is present per training sample.
2. [x] **Zero Overlapping Polygons for Distinct Solids:** Paneer cubes within gravy must not overlap each other; the gravy mask must subtract the paneer polygons.
3. [x] **Aspect Ratio & Resolution:** Minimum image resolution 1080×1080px; normalized coordinates `[0.0, 1.0]` with 6 decimal places.
4. [x] **Tray Calibrator Reference:** Every image must include the stainless steel tray border visible for homography perspective correction.

---
*End of HealthMate AI Dataset Annotation Guidelines.*
