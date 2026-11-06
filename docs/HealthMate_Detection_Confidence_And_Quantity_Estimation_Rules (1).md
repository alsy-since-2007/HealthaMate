# HealthMate Detection Confidence and Quantity Estimation Rules

Document ID: HM-SPEC-DCQ
Status: Official specification
Revision: Section 19 (Image Completeness, Tray Coverage, Confidence Validation and Retake Logic) added as a mandatory business rule. Sections 4.8, 4.9, 4.11, 17.5, 18 and Appendix A amended to match. Section 20 (Uncertainty Modeling, Error Propagation and Confidence Framework) added; where it differs from earlier sections it controls (see 20.1).
Applies to: Food detection, menu matching, segmentation, depth estimation, volume estimation, nutrition calculation inputs, image validation, user correction

This document is the official specification for how HealthMate decides what is on a tray, how much of it there is, how sure the system is, and when it must ask the user for help. It does not repeat the Product Requirements Document, Business Rules, Camera and Detection Rules, AI Coach Specification, Planning Engine Specification, Future Menu Intelligence or Edge Cases and Exception Handling documents. Where this document touches those areas it only defines the inputs and outputs that cross the boundary. If this document conflicts with another HealthMate document on confidence, image validation or quantity estimation, this document wins.

All numeric thresholds in this document are initial production defaults. They must be stored as configuration values, not hard coded, and they must be recalibrated using logged user corrections (Section 6). Values that depend on real food data (densities, average piece weights) are placeholders until they are replaced by the values in the HealthMate volume and planning CSV (food_id, density, portion_method and related columns). The CSV is always the source of truth. Defaults given here exist only so engineers have a sane starting point.

---

## Section 1. Purpose

### 1.1 Why quantity estimation matters

Knowing that a tray contains rice, dal and paneer is not enough to say anything useful about nutrition. A student who eats a small spoon of rice and a student who eats three full scoops have eaten the same food but very different amounts of energy, carbohydrate and protein. HealthMate exists to support past analysis, current analysis and future planning of a student's diet. Every one of those depends on how much was eaten, not only what was eaten. Quantity is therefore a first class output of the system, not a side effect of detection.

### 1.2 Why calorie estimation depends on quantity

Calories and every other nutrient are calculated as a per 100 g value multiplied by the estimated weight in grams. An error in weight passes straight through to an error in nutrition, one for one. A 30 percent error in rice weight is a 30 percent error in rice calories. Detecting the wrong food is a categorical error, but detecting the right food with the wrong quantity is a continuous error that is harder to notice and just as damaging to daily totals, health scores, planning decisions and coach advice.

### 1.3 Why confidence matters

Every stage of the pipeline produces a guess, and each guess has a different chance of being right. Confidence is how the system expresses that chance. Without confidence the system has only two choices, trust everything or trust nothing. With confidence it can behave proportionally: proceed silently when it is sure, ask a short question when it is partly sure, and refuse when it is not sure at all. Confidence also lets the coach and planning engine weigh a poorly measured meal less than a well measured one.

### 1.4 Why HealthMate cannot blindly trust AI predictions

Computer vision models are confident in situations where they should not be. A blurred tray, a steel compartment with glare, a dal that looks like a gravy, or a stack of rotis that hides how many there are can all produce a high raw score for a wrong answer. Raw model scores are also not calibrated probabilities. HealthMate therefore never uses a raw model score directly as a decision. It combines model scores with image quality, menu agreement, geometric plausibility and historical correction behaviour, and it always exposes confidence to the user so the user can override the system. A nutrition product that silently invents numbers loses trust, and for a health product, lost trust is lost value.

### 1.5 Design principles

1. Mostly automatic. The user is interrupted only when it is necessary.
2. Honest. The confidence of every quantity is displayed.
3. Overridable. The user may always override a system prediction.
4. Safe by default. When a quantity cannot be estimated reliably, the system asks or rejects rather than guesses.
5. Learning. Every correction is recorded and used to improve the system.
6. Menu aware. The mess menu constrains what is plausible, but it never blocks what is actually on the tray.

---

## Section 2. Food Detection Confidence Framework

HealthMate uses five confidence scores. Each is a number from 0 to 100, produced at a different stage, and each feeds the next.

### 2.1 Detection Confidence (Cd)

Meaning: how sure the system is that a food region exists and belongs to a generic food class. HealthMate's detector identifies generic classes (for example rice, dal, gravy, roti, paneer pieces, chicken pieces, egg), not exact dishes. Exact dish identity comes from menu matching.

Inputs: detector class score for each region, box stability across test time augmentation, agreement between detector box and segmentation mask, and image validation score (Section 4).

Calculation, per detected region:

Cd = 100 x (0.60 x detector_score + 0.20 x mask_box_agreement + 0.10 x augmentation_stability + 0.10 x image_validation_score)

All four inputs are normalized to 0 to 1 before weighting. Weights are configuration values.

### 2.2 Menu Matching Confidence (Cm)

Meaning: how sure the system is that a detected generic region corresponds to a specific item on the mess menu for that meal and day.

Inputs: compatibility between the generic class and the menu item type, colour and texture similarity to reference menu images when available, spatial plausibility (for example the compartment typically used for that item), and uniqueness (one candidate is better than five equally likely candidates).

Cm = 100 x (0.40 x class_compatibility + 0.25 x appearance_similarity + 0.20 x uniqueness + 0.15 x layout_plausibility)

If the menu for the meal is unavailable, Cm is capped at 70 and the item is treated as a generic food until corrected. Menu matching never rejects a region simply because the menu does not contain it. Unmatched regions follow the fallback in Section 16.

### 2.3 Quantity Estimation Confidence (Cq)

Meaning: how sure the system is about the estimated weight or count of a matched food. It is calculated per food item by the method used for that item (Section 14).

### 2.4 Nutrition Confidence (Cn)

Meaning: how sure the system is about the final nutrition numbers for an item, given the quality of the nutrition database entry and the identity of the item.

Cn = 100 x (0.50 x database_entry_quality + 0.30 x identity_certainty + 0.20 x preparation_variability_factor)

database_entry_quality is 1.0 for a verified HealthMate nutrition row, 0.8 for a row derived from a close variant, 0.6 for a category average, and 0.4 for a manual or user supplied estimate. identity_certainty is Cm. preparation_variability_factor reflects how much the same menu name can vary in practice (plain boiled rice is low variability, a mixed vegetable curry is high).

### 2.5 Overall Meal Confidence (Cmeal)

Meaning: a single score for the whole tray, used for the headline decision, coach tone and planning weight.

For each food item i, define its item confidence as the minimum of its stage scores, because the weakest link decides trust:

Ci = min(Cd_i, Cm_i, Cq_i)

Cmeal is a calorie weighted average of item confidences with a penalty for the worst item:

Cmeal = 0.7 x (sum of Ci x estimated_kcal_i / sum of estimated_kcal_i) + 0.3 x min(Ci)

The calorie weighting stops a tiny uncertain garnish from dragging down a meal whose main items are well measured. The minimum term stops a meal being declared confident when its main item is not. Cn is shown alongside Cmeal but is not part of the gating decision, because database quality problems are a data issue and not something the user can fix by retaking a photo.

### 2.6 Scoring ranges

| Band | Range | Meaning |
|---|---|---|
| High | 85 and above | Proceed automatically |
| Medium | 60 to 84 | Show detected result and allow correction |
| Low | Below 60 | Reject the estimation and ask for a better photo |

The boundaries are inclusive on the lower side of each band. A score of exactly 85 is High and a score of exactly 60 is Medium. Scores are rounded to the nearest whole number before banding.

### 2.7 Behaviour by band

High confidence. The system saves the meal, updates daily totals and continues down the pipeline with no user action. The result card shows detected foods, estimated quantities and the confidence for each quantity. The user may still tap any item to edit it, but is never prompted to.

Medium confidence. The system shows what it detected and lets the user correct it before the result is committed to daily totals. The prompt is short, one screen, and preselects the system's answer so confirming costs one tap. If the user does not respond within a configurable period (default 24 hours), the meal is committed with the system's answer and flagged as unconfirmed, with its confidence reduced by a stored penalty so downstream modules weigh it less.

Low confidence. The system rejects the estimation. It does not save any nutrition for the image. It shows an image quality or recognition message with specific tips to retake the photo (Section 3.3). A manual entry path is always offered as an alternative so the student is never stuck.

### 2.8 Banding is applied at two levels

The meal level decision uses Cmeal. The item level decision uses Ci. A meal can be High overall while one minor item is Medium. In that case the system proceeds automatically for the whole meal and shows a small inline edit hint on the uncertain item only. A meal is Low overall if its Cmeal is below 60, or if any item that contributes more than 40 percent of the estimated meal calories has Ci below 60.

---

## Section 3. Detection Confidence Rules

### 3.1 High confidence (85 and above)

Behaviour: fully automatic. No user action is required.

1. The pipeline continues without any prompt.
2. The meal is committed to daily totals immediately.
3. The result screen shows the detected foods, quantities and per item confidence labels.
4. Editing remains available but is never requested.
5. The coach and planning engine receive the meal at full weight.

### 3.2 Medium confidence (60 to 84)

Behaviour: show detected foods and allow correction.

The confirmation screen must follow this pattern, using only the foods that need attention:

We detected:

Rice

Dal

Paneer

Is this correct?

Yes, this is correct
No, let me change it

Rules for the confirmation screen:

1. Show every detected item, but visually mark the items whose own confidence is below 85.
2. Preselect the system answer. One tap on Yes commits the meal.
3. If the user taps No, show an editable list where each item can be changed to a different menu item, removed, or a missing item can be added. Searching the menu must be possible by typing.
4. Do not ask about items whose own confidence is 85 or above. They remain unchanged unless the user opens them.
5. Do not ask for quantity here unless the quantity confidence is also below 85 (Section 5).
6. Never show more than one confirmation screen per meal.

### 3.3 Low confidence (below 60)

Behaviour: reject the estimation.

Display this message:

Image quality insufficient. Please retake the photo.

The message must be followed by specific tips, chosen from the validation result so they match the actual problem rather than a generic list:

1. Hold the phone steady and tap the screen to focus on the tray.
2. Move to a brighter area or avoid strong light behind the tray.
3. Keep the whole tray inside the frame.
4. Shoot from above, as straight down as possible.
5. Make sure only one tray is visible.
6. Remove hands, cutlery or paper that cover the food.
7. Avoid reflections on steel by tilting the phone slightly away from the light.

Further rules:

1. Show at most three tips at a time, the ones most relevant to the failed checks.
2. Open the camera directly with an on screen guide so the retake is fast.
3. Offer manual entry after two consecutive failed attempts for the same meal.
4. Never present a rejected estimate to the user as a result, even partially.
5. A rejection is logged with the reasons so image quality problems can be studied.

---

## Section 4. Image Validation Rules

Image validation runs before any model inference. It is cheap, deterministic and fast, and it exists to avoid spending compute on, or trusting results from, images that cannot give a reliable answer. Each check produces a status of Pass, Warn or Reject, and a score from 0 to 1 that feeds the Detection Confidence formula.

General behaviour:

1. Any single Reject stops analysis and shows the retake message with tips for that check.
2. Warns do not stop analysis but reduce the image validation score and are shown as soft hints.
3. Three or more Warns together are treated as a Reject, because stacked marginal conditions compound in practice.
4. The checks run in the order below so the cheapest checks fail first.

### 4.1 Image resolution

| Condition | Result |
|---|---|
| Shorter side 1080 px or more | Pass |
| Shorter side 720 to 1079 px | Warn |
| Shorter side below 720 px | Reject |

The tray must occupy a sufficient part of the image. If the tray bounding box covers less than 35 percent of the image area, Warn. Below 20 percent, Reject, with the tip to move closer. Images that have been heavily compressed or screenshots of other photos are detected by compression artefact and metadata checks and rejected.

### 4.2 Blur detection

Measure motion and defocus blur using the variance of the Laplacian on the grayscale tray region, normalized to a standard working resolution (long side 1280 px) so the threshold does not depend on the camera.

| Laplacian variance | Result |
|---|---|
| 120 and above | Pass |
| 70 to 119 | Warn |
| Below 70 | Reject |

Blur is measured on the tray region, not on the whole image, so a sharp background cannot hide a blurry tray. Directional blur from hand movement is checked separately using gradient direction energy, and a strong single direction pattern is an immediate Reject with the steady hand tip.

### 4.3 Image sharpness

Sharpness is checked independently of blur because an image can be globally fine but out of focus where the food is. Compute edge strength (Tenengrad or equivalent) in each detected food region and in the compartment borders.

| Condition | Result |
|---|---|
| Median food region sharpness at or above 0.60 of the reference | Pass |
| 0.40 to 0.59 | Warn |
| Below 0.40 | Reject |

Also Reject if more than one third of the food area is below the minimum sharpness, even if the median passes.

### 4.4 Lighting detection

Evaluate the luminance distribution on the tray region.

| Condition | Result |
|---|---|
| Mean luminance 90 to 190 (0 to 255 scale) and less than 5 percent clipped pixels | Pass |
| Mean luminance 60 to 89 or 191 to 220, or 5 to 12 percent clipped pixels | Warn |
| Mean luminance below 60 or above 220, or more than 12 percent clipped pixels | Reject |

Additional checks:

1. Glare. Specular highlights covering more than 8 percent of any single food region are a Warn, and more than 15 percent are a Reject for that region. If the region is a main item, the whole image is rejected.
2. Shadow. A hard shadow covering more than 25 percent of the tray is a Warn. More than 40 percent is a Reject.
3. Colour cast. A strong colour cast from coloured lighting that shifts mean chroma beyond a configured limit is a Warn, because colour is used for menu matching.

### 4.5 Multiple tray detection

Multiple trays are not allowed.

1. Run a tray detector. If exactly one tray is detected, Pass.
2. If two or more trays are detected and each has more than 15 percent overlap with the central frame region, Reject with the message that only one tray may be photographed at a time.
3. If a second tray is detected but is partial, at the edge and covers less than 15 percent of the frame, Warn, ignore it, and analyse only the primary tray (the one nearest the centre and largest).
4. Plates or bowls outside the tray are not a second tray. They are handled as extra items by Section 16 if they appear to hold food and are connected to the same meal.

### 4.6 Food visibility detection

Food must be visible, not covered.

1. Compute the fraction of each compartment or food region that is occluded by hands, cutlery, napkins or reflections.
2. Below 10 percent occlusion on every item, Pass.
3. 10 to 25 percent occlusion on any item, Warn and lower that item's quantity confidence (Section 14).
4. Above 25 percent occlusion on any main item, Reject.
5. If no food regions are detected at all on the tray, Reject with the message that no food was seen. An empty tray is a valid case only if the user has chosen to log an empty tray (finished meal), which is handled by the wastage flow in other documents and is not an image analysis case.

### 4.7 Camera angle validation

Estimate camera tilt from the tray's perspective distortion, for example from the ratio of opposite tray edges and the compartment grid geometry, and from device orientation sensors when available.

| Tilt from straight overhead | Result |
|---|---|
| 0 to 25 degrees | Pass |
| 26 to 40 degrees | Warn |
| Above 40 degrees | Reject |

Rules:

1. Depth and volume estimation depend on a roughly top down view. Above 25 degrees the depth model's accuracy falls, so item level quantity confidence is reduced by 10 points per 5 degrees over 25.
2. A low angle side view that shows food height but hides area is always a Reject, even though it looks informative to a human.
3. When device sensors are available, the camera screen must show a live level guide so users can correct the angle before taking the photo, which is better than rejecting afterwards.

### 4.8 Partial tray detection

The whole tray is preferred, but a slightly cropped or partly visible tray is not automatically rejected. Tray coverage is scored, banded and acted on under Section 19.2 and 19.3. In summary: 90 to 100 percent is automatic, 70 to 89 percent proceeds with a warning, 50 to 69 percent proceeds only after the user chooses to continue, and below 50 percent is rejected. The earlier rule that rejected any tray less than 90 percent inside the frame no longer applies.

### 4.9 Compartment visibility

Mess trays have fixed compartments. HealthMate uses the compartment layout as a geometric prior.

1. Detect the compartment grid. If all compartments are found and at least 90 percent of each is visible, Pass.
2. If one compartment is less than 90 percent visible but food is visible in the other compartments, Warn and flag that compartment's items as reduced confidence.
3. Compartment visibility feeds the tray coverage score (Section 19.2). Whether to continue, ask or reject is decided by the coverage bands in Section 19.3 and not by this check alone.
4. If the compartment grid cannot be found but food regions are clear and well separated, Warn and continue using food region geometry only, with a Cq cap of 70 (no scale reference means lower depth and volume accuracy).
5. A tray type unknown to the system is a Warn and continues with generic scale estimation. Tray type is logged for future tray profile creation.

### 4.10 Image validation score

The validation score for use in Detection Confidence is:

image_validation_score = product of the individual check scores, floored at 0.3, where Pass = 1.0, Warn = 0.85 and Reject = 0.

The product, not the average, is used so that several small problems add up.

### 4.11 Accept and reject summary

| Overall result | Condition | Behaviour |
|---|---|---|
| Accept | All Pass, or at most two Warns | Continue to detection |
| Accept with hint | One or two Warns | Continue, show soft hint after result |
| Reject | Any Reject, or three or more Warns | Stop, show retake message with tips |

Tray coverage outcomes are decided by Section 19.3. Coverage warnings do not count towards the three Warn rule.

---

## Section 5. User Correction Framework

HealthMate must remain mostly automatic. The user is a source of information of last resort, not a participant in every meal.

### 5.1 When user confirmation should be requested

Confirmation means the user is shown the system's answer and asked only to say yes or no.

1. Cmeal is between 60 and 84.
2. An item has Ci between 60 and 84 and contributes more than 15 percent of estimated meal calories.
3. Menu matching returned two or more candidates whose scores differ by less than 10 points for a main item (for example two similar dals on the same menu).
4. Total estimated meal calories differ from the user's recent typical meal for the same menu by more than a configurable amount (default 50 percent), and Cmeal is below 90. This catches large errors that the model itself does not notice.
5. The system detected an item that is not on the menu (Section 16).

### 5.2 When user correction should be requested

Correction means the system cannot offer an answer and needs the user to supply one.

1. The count of roti, phulka, paratha or kulcha items, always, because these are not estimated from the image (Section 13).
2. An item has Ci below 60 but the rest of the meal is good enough to be saved. The system asks the user to name or choose this one item rather than rejecting the whole meal.
3. An unknown food that cannot be matched to the menu or to the generic food library (Section 16).
4. A hidden component that the system believes is likely present but cannot see (for example a gravy that probably contains paneer or chicken) and the menu allows more than one possibility.
5. A requested quantity that is outside plausible limits for the compartment and food type (for example a calculated weight larger than the compartment can physically hold).

### 5.3 When the user should never be interrupted

1. When Cmeal is 85 or above and no mandatory count is pending.
2. For items that contribute less than 5 percent of estimated meal calories and have Ci of at least 60. Small items such as chutney, pickle, salad garnish and sauces use default portions.
3. For differences in a food's quantity of less than 10 percent that the system cannot resolve. The point estimate is used and the quantity confidence is shown.
4. For re-asking something the user already told the system in the same meal or in the same meal slot earlier the same day. The answer is remembered.
5. When the user dismisses a confirmation. Dismissal is respected, the meal is committed as unconfirmed, and the same question is not asked again for the same meal.
6. During any flow where the user is mid action in another part of the app (for example while editing a plan). Confirmation requests are queued and shown when the user next opens the meal.
7. More than once per meal in total. A meal may result in at most one confirmation screen and one roti count question. If both apply, they are combined into a single screen.

### 5.4 Interaction rules

1. Questions are phrased in the user's terms (rice, dal, roti), not in model terms.
2. Every question offers a single tap path (the system answer or a small set of options).
3. Free text is a last resort.
4. The user may override any system prediction at any time, including after the meal is committed. Overrides are recorded as corrections (Section 6).
5. Overrides replace the system value completely, set the item's quantity confidence to 100 for the user supplied part, and mark the source as user entered.

---

## Section 6. Learning from Corrections

Every correction is a labelled training signal. HealthMate records it, evaluates it and uses it carefully.

### 6.1 What is recorded

For each correction event:

| Field | Description |
|---|---|
| correction_id | Unique identifier |
| meal_id and image_id | The meal and the stored image reference |
| user_id | Pseudonymous identifier |
| timestamp | UTC time of correction |
| mess_id, meal_slot and menu_version | Which menu was active |
| item_region_id | Which region on the image |
| detected_food | System's food class and menu item |
| user_correction | The user's food or quantity |
| correction_type | Food identity, missing item, extra item, quantity, count or removal |
| detection_confidence, menu_confidence, quantity_confidence | Scores at time of prediction |
| quantity_before and quantity_after | System and corrected value in grams, ml or count |
| image_validation_result | Pass, Warn details |
| model_versions | Detector, segmenter, depth model, and rules version |
| correction_source | Prompted by confirmation, prompted by count question, or voluntary edit |

### 6.2 Workflow

1. Capture. The correction is written to the corrections store immediately when the user confirms the edit, together with the stored prediction snapshot for that item.
2. Validate. Reject obviously invalid corrections (for example a change that makes the weight zero, a mismatch with a food that is not in the library) and flag suspicious users or sessions whose correction patterns look random.
3. Classify. Label the correction type and the likely cause: wrong class, wrong menu match, bad segmentation, bad depth or scale, bad density, wrong piece count, or bad image.
4. Aggregate. Group by food, mess, tray type, lighting condition and model version.
5. Review. Corrections do not directly change model weights or rules. A scheduled review (default weekly) looks at aggregated error statistics. Any food or condition with a mean absolute error above a configured threshold generates a task for the data team.
6. Apply. Approved changes are applied in the three ways described below.
7. Verify. After a change, error rates for the affected foods are monitored against the previous baseline. A change that makes things worse is rolled back.

### 6.3 Future use

Model improvement.

1. Corrected images become labelled examples for retraining the detector, segmenter and depth scale models, prioritising foods and conditions with the highest correction rates.
2. A correction is used as a training label only if it passes the validity checks, and only when the same food has been corrected the same way by at least a minimum number of distinct users (default 3) or by a trusted reviewer. A single user's correction affects only that user's personalisation.
3. Confidence calibration is refitted using corrections. If the system says 90 percent and is corrected 20 percent of the time, the mapping from raw score to displayed confidence must be recalibrated so that 90 means 90.

Recommendation improvement.

1. Corrections reveal what a student actually eats, which is useful context for recommendations and for the coach.
2. A student who regularly corrects a particular item (for example always adds a second roti or always reports half portion rice) receives a personal quantity prior that adjusts that student's defaults and, when strong enough, reduces how often the system asks.
3. Corrected meals carry a higher weight in planning than uncorrected medium confidence meals.

Menu matching improvement.

1. Repeated corrections from one generic class to a specific menu item inform the appearance model for that menu item at that mess.
2. Menu items frequently confused with each other are flagged so the future menu intelligence module can warn the data team that two items look too similar to separate without help.
3. Consistent corrections to Outside Food or Special Food indicate missing menu entries and are reported to the menu data owner.

### 6.4 Privacy and consent

1. Images and corrections are used for training only under the consent terms presented to the user.
2. Users who decline training use still have their corrections applied to their own personalisation.
3. Training datasets must not contain identifying information, faces or personal items. Images with faces in frame are filtered out or cropped before any training use.

---

## Section 7. Quantity Estimation Overview

HealthMate estimates quantity as a chain. Each stage produces an output and a confidence, and the chain is only as strong as its weakest stage.

### 7.1 Pipeline

Food Detection

↓

Menu Matching

↓

Segmentation (mask per food region)

↓

Area Estimation (pixels converted to real area)

↓

Depth Estimation (height of food above compartment base)

↓

Volume Estimation (area and depth integrated into ml)

↓

Density Mapping (g per ml from the HealthMate density table)

↓

Weight Estimation (grams)

↓

Nutrition Calculation (per 100 g values times weight)

For count based foods the middle of the chain is replaced by counting pieces and multiplying by average piece weight (Section 8).

### 7.2 Area estimation

Purpose: find how much of the tray surface the food covers, in square centimetres.

1. Use the segmentation mask for the food region. Masks must be refined to exclude the compartment edge and any rim.
2. Convert pixels to centimetres using the tray as a scale reference. The tray model gives each compartment's known real dimensions. The scale is computed per compartment, not once per image, to correct for perspective.
3. If the tray type is unknown, use a generic tray profile and cap Cq at 70.
4. Area is clipped to the compartment's known area. An area larger than the compartment is a validation failure and triggers the fallback in Section 17.
5. Area confidence is based on mask quality (edge sharpness, overlap with neighbours, occlusion) and on how well the compartment grid was located.

### 7.3 Depth estimation

Purpose: estimate food height above the compartment floor.

1. A monocular depth model produces a relative depth map for the food region. It is converted to metric depth using the tray's known compartment depth and rim height as references.
2. The compartment floor depth is estimated from visible exposed floor or the rim. If no floor is visible (a full compartment), the known compartment depth is used and the food top is estimated against the rim.
3. Mean food height is the average over the mask after discarding the highest and lowest 5 percent of depth values to remove noise.
4. Height is clipped to the physical compartment depth. A value above the compartment depth is reduced to the compartment depth, and Cq is reduced by 15 points because heaped food can really exceed the rim and clipping hides that.
5. Depth confidence depends on depth map smoothness inside the food, visibility of reference points, camera angle (Section 4.7), and lighting.

### 7.4 Volume estimation

Volume is estimated by integrating height over area.

1. For flat or level foods (dal, gravy), volume = area x mean height.
2. For heaped foods (rice), use a shape correction factor because a mound is not a cylinder. Volume = area x mean height x shape factor, where the shape factor defaults to 0.75 for a rounded mound and 1.0 for a level fill. A pixel wise integration of the depth map is preferred where depth quality allows it, and the shape factor is only used when the depth map is smooth enough to trust only the peak.
3. The compartment shape is used to bound the calculation. Compartments are not rectangular prisms, so a compartment specific geometry function (floor shape, wall slope) is used rather than a simple box.
4. Volume is reported in millilitres (1 ml equals 1 cubic centimetre).
5. Volume is bounded between zero and the compartment capacity times a configured overfill limit (default 1.15).

### 7.5 Density mapping

Purpose: convert volume to weight.

1. Each food has a density value in grams per millilitre in the volume and planning CSV, keyed by food_id.
2. The density is for the food as served (cooked, with its normal water content), not raw.
3. Density is matched on menu item, and if the menu item has no density, on generic class, with Cq reduced by 10 points.
4. Where a food has a significant range (for example rice that is fluffy versus sticky), the density table stores a default and a range. The default is used, and the range widens the reported weight interval.
5. Mixed dishes (Section 16.1) use a blended density.

### 7.6 Weight estimation

Weight (g) = Volume (ml) x Density (g per ml)

1. A weight interval is calculated alongside the point estimate by combining the uncertainty in area, depth and density. The point estimate is used for nutrition and the interval is used for confidence scoring and display.
2. Weights are rounded to the nearest 5 g for foods under 200 g and to the nearest 10 g for larger quantities before display, to avoid the false precision of showing 147 g.
3. Weights are compared with sanity limits per food and compartment (minimum and maximum plausible serving). Out of range weights are clamped and Cq is reduced.

### 7.7 Nutrition calculation

Nutrition = Weight (g) divided by 100, multiplied by nutrition per 100 g, for every nutrient field.

Full details are in Section 15.

### 7.8 Output of the quantity stage

For each food item the quantity stage must output:

| Field | Description |
|---|---|
| food_id | Matched menu or generic food |
| method | Area depth volume, count and volume, count, or user count |
| quantity_value and unit | grams for solids, ml and grams for liquids, count for countable items |
| weight_g | Final weight used for nutrition |
| interval_low_g and interval_high_g | Weight uncertainty interval |
| Cq | Quantity estimation confidence, 0 to 100 |
| source | system, system confirmed, user entered or default portion |
| flags | Any special case or fallback flags |

---

## Section 8. Food Type Estimation Matrix

This matrix defines the method for each food type. The method column is mandatory. An engineer may not substitute a different method for a listed food without a change to this document.

| Food type | Quantity method | Reason | Examples |
|---|---|---|---|
| Rice | Area + Depth + Volume | Rice is a mass of grains with no countable pieces. Its quantity is its volume, which is visible from above as a mound with measurable footprint and height. | Plain rice, jeera rice, steamed rice, pulao, biryani rice |
| Dal | Area + Depth + Volume | Dal is a liquid or semi liquid that takes the shape of its compartment. Quantity is volume of liquid, converted to weight with a density close to water. | Toor dal, moong dal, dal tadka, sambar, rasam |
| Gravy | Area + Depth + Volume | Gravy is a semi liquid medium. Even when solids sit in it, the liquid part is measured as a volume. | Curry base, kadhi, tomato gravy, shahi gravy |
| Paneer | Count Cubes + Volume | Paneer is in discrete pieces whose size is fairly regular, so counting pieces is more accurate than inferring weight from a mixed region. The gravy is measured separately by volume. | Paneer butter masala, matar paneer, kadai paneer, paneer bhurji (handled as a loose mass, see 11.7) |
| Chicken | Count Pieces + Volume | Chicken is in discrete pieces of varying size, often with bone. Count and size class give weight, and the gravy is measured by volume. | Chicken curry, butter chicken, chicken masala |
| Kofta | Count Pieces + Volume | Koftas are round, near uniform pieces. Count times average weight is reliable. The gravy is measured by volume. | Malai kofta, lauki kofta, veg kofta curry |
| Pakora | Count Pieces + Volume | Pakoras are fried pieces that overlap and vary in size. Count with size classes plus a volume check handles the variation. | Onion pakora, paneer pakora, mixed pakora, bhajia |
| Egg | Count | An egg is a single unit with near fixed weight. Counting is exact when visible. | Boiled egg, fried egg, omelette (counted as pieces), egg curry eggs |
| Roti | User Count Confirmation | Rotis are thin and stacked or overlapping, so the count cannot be read from above. Confirming once removes the largest error cheaply. | Roti, chapati, phulka, tandoori roti |
| Paratha | User Count Confirmation | Parathas are thick, stacked and folded, and their size varies widely, so the count cannot be inferred reliably. | Plain paratha, aloo paratha, laccha paratha |
| Kulcha | User Count Confirmation | Kulchas are stacked and their weight varies by type, so the count must come from the user. | Plain kulcha, amritsari kulcha, stuffed kulcha |

### 8.1 Why user count confirmation for roti, paratha and kulcha

1. These foods are flat and stack. From a top down photo, only the top item is fully visible. A stack of one and a stack of four can look nearly identical.
2. Depth estimation cannot reliably measure the height of a thin stack in millimetres, and a one millimetre error is a large relative error.
3. Counting is trivial for the user and takes one tap, while an error in count changes calories by a multiple, not by a percentage.
4. Because the count is the dominant source of error, asking once is the single most valuable question the system can ask. The rest of the quantity is a fixed per item weight, so a correct count gives a precise result.

### 8.2 Items not in the matrix

Items not in the matrix use the generic method of the closest class (a continuous mass uses Area + Depth + Volume, a collection of pieces uses Count Pieces + Volume, a single unit uses Count). The item is flagged as a generic method and Cq is capped at 75 until it is added to the matrix.

### 8.3 Combined dishes

A dish with solids in gravy (paneer in gravy, chicken in curry, kofta in gravy) is split into two items: the solids (counted) and the gravy (volume). The gravy volume excludes the volume taken up by the solids, which is estimated from piece count times piece volume.

---

## Section 9. Rice Estimation Formula

### 9.1 Conceptual formula

Rice Area (cm squared)

x

Rice Depth (cm)

=

Rice Volume (ml)

Rice Volume (ml)

x

Density (g per ml)

=

Weight (g)

Weight (g)

→

Nutrition Engine

### 9.2 Step by step

1. Segmentation produces a mask for the rice region. The mask must exclude any other food that sits on or next to the rice. If another food overlaps rice, the mask is split, and the covered part is estimated using Section 16.4.
2. Area. The mask pixel count is converted to cm squared using the compartment scale (Section 7.2).
3. Depth. The mean rice height is obtained from the depth model, converted to centimetres using the compartment reference (Section 7.3).
4. Volume. Volume = Area x Depth x shape factor. Rice is usually a mound. The shape factor is 0.75 by default, and it is replaced by integration of the depth map when the depth map quality is high.
5. Density. The cooked rice density is taken from the density table by menu item. A starting default for plain cooked rice is 0.80 g per ml, with a range of 0.70 to 0.90. Dishes such as pulao and biryani are separate rows because oil and vegetables change density. These numbers are placeholders until replaced by the CSV.
6. Weight. Weight = Volume x Density. The interval is computed from the range.
7. Nutrition. Weight is passed to the Nutrition Engine with the food_id.

### 9.3 Worked reasoning (illustrative, not a calculation rule)

If the rice region covers a compartment area equivalent to 60 cm squared and the mean height is 2.5 cm with a mound factor of 0.75, the volume is 112.5 ml. At a density of 0.80 g per ml this gives 90 g of cooked rice. The nutrition engine then multiplies 0.9 by the per 100 g values. The numbers are illustrative only.

### 9.4 Rice specific rules

1. Heaped versus flat rice. If the mound exceeds the rim, the depth is reported as capped, Cq is reduced by 15 points and the result is flagged as a minimum estimate.
2. Rice mixed with dal or gravy. Follow Section 16.1.
3. Rice that is partly hidden under a roti or another item. Follow Section 16.4.
4. Fried rice, biryani and pulao. They are detected as the rice class and matched to the specific menu item, which changes the density and nutrition row but not the method.
5. A very small amount of rice (below the minimum portion, default 30 g) is reported as a small portion without increasing precision.
6. Rice typical serving weights are stored in the planning CSV and used only as a plausibility check, never as the estimate.

### 9.5 Rice quantity confidence

Cq for rice is based on mask quality, depth quality, visibility of the compartment floor or rim reference, camera angle, and shape regularity. Section 14 defines the formula. Rice is the highest calorie item on many mess trays, so a Cq below 70 for rice always triggers a confirmation, regardless of Cmeal.

---

## Section 10. Dal and Gravy Estimation

### 10.1 Pipeline

Area

↓

Depth

↓

Volume (ml)

↓

Density

↓

Weight (g) and ml

↓

Nutrition lookup

### 10.2 Steps

1. Area. Segment the dal or gravy surface. Liquids fill their compartment so the surface usually reaches the compartment walls. The area is the liquid surface area at the visible level and is checked against the compartment area at that level.
2. Depth. The liquid level is estimated against the rim and known compartment depth. The depth of the liquid is more reliable when the compartment wall is visible above the liquid, which gives a direct measure of the empty height.
3. Volume. Volume is calculated from the compartment's geometry function evaluated at the estimated liquid level. This is more accurate than area times depth because compartment walls slope. The result is in ml.
4. Density. Dal and thin gravies are near the density of water. A starting default is 1.03 g per ml for dal and 1.00 to 1.05 g per ml for gravy. Thick gravies and dals (for example dal makhani, shahi gravy) use higher values from the density table. These are placeholders until replaced by the CSV.
5. ml estimation. Liquids are reported in ml for display and in grams for nutrition. Nutrition rows for liquids are stored per 100 g, so the system converts ml to grams using density before applying nutrition values.
6. Nutrition lookup. The matched menu item's row is used. If only the generic class is known (dal or gravy), the category average row is used and Cn is reduced.

### 10.3 Solids inside gravy

1. Gravy volume excludes the volume of visible solids. Subtract piece count x average piece volume (Sections 11 and 12) from the total liquid volume in that compartment.
2. If pieces are partly submerged, the submerged part is estimated as 50 percent of the piece volume unless a depth cue says otherwise.
3. The result is the gravy volume, which is measured separately from the solid items. Each is then multiplied by its own nutrition row.

### 10.4 Dal versus gravy

Dal and gravy are both liquids but have different nutrition. Menu matching decides which is which. If an item is a liquid and the menu has both a dal and a gravy dish, the compartment position and colour break the tie. If still unresolved, the item is sent to confirmation (Section 5.1).

### 10.5 Fat layer and tadka

Surface oil and tadka do not change the volume noticeably but change the nutrition. The system does not estimate surface oil from the image. Oil is handled through the nutrition row for the menu item, which represents the typical preparation. Large visible oil separation on gravies is a flag, and it raises the fat estimate by a configured percentage for that item with Cn reduced.

### 10.6 Dal and gravy quantity confidence

Cq depends on visibility of the compartment wall, liquid level reliability, glare (which breaks depth estimation on liquids), and presence of solids. Glare on liquid surfaces is the most common cause of poor liquid depth, so strong glare caps Cq at 70 for the item.

---

## Section 11. Paneer Estimation

### 11.1 Pipeline

Visible Cubes

↓

Piece Count

↓

Average Piece Weight

↓

Gravy Volume

↓

Total Nutrition

### 11.2 Visible cubes

1. The detector finds paneer pieces as individual objects within the paneer dish region.
2. Pieces are separated using instance segmentation. Touching pieces are separated using shape and edge cues.
3. Pieces that are only partially visible are counted as a fraction based on the visible fraction (for example half visible counts as 0.5 if the rest is clearly hidden by gravy or another piece, and counts as 1 if the whole outline is inferred).

### 11.3 Piece count

1. The count is the sum of whole pieces and fractional pieces, rounded to the nearest whole number for display and kept as a decimal for calculation.
2. If the paneer pieces overlap heavily, a count based on area (visible paneer area divided by typical piece area) is calculated as a cross check. If the two counts differ by more than 30 percent, Cq is reduced.
3. Hidden pieces under the gravy surface are handled in Section 16.3.

### 11.4 Average piece weight

1. Each mess may cut paneer differently. The piece weight is stored per menu item and per mess in the planning CSV. A starting default for a typical cube is 10 to 15 g. This is a placeholder.
2. Piece size is classed as small, medium or large by comparing the piece's footprint with the compartment scale. The weight is the class average, not a fixed single number.
3. Weight of the solids = count x average piece weight for the class.

### 11.5 Gravy volume

Gravy volume is estimated as in Section 10, with the volume of the visible paneer pieces subtracted. The gravy is a separate item with its own nutrition row.

### 11.6 Total nutrition

Total paneer dish nutrition = nutrition of paneer solids (count x piece weight, per 100 g row for paneer) + nutrition of the gravy (weight of gravy, per 100 g row for the gravy). The paneer dish row from the menu may combine them. If the nutrition row is for the whole dish per 100 g, the whole dish weight (solids plus gravy) is used with that row, and the split is only used when separate rows exist. Never apply both.

### 11.7 Paneer bhurji and crumbled paneer

Crumbled paneer has no countable pieces. It is treated as a mound, and the method falls back to Area + Depth + Volume with the density from the bhurji row. Cq is capped at 80 for this case.

### 11.8 Paneer quantity confidence

Cq depends on how many pieces are fully visible, the agreement between count and area cross check, and gravy opacity. A dish with many pieces hidden under thick gravy has lower Cq.

---

## Section 12. Chicken Estimation

### 12.1 Pipeline

Piece Count

↓

Average Piece Weight

↓

Gravy Volume

↓

Total Nutrition

### 12.2 Piece count

1. Detect and count visible chicken pieces within the curry region.
2. Overlapping pieces are separated with instance segmentation. A piece that is more than 50 percent hidden is counted as 0.5 unless a hidden piece is inferred, in which case Section 16.2 applies.
3. Bone in versus boneless is a menu level attribute, not something estimated from the image. If the menu does not say, assume bone in for curry and boneless for dishes like tikka or butter chicken, and log this assumption.

### 12.3 Average piece weight

1. Piece weight varies by cut (leg, thigh, breast, wing) and by whether the piece has bone. The planning CSV stores the average cooked piece weight per menu item and per mess. A starting default is 35 to 60 g for a typical cooked curry piece. This is a placeholder.
2. Piece size classes (small, medium, large) are determined from the piece footprint and are used to select within the range.
3. Edible weight matters for nutrition. For bone in pieces, the CSV must store both total weight and the edible fraction, and nutrition uses the edible weight unless the nutrition row is defined on bone in weight. The row definition decides which one applies. Mixing the two is a specification violation.

### 12.4 Gravy volume

Estimated as in Section 10, subtracting the volume of the chicken pieces (count x piece volume, where piece volume is piece weight divided by chicken density, about 1.05 g per ml as a placeholder).

### 12.5 Total nutrition

Total = nutrition of chicken (edible weight, per 100 g row) + nutrition of gravy (weight of gravy, per 100 g row), or the whole dish row when the dish is defined as one row, using the same rule as Section 11.6.

### 12.6 Chicken quantity confidence

Cq depends on count certainty, bone in uncertainty, gravy opacity and overlap. Because piece weight has the widest natural range of any counted food, the Cq for chicken is capped at 85 when pieces are bone in. This keeps the system from silently proceeding on a quantity that is intrinsically approximate, unless the user has previously confirmed the same dish.

---

## Section 13. Roti Logic

This is the most important section of this document.

### 13.1 Rule

Ask once only.

When one or more roti type items are detected, the system asks the user once for the count. It never asks per roti, and never asks more than once per meal.

### 13.2 Applies to

1. Roti
2. Phulka
3. Paratha
4. Kulcha

Other flat breads on the menu (for example naan, puri and thepla) are also covered by this rule by default. The list of covered items is a configuration table.

### 13.3 Prompt

Detected Roti.

How many rotis are present?

1

2

3

4

5+

1. The label is the detected item name (Roti, Phulka, Paratha or Kulcha).
2. Options are one tap buttons. The option 5+ opens a small number entry so that the exact number can be given.
3. The prompt is shown on the result screen after the main analysis, not as a blocking step at the start, so that the other foods are visible while the user answers.
4. If more than one flatbread type is detected on the tray (for example roti and paratha), one screen asks for each type, with all types on the same screen. This still counts as a single question.

### 13.4 Never ask per roti

The system must never ask "is this roti one" for each piece, never loop over items, and never show a separate question for each piece in a stack.

### 13.5 When the prompt is skipped

1. The user previously chose a default count for this meal slot in settings (for example always 2 rotis for lunch) and has enabled automatic use of it. The default is applied and shown with the edit hint.
2. The same flatbread type was already counted for the same meal in this session.
3. The tray has exactly one clearly visible and isolated flatbread with no overlap and Cd at least 90. The system may count one without asking. This must be shown clearly and be editable. If any overlap or stack is present, the prompt is shown.
4. The photo is rejected, in which case no prompt is shown until the retake succeeds.

### 13.6 Count handling

1. The count entered by the user is used as is. It is not checked or corrected against the image.
2. If the system sees obviously more flatbreads than the user entered (for example the user chose 1 but the image clearly shows 3 separate rotis side by side), it shows one gentle reminder with the visible count as a suggestion. This reminder may be shown at most once per meal and is not shown for stacked items.
3. If the user selects 5+, the system asks for the exact number once and records it.

### 13.7 Weight per item

1. Each flatbread type has an average weight per item from the planning CSV. A starting guide for a standard mess item is roti or chapati 30 to 40 g, phulka 25 to 30 g, plain paratha 60 to 80 g, kulcha 70 to 90 g. These are placeholders for the CSV.
2. Total weight = count x average weight for the matched type. Size class (small, medium, large) is used only if the mess data defines it. The system does not attempt to measure the thickness of a stack.
3. Nutrition = total weight divided by 100, multiplied by the per 100 g row, or count times the per item row if that is how the CSV defines it. Use one and not both.

### 13.8 Confidence

1. Cq for a user supplied count is 100 for the count and is limited by the average weight uncertainty (roughly 90). The item is shown as User confirmed.
2. If the user has not answered after the pending period, the meal is committed using the most likely count (the user's historical mode for this meal slot, or 2 if no history exists), flagged as unconfirmed, and Cq is set to 55, which places the item in the Low band and reduces its weight downstream.

### 13.9 Learning

The count the user gives is recorded. Over time, the count the user most often selects for each meal slot becomes the preselected option. This does not skip the prompt unless the user has enabled the automatic default.

---

## Section 14. Quantity Confidence Scoring

### 14.1 Bands

| Band | Cq range | Meaning |
|---|---|---|
| High Confidence Quantity | 85 to 100 | The weight is likely within about 15 percent of the real weight |
| Medium Confidence Quantity | 60 to 84 | The weight is likely within about 30 percent |
| Low Confidence Quantity | Below 60 | The weight cannot be relied on |

### 14.2 How to calculate

#### Area, depth, volume items (rice, dal, gravy)

Cq = 100 x (0.25 x mask_quality + 0.25 x depth_quality + 0.15 x reference_visibility + 0.15 x angle_quality + 0.10 x density_certainty + 0.10 x plausibility)

All inputs are from 0 to 1.

mask_quality: edge sharpness, absence of overlap with other foods, and agreement between segmentation models.

depth_quality: smoothness and consistency of the depth map in the food region, agreement between relative depth and the compartment geometry, and absence of glare.

reference_visibility: how much of the compartment floor, rim or grid is visible for scale.

angle_quality: 1.0 for 0 to 25 degrees, reduced linearly beyond.

density_certainty: 1.0 for a CSV row for the exact menu item, 0.8 for a close variant, 0.6 for category default.

plausibility: 1.0 if the weight lies within the normal serving range for the food, falling to 0.3 if it is outside the physical maximum for the compartment.

#### Count based items (paneer, chicken, kofta, pakora, egg)

Cq = 100 x (0.35 x count_certainty + 0.20 x piece_size_certainty + 0.15 x weight_table_quality + 0.15 x volume_cross_check + 0.15 x plausibility)

count_certainty: fraction of pieces that are fully visible, reduced by overlap and gravy opacity.

piece_size_certainty: the spread of piece sizes and how confidently each piece is assigned a class.

weight_table_quality: 1.0 for mess specific average weights, 0.8 for a general average, 0.6 for a category default.

volume_cross_check: agreement between count based weight and area or volume based weight. A disagreement above 30 percent scores 0.3.

Egg count is exact when fully visible, and Cq for a fully visible egg is 95.

#### User supplied (roti, paratha, kulcha)

Cq = 90 if the count is user confirmed. If the count is a default or prediction, see Section 13.8.

### 14.3 Reductions applied after the formula

1. Occlusion warning from image validation: minus 10 for each item concerned.
2. Camera angle above 25 degrees: as in Section 4.7.
3. Unknown tray type: cap 70.
4. Heaped beyond the rim: minus 15.
5. Fallback method in use: cap as in Section 17.
6. Generic density: minus 10.

The result is clamped to 0 to 100.

### 14.4 When to trust

Cq at 85 or above. The system uses the quantity without asking. The quantity is displayed with its confidence label, and the user can edit it.

### 14.5 When to ask

Cq between 60 and 84. The quantity is shown on the confirmation screen with the system value preselected and a quick way to adjust it (for rice and dal, quick portion options such as small, medium and large, which map to calibrated weights, or a slider). For count items the user adjusts the count.

Additionally, ask even when Cq is 85 or above if:

1. The item is above 40 percent of meal calories and the user's recent correction rate for that item is high.
2. The weight differs from the user's usual by a large factor (Section 5.1).

### 14.6 When to reject

Cq below 60 for an item that contributes more than 40 percent of meal calories, or Cq below 60 for items that together make more than 50 percent of the meal calories, rejects the estimation and asks for a retake (Section 2.8). If the image is good but the quantity method fails, the system offers the manual quantity path (quick portions) rather than only a retake. Cq below 60 for small items uses the default portion (Section 5.3) and does not reject the meal.

### 14.7 Display

The confidence of every quantity estimate is always displayed. Display uses plain labels and not raw numbers by default.

| Band | Label |
|---|---|
| High | Accurate estimate |
| Medium | Approximate, tap to adjust |
| Low | Rough estimate, please check |

The numeric score is available on tap for transparency. A user entered or user confirmed value displays as You entered this.

---

## Section 15. Nutrition Calculation Inputs

This section defines the data that crosses from the quantity stage into the Nutrition Engine and how final nutrition is calculated.

### 15.1 Inputs

| Input | Description | Source |
|---|---|---|
| Food Item | food_id of the matched menu item or generic food | Menu matching, or user |
| Quantity | Weight in grams or count, with unit and method | Quantity stage |
| Density | Grams per ml for the food as served | Volume and planning CSV |
| Volume | Estimated volume in ml, for volume based foods | Volume estimation |
| Serving Size | The reference serving defined for the food (for example one roti, one cup of rice) used for display and plausibility | Planning CSV |
| Nutrition Database | Per 100 g values for each nutrient, one row per food_id | HealthMate nutrition CSV |
| Confidence values | Cq and Cn, and the source tag | Quantity and nutrition stages |

### 15.2 Calculation

For each food item i and each nutrient n:

Nutrient amount (n, i) = Weight_g(i) / 100 x Nutrition_per_100g(n, i)

For count based foods where the database holds values per item:

Nutrient amount (n, i) = Count(i) x Nutrition_per_item(n, i)

Only one of the two forms is used for a given food_id, defined by a field in the CSV. The system must never apply both.

Meal totals are the sum of all item amounts for each nutrient. Daily totals are the sum of meal totals.

### 15.3 Weight source by method

| Method | How weight_g is obtained |
|---|---|
| Area + Depth + Volume | Volume x Density |
| Count Pieces + Volume | Count x Average piece weight for solids, plus Volume x Density for gravy |
| Count | Count x unit weight |
| User Count Confirmation | User count x average item weight |
| Manual entry | User entered weight or portion converted to weight |
| Default portion | Standard serving weight from the CSV |

### 15.4 Serving size use

1. Serving size is used for display (for example, about 1.5 servings), for plausibility checks, and for converting quick portion options (small, medium, large) to weight.
2. Serving size never replaces an estimated weight when the estimate has Cq of at least 60.
3. Serving size is used as the weight only for default portions (Section 5.3) and manual quick portions.

### 15.5 Uncertainty carried forward

1. Nutrition is calculated at the weight point estimate, and also at the interval low and high values to produce a nutrition range for each item.
2. Meal level ranges are computed assuming independent errors for different items (combined in quadrature), which gives a narrower and more realistic meal range than adding all errors.
3. Downstream modules (health analysis, planning, coach) receive both the point estimate and the range, along with Cmeal. They must not present false precision. A meal with a wide range must not trigger strong coach warnings based on a small difference from a target.

### 15.6 Validation of final nutrition

Before saving, the system checks:

1. Total meal calories are within a plausible range (default 150 to 2500 kcal for a mess meal). Outside this range triggers a confirmation.
2. Macronutrient calories (4 x protein, 4 x carbohydrate, 9 x fat) agree with the item calories within a configured tolerance, which catches database errors.
3. No nutrient is negative or missing for matched items. A missing nutrient is stored as unknown and not as zero.
4. Items with source Default portion or Manual are tagged so that reports can distinguish measured from assumed data.

### 15.7 Stored record

Each saved item stores food_id, method, weight_g, interval, Cq, Cn, source, nutrient values, and the model and rules versions, so that any number can be traced back to how it was produced.

---

## Section 16. Special Cases

### 16.1 Rice mixed with dal

1. If dal is poured over rice, the region is a mixture. The mask for the mixed region is treated as a combined item with a blended density.
2. The system estimates the total volume of the mixed region by Area + Depth + Volume, then splits it into rice and dal using the dal coverage fraction (visible liquid fraction of the surface). The default split uses a configured rice to dal ratio per dish if coverage cannot be estimated.
3. Cq for each part is capped at 75, and for the pair, 70 if the boundary is blurred.
4. If rice and dal have separate compartments but have spread into each other at the border, the border area is assigned to the nearest compartment by centre line and flagged.
5. A confirmation is requested if the mixed item contributes more than 40 percent of meal calories.

### 16.2 Chicken hidden in gravy

1. Pieces that are not visible cannot be counted. The system estimates hidden pieces from the dish type and the gravy level. A gravy region that is deeper than a sauce only dish would be at that mess suggests more pieces.
2. The estimate uses the typical count per serving from the CSV, reduced when many pieces are clearly visible and the rest of the gravy is clear.
3. Cq is capped at 70 for the chicken item.
4. A confirmation is requested showing the estimated count and an adjust option (fewer, as shown, more).

### 16.3 Paneer hidden in curry

Same rules as 16.2, with the typical paneer piece count per serving. Because paneer pieces are lighter and softer than chicken, they can be partly crushed in thick gravy. If the gravy is thick and no whole piece is visible, the dish is treated as a single item using the dish level row, with an area and depth estimate for the whole dish and Cq capped at 65.

### 16.4 Multiple food overlaps

1. Overlap between food regions (for example roti on top of rice, pakora on top of gravy, one curry spilling into another compartment) is resolved by segmentation using layering. The top item is assigned its visible area, and the hidden part of the item beneath is estimated from compartment geometry and its visible fraction.
2. The estimate for the item beneath cannot exceed what fits in the remaining compartment space.
3. Cq for the hidden item is reduced in proportion to the hidden fraction: minus 20 points for up to 25 percent hidden, minus 35 for 25 to 50 percent, and rejection of the item (ask the user) above 50 percent.
4. Items that overlap each other are never double counted. A pixel belongs to exactly one item.

### 16.5 Partially visible foods

1. A food that is partially outside the tray, cut off by the frame, or covered by an object follows the visibility rules in Section 4.6 and 4.8.
2. Where the visible portion is enough to define the compartment (for example a rice compartment half covered by a hand), the rest is estimated by assuming the same height and cover pattern, with Cq reduced as in Section 16.4.
3. If the visible part is less than 50 percent of a main item, ask for a retake or manual quantity.

### 16.6 Unknown foods

1. If a food region is detected (Cd of at least 60) but does not match any menu or library item (Cm below 40), it is an unknown food.
2. The system estimates its weight using the generic method for its shape (a mass, pieces, or a unit), and sets Cq to a maximum of 60.
3. The system shows the item to the user as Unknown food, asks the user to name it from a searchable list of the food library or by typing, and offers Manual Entry. This is one of the few cases where a correction is requested (Section 5.2).
4. If the user does not respond, the item is saved with a category average nutrition row (based on the nearest generic class), tagged unconfirmed, and with Cn at 40.
5. Unknown foods are logged for menu and library improvement.

### 16.7 Festival foods

1. Festival and special foods are expected to be missing from the standard menu. The system consults the Special Food list and the calendar if available (festival days in the mess calendar) and loosens the menu prior, so items on the list are matched with higher weight and no unknown food prompt is shown if they match.
2. Festival foods often come in unusual shapes and sweets, so density and piece weight tables must include them. If a food has no density, the generic class values apply with Cq capped at 70.
3. Items from the festival list are shown as Special Food in the result.
4. High calorie festival foods (sweets, fried items) are not allowed to be silently estimated at Cq below 70. They are confirmed.

### 16.8 Outside foods

1. Foods that clearly do not come from the mess (a different container, packaged food, takeaway packaging, a non mess tray) are classified as Outside Food.
2. HealthMate does not require the mess menu for this case. The user is asked once to name the item or select from the food library, and a quick portion size is asked if the volume method cannot be applied (for example food in a closed container).
3. Cq is capped at 60 unless the user supplies the portion.
4. Outside Food is stored with its source label so that it is not treated as part of the mess menu analysis, and so that it can be counted in the daily total.
5. Packaged foods with a visible label may be matched by the packaged food library, if one is configured. This is out of scope here and is handled by the Edge Cases document.

---

## Section 17. System Fallbacks

Each fallback defines the trigger, the response and the effect on confidence. The system must never crash, never show a raw error to the user, and never save a nutrition value without a method and confidence.

### 17.1 Detection fails

Trigger: no food regions are detected, or the detector returns an error or a timeout.

1. Retry once with test time augmentation or a different resolution.
2. If still failing, treat as Low confidence (Section 3.3), show the retake message and offer manual entry.
3. If detection fails on only some regions, continue with the regions found, mark the meal as incomplete, and ask the user whether anything is missing (a confirmation case).
4. Log the image and reason for review.

### 17.2 Segmentation fails

Trigger: masks are empty, inconsistent with detection boxes, or outside the tray.

1. Retry using the detection box as a prompt to a secondary segmentation method.
2. If the secondary mask is acceptable, continue with Cq capped at 75.
3. If it fails, use compartment geometry. The compartment region from the tray grid is used as a proxy mask for foods that occupy a compartment alone (rice, dal and gravy), with Cq capped at 65.
4. For count based items without segmentation, use the detection boxes only, with Cq capped at 65.
5. If no fallback works, ask the user for the quick portion for the affected items.

### 17.3 Depth estimation fails

Trigger: the depth model errors out, produces a flat or noisy map, or results are outside physical limits.

1. Retry with another crop or scale.
2. If it still fails, estimate depth from area and fill level cues. A compartment mostly covered with food is assumed to be at the typical serving height for that food from the CSV, and a compartment with a visible floor is assumed to be at a lower fraction of capacity in proportion to the covered area.
3. This is a default depth method and not a measurement. The result is flagged as default depth, Cq is capped at 65, and the quantity is displayed as an approximate value.
4. Offer the quick portion selector on the confirmation screen.

### 17.4 Menu matching fails

Trigger: the menu is unavailable, the menu is not yet uploaded, or no match is found with sufficient confidence.

1. If the menu is unavailable, use the generic class and the last known menu for the mess, with Cm capped at 70.
2. If the menu exists but no item matches with Cm of at least 40, treat the item as an unknown food (Section 16.6).
3. If several items tie, ask the user to pick (Section 5.1).
4. A failed match never blocks the pipeline. The nutrition for the generic class is used until the user corrects it.

### 17.5 Image quality fails

Trigger: any Reject from Section 4.

1. Stop the analysis and show the retake message with tips matched to the failure.
2. Keep the camera one tap away.
3. After two failures for the same meal, offer manual entry.
4. After three failures, stop prompting retakes for that meal and save a Manual or Skipped meal state, so the student is not stuck in a loop.
5. If the image quality only slightly misses a threshold, the user can choose to proceed anyway, except when tray coverage is below 50 percent, where this option is never available. The system then applies the Low band rules to quantity confidence, caps Cq at 60 and requires confirmation for each main item. The pass through is recorded.

### 17.6 Multiple failures

If two or more stages fail for the same meal, the system does not stack fallbacks. It goes directly to the manual entry path with quick portions, with any partial results prefilled for the user to confirm.

### 17.7 Service and connectivity failures

1. If the model service cannot be reached, save the image locally, show that the analysis will be done when the connection is restored, and run it on reconnect.
2. If the nutrition database cannot be reached, store the quantity result and calculate nutrition when it is available. Never show nutrition values calculated from stale or partial tables.
3. All fallback outcomes are logged with the stage, cause, and outcome.

---

## Section 18. Non-Negotiable Rules

These rules cannot be overridden by configuration, feature flags or experiments without a documented change to this specification.

✅ Confidence of 85 and above = Fully Automatic

✅ Confidence from 60 to 84 = Confirmation

✅ Confidence below 60 = Retake Photo

✅ User asked only when necessary

✅ Roti, phulka, paratha and kulcha count asked only once, and never per item

✅ Multiple trays not allowed

✅ Quantity estimation confidence always displayed

✅ User may override any system prediction

✅ Every image is validated before analysis

✅ A raw model score is never used directly as a decision

✅ Rice, dal and gravy use Area + Depth + Volume

✅ Paneer, chicken, kofta and pakora use Count + Volume, with gravy measured separately

✅ Eggs are counted

✅ Roti, paratha and kulcha counts come from the user

✅ Volume is converted to weight with the density from the HealthMate CSV, never with an unlisted value, except for documented placeholders

✅ Nutrition is always weight divided by 100 times the per 100 g value, or count times the per item value, and never both

✅ A food missing from the menu never causes a failure, and falls back to Unknown, Special, Festival, Outside or Manual Entry

✅ Every correction is recorded with timestamp, confidence and the original prediction

✅ Corrections change the models and rules only through review, never automatically

✅ Weight is never displayed with false precision

✅ Meals are never saved with nutrition values that have no method and no confidence

✅ The system never crashes or shows a raw error, and every failure has a fallback

✅ A user is never asked the same question twice for the same meal

✅ A dismissed question is never repeated for the same meal

✅ Tray coverage rules in Section 19 are mandatory, and a coverage below 50 percent is always rejected

✅ Coverage from 50 to 69 percent is never fully automatic

✅ Half tray images are excluded from detection training

---

## Section 19. Image Completeness, Tray Coverage, Confidence Validation and Retake Logic

Status: Mandatory HealthMate business rule.

### 19.1 Purpose and precedence

Students will not always take perfect photos. Trays will be slightly cropped, held at an angle, or only partly in frame. HealthMate must be realistic about this. It must not demand a perfect photo every time, and it must not quietly analyse a photo that cannot give a trustworthy answer. This section defines how the system decides between four outcomes for every image:

1. Continue the analysis silently.
2. Continue and warn the user.
3. Continue but ask the user whether to continue or retake.
4. Reject the image and require a retake.

Rules of precedence:

1. This section is the single source of truth for tray coverage, completeness and retake decisions. Where it conflicts with Section 4.8 (partial tray), Section 4.9 item 3 (compartment visibility reject) or Section 17.5 (proceed anyway), this section wins, and those sections have been amended to point here.
2. Every other image validation check in Section 4 (blur, lighting, multiple trays, food visibility, camera angle, resolution) keeps its own thresholds. Coverage is an additional check and does not replace them.
3. Retake is a cost to the student. The system forces a retake only when analysis would be unreliable. A merely imperfect photo is analysed, with the imperfection reflected honestly in the confidence shown.

### 19.2 Tray coverage scoring

Tray Coverage % is the share of the tray that is visible and usable in the image, weighted by how likely each part of the tray is to hold food. A cropped empty margin costs little. A cropped dal compartment costs a lot.

#### Definition

Tray Coverage % = 100 x sum over compartments k of (w_k x v_k) divided by the sum of w_k

where:

v_k is the visible fraction of compartment k, from 0 to 1. It is the part of the compartment that is inside the frame and not hidden by hands, cutlery, napkins or glare, measured on the tray after it has been rectified to a top down view.

w_k is the importance weight of compartment k. By default it is the compartment's expected calorie share for the meal slot on that mess menu (from the menu and the planning CSV). If no menu is available, w_k is the compartment area share. The tray margin and rim carry a small fixed weight (default 5 percent of the total) so that a photo of food with no tray edges is not scored as complete.

#### How HealthMate calculates it

1. Find the tray with the tray detector and fit the full tray outline, including any part that is outside the frame. The outline is extrapolated from visible edges, corners and the compartment grid, using the known tray profile for that mess.
2. Rectify the visible region to a top down view using the fitted outline.
3. For each compartment, compute v_k as the visible fraction described above.
4. Compute the weighted sum.
5. If the fitted outline has low fit confidence (for example only one tray edge is visible), take the lower bound of the plausible coverage, not the midpoint. The system never gives itself the benefit of the doubt on completeness.
6. If the tray profile is unknown and no compartment grid is found, use the fraction of the fitted outline inside the frame, and cap coverage at 89 so that the image can never be treated as complete without a grid.
7. Round to the nearest whole percent before banding.

Camera tilt is not counted as lost coverage. Tilt is handled by Section 4.7 and reduces quantity confidence. However, if tilt hides part of a compartment behind a rim or another item, the hidden part counts as not visible.

#### Examples

| Coverage | Typical photo | What is missing |
|---|---|---|
| 100% | Whole tray, all compartments and edges in frame, nothing covering the food | Nothing |
| 95% | Whole tray with one corner slightly clipped or a thumb at the edge of the frame | A strip of rim or an empty margin |
| 80% | One edge of the tray cropped so that a side compartment is about 40 percent cut off | Part of one compartment |
| 60% | A whole compartment missing, or two compartments each about half cut off | One or two compartments, so some food is probably outside the photo |
| 40% | Roughly half the tray in frame | About half the tray, so main items are likely missing |

### 19.3 Coverage thresholds

Bands are inclusive at the lower bound. Coverage of exactly 90 is in the top band, exactly 70 is in the second band, and exactly 50 is in the third band.

| Coverage | Behaviour | User sees | Confidence effect |
|---|---|---|---|
| 90 to 100 | Automatic analysis. No confirmation needed. No coverage warning. | Normal result | Coverage factor 1.00 |
| 70 to 89 | Proceed with analysis. Display a non blocking warning. Show reduced confidence. | Result with a warning banner and a link to add any food that was outside the photo | Coverage factor 0.85 to 0.99 |
| 50 to 69 | Proceed, but ask the user whether to continue. Allow retake. | A single prompt with Retake photo and Continue with this photo | Coverage factor 0.70 to 0.84. Meal can never be High |
| Below 50 | Reject the image. Force a retake. Explain why. | Retake message with the reason. No continue option | Not analysed |

#### Coverage factor

Fc = 1.00 when coverage is 90 or more.
Fc = 0.70 + 0.30 x (coverage minus 50) divided by 40, when coverage is from 50 to 89.

This gives 0.85 at 70 percent coverage, 0.925 at 80 percent and 0.70 at 50 percent. The final meal confidence is

Cmeal_final = Cmeal x Fc

where Cmeal is calculated as in Section 2.5. Because Fc is at most 0.84 below 70 percent coverage, a meal in the 50 to 69 band can never reach 85 and so can never be fully automatic. This is intended. A photo that may be missing food cannot be trusted silently.

#### Item level effects

1. An item fully inside the frame keeps its own Ci. The coverage factor is applied once, at meal level, so that good items are not punished twice.
2. An item in a compartment that is less than 90 percent visible has its Cq capped at 75.
3. An item in a compartment that is less than 70 percent visible has its Cq capped at 65. A coverage problem alone never pushes a single item into the rejection band.
4. A compartment that is almost completely outside the frame is treated as not photographed. Nothing is estimated for it.

#### Behaviour in each band

Coverage 90 to 100. The pipeline runs as normal. Section 3 and Section 5 decide whether any confirmation is needed, based on confidence only.

Coverage 70 to 89. The result screen shows a warning banner:

Part of your tray was outside the photo, so this estimate is less certain. If you ate food that is not shown, tap here to add it.

The meal is committed according to its confidence band. The banner is shown even if the meal reaches High confidence. The warning is informational and is never a blocking step.

Coverage 50 to 69. The analysis runs first. If it passes the other checks, the user sees one screen with the preliminary result and this prompt:

Some of your tray is not in the photo, so we may be missing food. Do you want to continue with this photo or retake it?

Retake photo
Continue with this photo

The same screen includes a single yes or no line, Was any of your food outside the photo, which opens a quick add if the answer is yes. If the user continues, the meal is saved with a partial flag, Fc is applied, and downstream modules weight it down (Section 19.6). If the user takes no action, the meal is held as unconfirmed under Section 2.7 and committed after the pending period with a further confidence reduction.

Coverage below 50. The image is rejected immediately and no analysis result is shown. The message is:

We can only see part of your tray, so we can't estimate your meal reliably. Please retake the photo with the whole tray in view.

The reason for rejection is always shown, because a student who understands why will take a better photo next time. The rationale behind the 50 percent line is that when less than half of the tray is visible, it is more likely than not that at least one main item is missing, and calories cannot be estimated for food the system cannot see.

#### Order of evaluation

1. Run the Section 4 checks. Any Reject stops here.
2. Compute coverage. If it is below 50, reject.
3. Run detection, matching and quantity estimation.
4. Compute Cmeal and then Cmeal_final. If Cmeal_final is below 60, or Section 2.8 marks the meal as Low, reject with a retake message that lists the reasons. This is checked before the user is asked to continue, so that a student is never asked to continue with a photo that is then rejected.
5. If coverage is 50 to 69, show the continue or retake prompt.
6. Otherwise apply the normal band behaviour for Cmeal_final.

#### Interaction with other checks

1. Coverage warnings do not count towards the three Warn rule in Section 4.1. Coverage has its own rule.
2. If coverage is 50 to 69 and the image also has any Warn from Section 4, the prompt is shown with an added line recommending a retake, and Retake photo is shown as the primary button.
3. After two rejected images for the same meal, manual entry is offered (Section 17.5). The continue anyway option of Section 17.5 is never available when coverage is below 50.

### 19.4 Confidence framework

The framework is defined in Sections 2.1 to 2.8. It is restated here as it applies to completeness decisions, with the coverage factor added.

| Score | What it measures | Where it comes from |
|---|---|---|
| Food Detection Confidence (Cd) | That a food region exists and its generic class is right | Detector, mask agreement, stability, image validation score |
| Menu Matching Confidence (Cm) | That the region is the specific menu item | Class compatibility, appearance, uniqueness, layout |
| Quantity Estimation Confidence (Cq) | That the weight or count is right | Method specific formula in Section 14 |
| Overall Meal Confidence (Cmeal_final) | That the whole meal result can be trusted | Calorie weighted item confidences, worst item penalty, and the coverage factor |

Bands, applied to Cd, Cm, Cq, item confidence and Cmeal_final alike:

| Band | Range | Behaviour |
|---|---|---|
| High | 85 and above | Fully automatic |
| Medium | 60 to 84 | Show detected result and allow correction |
| Low | Below 60 | Reject the estimation and ask for a retake |

The boundaries are inclusive, as in Section 2.6. A score of exactly 85 is High. Scores are rounded to whole numbers before banding.

Examples:

1. A full tray, sharp, upright, with rice, dal and sabzi all matched to the menu. Cmeal is 91, coverage is 98 percent, Fc is 1.00, Cmeal_final is 91. High. Automatic.
2. The same meal with the left compartment slightly cut off. Coverage is 82 percent, Fc is 0.94, Cmeal_final is 86. High, so the result is automatic, with the warning banner shown.
3. The same meal with two compartments half cut off. Coverage is 62 percent, Fc is 0.79, Cmeal_final is 72. Medium, and coverage is in the ask band, so the user sees the continue or retake prompt.
4. Coverage of 55 percent and a Cmeal of 70. Cmeal_final is 52. Low. Retake, with the reasons shown.

### 19.5 User confirmation rules

HealthMate must remain highly automated. A student who is asked a question on every meal will stop logging meals. These rules refine Section 5 and do not contradict it.

#### When the user must not be interrupted

1. Cmeal_final is 85 or above and no mandatory count is pending.
2. Coverage is 70 or above and the meal confidence is High. The coverage warning is shown as a banner and is not a question.
3. An item contributes less than 5 percent of meal calories and has Ci of at least 60. Default portions are used.
4. The system and the user already settled the same question for this meal, or the user dismissed it.
5. Differences below 10 percent in an estimated quantity that cannot be resolved from the image.
6. The user is in the middle of another task. Prompts are queued until the meal is next opened.

#### When the user should be asked to confirm

1. Cmeal_final is from 60 to 84.
2. Coverage is from 50 to 69 (the continue or retake prompt).
3. An item that contributes more than 15 percent of calories has Ci from 60 to 84.
4. Two menu items tie for a main item.
5. A roti, phulka, paratha or kulcha count is needed (Section 13). This is combined with any other confirmation into one screen.
6. An unknown, festival or outside food is detected.

#### When the user should be asked to retake the photo

Only when one of the mandatory triggers in Section 19.7 applies. In every other case the system continues and shows its confidence.

#### Interruption limits

1. At most one confirmation screen per meal. The roti count, coverage prompt and food confirmation share that screen.
2. At most one retake request per attempt, and manual entry is offered after two failed attempts.
3. The system monitors the share of meals that need any prompt. The target is under 15 percent of meals in steady state. A sustained rise is treated as a defect in thresholds, models or the camera guide, and is reviewed under Section 6.2.

### 19.6 Quantity estimation confidence and its effect on recommendations

Quantity confidence per food type follows Section 14. The factors that matter most for each food type are summarised here.

| Food | Method | What raises confidence | What lowers confidence | Typical band |
|---|---|---|---|---|
| Rice quantity | Area, depth, volume | Clear mound edges, visible compartment floor or rim, upright camera | Heaped above the rim, overlap with dal, cropped compartment | Medium to High |
| Dal quantity | Area, depth, volume | Visible compartment wall above the liquid, no glare | Glare on the surface, mixing with rice, cropped compartment | Medium to High |
| Gravy quantity | Area, depth, volume, minus solids | Clear liquid surface and visible solids to subtract | Thick or opaque gravy, deep compartments, glare | Medium |
| Paneer count | Count cubes and volume | All pieces visible, mess specific piece weight | Pieces hidden under gravy, overlapping pieces, crumbled paneer | Medium to High |
| Chicken count | Count pieces and volume | Pieces fully visible, boneless dishes | Bone in pieces, pieces hidden in gravy, varying piece size | Medium (Cq capped at 85 for bone in) |
| Roti count | User confirmed count | Count entered by the user | User did not answer, count defaulted | High when confirmed (Cq 90) |

Roti count rule: the count is asked once only, for the whole meal, and never per roti (Section 13). It applies to roti, phulka, paratha and kulcha. If the user confirms the count, the item is High. If the count was defaulted because the user did not answer, Cq is 55 and the item is treated as Low for weighting.

#### How confidence affects recommendations

Confidence changes how strongly HealthMate speaks, not only what it says.

| Meal confidence | Recommendation behaviour |
|---|---|
| High (85 and above) | Specific, numeric recommendations. Full weight in daily totals, health score and planning. |
| Medium (60 to 84) | Recommendations are given as ranges and in softer language, always with more than one actionable option. Weight in daily totals and planning is Cmeal_final divided by 100. |
| Low (below 60) | The meal is not analysed, so there is no recommendation based on it. If the user chose manual entry, the meal carries the lower weight of a manual entry. |

Additional rules:

1. Weighting. In daily and weekly aggregates, each meal contributes with weight Cmeal_final divided by 100. A partial or uncertain meal moves the totals less than a clear one.
2. No false alarms. The AI Coach must not warn that a target is exceeded or missed unless the whole nutrition range for the meal or day (Section 19.8) is beyond the target. If the point estimate is beyond the target but the range crosses it, the coach may mention it as a possibility only.
3. No strong judgement on partial meals. For a meal flagged as partial, the coach does not give a negative comment about portion size or missing food groups, since the missing food may be outside the photo.
4. Low confidence nutrients. A nutrient with confidence below 60 is not used to generate nutrient specific advice.
5. Planning. The Planning Engine receives Cmeal_final and the partial flag with every meal and uses them as weights, as described above.

### 19.7 Retake criteria

A retake is mandatory only for the triggers below. Each trigger has a measurable condition so that behaviour is consistent across devices.

| Trigger | Condition | Source |
|---|---|---|
| Multiple trays | Two or more trays detected, each with more than 15 percent overlap with the central frame region | Section 4.5 |
| Extreme blur | Laplacian variance below 70 on the tray region, or strong single direction motion blur, or more than one third of the food area below minimum sharpness | Sections 4.2 and 4.3 |
| Severely cropped tray | Tray coverage below 50 percent | Section 19.3 |
| Very poor lighting | Mean luminance below 60 or above 220, more than 12 percent clipped pixels, or glare or shadow beyond the Reject levels | Section 4.4 |
| Food not visible | No food regions found, or more than 25 percent of a main item hidden | Section 4.6 |
| High estimation uncertainty | Cmeal_final below 60, or items with Ci below 60 that contribute more than 40 percent of meal calories | Sections 2.8 and 19.3 |

The retake message always names the reason and gives at most three tips that match it (Section 3.3).

#### What does not trigger a retake

1. Coverage from 50 to 89 percent. The system warns or asks, and the student chooses.
2. A single Warn from Section 4 and any other Warns that do not add up to three.
3. Camera tilt from 26 to 40 degrees.
4. Low confidence in a small item (under 5 percent of calories).
5. Unknown, festival or outside food. These are handled by a question or manual entry, not a retake.
6. Any case where a quick confirmation fixes the problem.

#### Retake loop control

1. Two rejected photos for the same meal lead to an offer of manual entry alongside the camera.
2. Three rejected photos stop retake prompts for that meal. The student can enter manually or skip the meal. The system never traps a student in a retake loop.
3. The second photo is compared with the first, and the better of the two is used if the student keeps both.

### 19.8 Nutrition estimation confidence

HealthMate displays the four headline nutrients with a confidence indicator for each: Calories, Protein, Carbs and Fat.

Example display:

Calories: 650 kcal. Confidence: 88%
Protein: 32 g. Confidence: 91%
Carbs: 82 g. Confidence: 86%
Fat: 21 g. Confidence: 78%

The numbers above are illustrative of the format only.

#### Why each nutrient has its own confidence

Different nutrients come from different foods, and foods differ in how well they were measured. Protein in the example is mostly from dal and paneer, which were measured well. Fat is lower because the oil in a dish cannot be seen in the photo and varies with preparation.

For each nutrient N:

C_N = Fc x (sum over items i of (Ci x Cn_i divided by 100) x amount_N,i) divided by (sum over items i of amount_N,i)

where Ci is the item confidence (the minimum of Cd, Cm and Cq), Cn_i is the nutrition confidence of the item (Section 2.4), amount_N,i is the amount of nutrient N from item i, and Fc is the coverage factor. This weights each item by how much of that nutrient it supplies. Fat is further limited by the preparation variability factor of Section 2.4, which keeps it from reading higher than the preparation uncertainty allows.

#### Display rules

1. Each nutrient is shown with its value, a confidence percentage, and a plain label on the confidence band: Accurate estimate (85 and above), Approximate (60 to 84), Rough estimate (below 60).
2. Tapping a nutrient shows the range, for example 585 to 715 kcal, calculated as in Section 15.5.
3. For High confidence, the point value is shown. For Medium, it is shown with the word about. For Low, only the range is shown and the value is greyed.
4. Calories are rounded to the nearest 5 kcal. Protein, carbs and fat are rounded to the nearest gram. Rounding never implies more precision than the confidence supports.
5. Calories confidence is calorie weighted and is the same number as Cmeal_final unless item mix makes the nutrient weighted figure different. The two must never differ by more than 10 points. If they do, the lower is shown.
6. The daily total shows a confidence that is the calorie weighted mean of its meal confidences. Meals entered manually are included at their own lower confidence.
7. A value entered or edited by the user is shown as You entered this.

### 19.9 User correction learning loop

This section extends Section 6 for completeness and coverage. The workflow is the same: capture, validate, classify, aggregate, review, apply and verify. Nothing changes the model or the thresholds automatically.

1. Detection. The system records its prediction for every item: detected food, menu match, quantity, Cd, Cm, Cq, Cmeal, Cmeal_final, tray coverage percentage, Fc and the image validation result.
2. User correction. When the user changes a food, a quantity or a count, answers the missing food question, chooses Continue or Retake, or adds food outside the photo, that response is stored with a timestamp and the prediction snapshot it responds to.
3. System feedback storage. The corrections store keeps, in addition to the fields of Section 6.1: coverage percentage and band, the user's decision at the coverage prompt (continue, retake or no answer), whether the user said food was outside the photo, whether the user retook the photo, and the first and second image of a retake pair.
4. Future model improvement. Aggregated records are used to:
   a. Recalibrate confidence so that a displayed 85 means 85. This covers the coverage factor Fc. If meals at 70 to 89 percent coverage are corrected no more often than full tray meals, the factor is reviewed for relaxing. If they are corrected more often, it is reviewed for tightening.
   b. Improve the coverage estimator, using cases where the user said food was outside the photo and the estimator gave high coverage.
   c. Tune the camera guide, using the reasons for rejection and the share of photos that improved on retake.
   d. Improve detection, matching and quantity models using only data that qualifies under Section 19.10.
5. Review and rollout follow Section 6.2. Threshold changes require a change to this specification.

### 19.10 Dataset collection rules

Training data quality decides model quality. Images are labelled with their tray coverage and sorted into categories at collection time.

| Category | Description | Coverage | Decision |
|---|---|---|---|
| A | Entire tray visible | 90 to 100 percent | Keep |
| B | Mostly visible | 70 to 89 percent | Keep, with coverage metadata and ignore regions |
| C | Half tray visible | Below 70 percent | Reject from detection training |
| D | Unusable images (multiple trays, extreme blur, very poor lighting, no food visible) | Not applicable | Reject from all training except image quality models |

Category B rules. The visible compartments are annotated. The cropped parts are marked as ignore regions, so the model is not trained that a cropped compartment is empty. Category B images are limited to 30 percent of any detection training set by default, to prevent partial photos from shaping the model.

#### Why Category C is rejected from detection training

1. A half tray gives the detector a false picture of what a normal meal looks like. The model may learn that meals have only one or two items, or that certain compartments are always empty.
2. Labels are unreliable. Annotators cannot label food that is outside the frame, and cannot tell whether a missing compartment was empty or cropped. This produces false negatives in the labels.
3. The compartment layout, which HealthMate uses as a prior and as a scale reference, is missing. Models trained on such images lose the geometric structure they need.
4. Partial trays over represent whichever compartments are near the centre of the photo, which skews class frequencies.
5. Depth and volume models need the compartment boundaries and rim, so partial trays are poor training data for them as well.
6. Keeping them would improve nothing the system needs. Production use of partial images is handled by the coverage rules, not by training on them.

Category C images are not thrown away. They are kept in a separate quarantined store for training the image quality and coverage estimator models, for calibrating confidence, and for audits.

Additional dataset rules:

1. The detection training set must primarily contain complete trays. The target composition is at least 70 percent Category A, no more than 30 percent Category B, and 0 percent Category C.
2. User corrected labels enter detection training only if the image is Category A or B and the correction passes the validity and agreement checks in Section 6.2.
3. Each image stores its coverage percentage, category, tray type, mess, lighting condition, device and model versions.
4. Images with faces or other personal information are removed or cropped before any training use (Section 6.4).
5. The composition of every dataset release is reported, and a release that falls outside the targets is not approved.

### 19.11 Final non negotiable rules for this section

✅ Full tray preferred

✅ Partial tray allowed in moderation

✅ Tray coverage is always calculated and stored

✅ Coverage 90 to 100 percent = automatic analysis, no confirmation

✅ Coverage 70 to 89 percent = proceed with warning and reduced confidence

✅ Coverage 50 to 69 percent = proceed only after asking the user whether to continue, with retake allowed

✅ Coverage below 50 percent = rejected, retake forced, reason explained

✅ A meal with coverage below 70 percent can never be fully automatic

✅ Multiple trays rejected

✅ High confidence (85 and above) fully automated

✅ User confirmation only when necessary

✅ At most one prompt screen per meal, and roti count asked once

✅ Retake only when analysis would be unreliable

✅ A student is never asked to continue with a photo that will then be rejected

✅ Confidence is displayed for quantity and for each of calories, protein, carbs and fat

✅ The coach never warns on a number whose range crosses the target

✅ Every correction and every continue or retake decision is stored

✅ Dataset should primarily contain complete trays

✅ Half tray images are rejected from detection training

✅ Thresholds change only through a documented change to this specification

---

## Section 20. Uncertainty Modeling, Error Propagation and Confidence Framework

Status: Mandatory HealthMate business rule.

### 20.1 Purpose, scope and precedence

This section makes HealthMate behave like a scientifically responsible nutrition platform. Every number HealthMate produces is an estimate with an error. This section defines where the error comes from, how large it is expected to be for each food, how it travels from the photo to the recommendation, how it is turned into a confidence score, and how the product must behave at each confidence level.

It covers the quantities HealthMate estimates: food type, portion size, weight, volume, calories, protein, carbohydrates, fat, fiber and micronutrients. It applies to every stage: YOLO detection, menu matching, segmentation, depth estimation, volume estimation, nutrition calculation, recommendation generation, planning and AI coaching.

HealthMate gives general wellness estimates. It is not a clinical measurement instrument, and the product must not present it as one.

#### Precedence

Existing sections of this document have not been edited. Where this section differs from an earlier section, this section controls. The differences are:

| Earlier rule | What this section changes |
|---|---|
| Sections 2.6, 2.7 and 3.3: any score below 60 is Low and the estimation is rejected | The Low band is split. Low is 40 to 59 and means warn the user and allow correction. Very Low is below 40 and means request a new image. |
| Section 2.5 and Section 19.3: Cmeal_final is the meal level gating value | Overall Meal Confidence (OMC, Section 20.7) is the meal level gating value. The coverage factor is used inside the Visibility component and is not applied a second time. |
| Sections 14.1, 14.6 and 14.7: Cq below 60 is a single Low band | Quantity confidence has four bands (Section 20.6). Cq is also limited by the interval based mapping in Section 20.6. |
| Section 18: confidence below 60 means retake photo | A retake is forced only for the triggers in Section 20.9. A meal in the 40 to 59 band is warned and corrected, with retake offered. |
| Section 19.4 example 4 and Section 19.7 row High estimation uncertainty: Cmeal_final below 60 forces a retake | OMC below 40 forces a retake. |
| Section 19.8: nutrient confidence display | Extended by the consistency cap and the display rules in Section 20.10. The rounding rule of Section 19.8 is kept. |

Everything not listed above continues to apply unchanged. In particular the tray coverage bands and behaviours of Section 19.3 (90, 70 and 50 percent), the image validation rules of Section 4, the roti rule of Section 13, the quantity methods of Section 8, and the dataset categories of Section 19.10 are unchanged.

### 20.2 Core philosophy

#### Why AI nutrition estimates must include uncertainty

A photograph does not contain the weight of the food. It contains pixels, from which HealthMate infers a food, a size, a depth and a density, each with error. Food may be partly hidden, mixed together, covered by gravy or dal, stacked, cropped, or photographed at an angle or in poor light. No model removes these limits. A number that ignores them is not more useful. It is only less honest.

#### Every estimate is a probabilistic estimate

HealthMate treats each quantity as a distribution, not a point. The system holds a best estimate and a spread. The best estimate is what the model thinks is most likely. The spread says how far the real value could plausibly be. All downstream calculations (nutrition, daily totals, health score, planning, coaching) carry both.

#### Why confidence is essential

Confidence tells the system, and the user, how much weight to give an estimate. It decides whether the system proceeds silently, asks, warns or asks for a new photo. It decides how strongly the coach speaks. It lets a poorly measured meal count for less than a well measured one. Without confidence, the only choices are to trust everything or to trust nothing.

#### Why users must not see false precision

A value such as 812.34 kcal tells the student that the system knows the meal to one hundredth of a calorie. It does not, and a student who plans a day around that number is being misled. False precision also hides real errors. If the student later sees two photos of the same meal produce 790 and 840, the system looks broken. If both were shown as about 810 with a range of 760 to 870, the system looks consistent and honest.

Bad:

Calories = 812.34

Good:

Estimated Calories = 812 ± 55 kcal

Confidence = 87%

#### What a range and a confidence mean

1. The expected range is an 80 percent interval. HealthMate expects the true value to lie inside the displayed range about 80 times in 100. This is a testable claim and it is tested (Section 20.11).
2. Confidence is a score from 0 to 100 that reflects how reliable the estimate is, using the framework in Sections 20.6 and 20.7. It is calibrated against corrections so that scores mean what they say.
3. Range and confidence must agree. A wide range cannot be shown with a high confidence (Section 20.10).

### 20.3 Sources of error

#### Types of error

1. Random error. Scatter around the true value, for example noise in the depth map. It averages out across items and meals.
2. Systematic error (bias). A consistent push in one direction, for example a density that is too high for a particular mess's rice. It does not average out.
3. Categorical error. The wrong food is identified. This changes the nutrition row, not only the amount.
4. One sided error. Hidden food leads to under counting. The error is almost always in one direction, so the range must not be symmetric when much of the food is hidden (Section 20.5).

#### Source table

| Source | Stage affected | Type and direction | Primary handling |
|---|---|---|---|
| Food occlusion | Detection, segmentation, quantity | One sided, under estimate | Visibility component, hidden fraction, asymmetric range |
| Mixed foods | Segmentation, quantity, matching | Random and categorical | Blended density, split estimate (Section 16.1), multiplier |
| Partial visibility | Detection, quantity | One sided, under estimate | Coverage rules (Section 19), multiplier |
| Lighting | Detection, depth, segmentation | Random, can bias colour matching | Image validation (Section 4.4), multiplier |
| Blur | Detection, segmentation, depth | Random | Image validation (Section 4.2 and 4.3), multiplier |
| Camera angle | Area, depth, volume | Systematic | Image validation (Section 4.7), multiplier |
| Plate cropping | Detection, quantity | One sided, under estimate | Coverage rules (Section 19), missing food allowance |
| Incorrect segmentation | Area, volume | Random and systematic | Fallbacks (Section 17.2), multiplier |
| Incorrect menu match | Nutrition lookup | Categorical | Mixture model (Section 20.5) |
| Unknown foods | Matching, density, nutrition | Categorical and systematic | Section 16.6, wide default uncertainty |
| Special menus | Matching, nutrition | Categorical | Special Food list, confirmation |
| Festival foods | Matching, density, nutrition | Categorical and systematic | Section 16.7, confirmation for high calorie items |
| Outside foods | Matching, quantity, nutrition | Categorical, high variance | Section 16.8, user supplied portion |
| Depth estimation error | Depth, volume | Random and systematic | Reference calibration, fallback depth (Section 17.3) |
| Volume estimation error | Volume, weight | Random and systematic | Compartment geometry, shape factor, plausibility limits |
| Density assumptions | Weight | Systematic | Density table, range, density certainty in Section 14 |
| Piece count error | Count based weight | Random and one sided | Count with fractions, cross check with volume |

#### The four hard cases

| Case | What is hidden | Direction | Typical consequence |
|---|---|---|---|
| Rice hidden under dal | The rice mound beneath the dal | Rice under estimated | Rice multiplier 1.5, upper side of the range widened |
| Paneer hidden inside gravy | Cubes below the gravy surface | Paneer count under estimated | Hidden piece estimate from priors (Section 16.3), multiplier 1.4 |
| Chicken hidden inside biryani | Pieces buried in the rice | Chicken count under estimated | Hidden piece estimate (Section 16.2), multiplier 1.4, usually Low quantity confidence |
| Partially visible kofta | Koftas submerged or partly out of frame | Count under estimated | Fractional counting, multiplier 1.3, cross check with volume |

### 20.4 Food specific error models

#### Baseline expected error

The baseline is the expected relative error of the estimated weight of a food, under good conditions (all image checks Pass, tray fully visible, nothing hidden). It is expressed as the half width of the 80 percent interval, as a share of the estimated weight. The planning value is the midpoint and is the default used in calculations.

| Food | Method | Expected error | Planning value | Main drivers |
|---|---|---|---|---|
| Rice | Area + Depth + Density | 10 to 15 percent | 12.5 percent | Mound shape, heaping beyond the rim, mixing with dal |
| Dal | Area + Depth + Density | 8 to 12 percent | 10 percent | Glare on the surface, liquid level reading, mixing with rice |
| Gravy | Volume based | 10 to 20 percent | 15 percent | Opacity, subtraction of solids, depth |
| Paneer | Count + Volume | 10 to 25 percent | 17.5 percent | Hidden cubes, piece size spread |
| Chicken | Count + Volume | 15 to 30 percent | 22.5 percent | Bone, hidden pieces, piece size spread, especially in biryani and gravies |
| Kofta | Count + Volume | 15 to 30 percent | 22.5 percent | Partial visibility, submerged pieces |
| Pakora | Count + Volume | 15 to 25 percent | 20 percent | Overlap, size variety |
| Roti | User Count | 5 percent | 5 percent | Piece to piece weight variation, user miscount |

The following rows are added by this specification and must be calibrated with the first weighed data (Section 20.13):

| Food | Method | Expected error | Planning value | Main drivers |
|---|---|---|---|---|
| Paratha | User Count | 8 to 12 percent | 10 percent | Thickness and filling variation |
| Kulcha | User Count | 8 to 12 percent | 10 percent | Size and filling variation |
| Egg | Count | 3 to 6 percent | 4.5 percent | Size grade |
| Unknown or generic food | Generic method | 30 to 50 percent | 40 percent | No mess specific density or piece weight |
| Default portion | Standard serving | 35 percent | 35 percent | Real portions vary widely around the standard |

These values are starting defaults. They are configuration values, not facts, and are updated through the review process in Section 20.11.

#### Condition multipliers

Real photos are not ideal. The operational relative uncertainty of an item is

u_item = u_base x product of the applicable multipliers

where u_base is the planning value above. The result is capped at 0.60.

| Condition | Multiplier |
|---|---|
| Hidden fraction of the item 10 to 25 percent | 1.3 |
| Hidden fraction 25 to 50 percent | 1.7 |
| Hidden fraction above 50 percent | 2.5 |
| Item hidden inside another food (rice under dal, paneer in thick gravy, chicken in biryani) | 1.4, rice under dal 1.5 |
| Mixed foods (Section 16.1) | 1.4 |
| Compartment 70 to 89 percent visible | 1.25 |
| Compartment below 70 percent visible | 1.5 |
| Camera tilt 26 to 40 degrees | 1.2 |
| Lighting Warn | 1.15 |
| Glare on a liquid surface (dal, gravy) | 1.25 |
| Blur or sharpness Warn | 1.15 |
| Unknown tray profile or no scale reference | 1.25 |
| Category default density in use | 1.2 |
| Piece weight not specific to the mess | 1.15 |
| Segmentation fallback in use | 1.3 |
| Default depth in use (Section 17.3) | 1.5 |
| Heaped beyond the rim | 1.3 |

Rules for combining multipliers:

1. Of the multipliers for hidden fraction, hidden inside another food, and mixed foods, only the largest applies. They describe the same problem and are not stacked.
2. All other applicable multipliers are multiplied together.
3. The combined multiplier is capped at 3.0.

#### Worked comparison

Rice, good photo, nothing hidden. u = 12.5 percent. This maps to quantity confidence of about 87 (Section 20.6). High.

Chicken inside biryani, camera tilt of 30 degrees. u = 22.5 percent x 1.4 x 1.2 = 37.8 percent. This maps to quantity confidence of about 50. Low. The student is warned and can correct the count.

### 20.5 Error propagation

Errors do not stay where they start. They pass along the pipeline and combine. The chain is:

Detection Error

↓

Menu Matching Error

↓

Quantity Error (area, depth, volume, density, count)

↓

Nutrition Error

↓

Meal and Daily Totals

↓

Recommendation Confidence

#### Stage 1 and 2. Detection and menu matching

A wrong or missing food is a categorical error. It is not a small error in an amount. HealthMate does not hide this behind a single nutrition row. When menu matching has more than one plausible candidate, the nutrition is a mixture.

If candidate foods j have probabilities p_j (the menu matching scores of the candidates, normalized to sum to 1, after calibration), and candidate j gives nutrient amount a_j, then

mean amount = sum of p_j x a_j

added variance = sum of p_j x (a_j minus mean amount) squared

This adds to the item's variance (below). When two candidates have very different nutrition, the added variance is large, and the range widens accordingly. When Cm is 95 or more and a single candidate dominates, the added variance is negligible.

A food that is present but not detected is a one sided error. It is handled by the Visibility component (Section 20.7) and the missing food allowance (below).

#### Stage 3. Quantity error

For area, depth and volume foods, with relative uncertainties u_A (area), u_D (depth) and u_rho (density):

u_V = sqrt(u_A squared + u_D squared)

u_W = sqrt(u_V squared + u_rho squared)

For count based foods, with relative uncertainties u_N (count) and u_w (piece weight):

u_W = sqrt(u_N squared + u_w squared)

The condition multipliers in Section 20.4 are applied to the base values. When the components cannot be separated, u_W is taken directly from u_item in Section 20.4. For user counted foods, the count is treated as exact and u_W is the per item weight variation, plus a small allowance for miscount (default 3 percent).

#### Stage 4. Nutrition error

For item i and nutrient N, the amount is

a_iN = W_i x q_iN divided by 100

where q_iN is the nutrition value per 100 g. The item's standard deviation for that nutrient is

s_iN = a_iN x sqrt(u_Wi squared + d_N squared)

where d_N is the relative uncertainty of the database and preparation for nutrient N. Default values, to be validated:

| Nutrient | d_N |
|---|---|
| Calories | 0.05 |
| Protein | 0.06 |
| Carbohydrates | 0.05 |
| Fat | 0.12 |
| Fiber | 0.15 |
| Micronutrients | 0.25 (range 0.20 to 0.35) |

Fat has the largest value among the four headline nutrients because oil and ghee in a dish vary with preparation and cannot be seen in the photo.

#### Stage 5. Meal totals

Item errors from different foods are mostly independent, but some errors are shared. A scale error from camera angle or tray profile affects every item in the same direction. HealthMate adds a shared term u_sys (default 0.03):

sigma_N squared = sum over items of s_iN squared + (u_sys x sum over items of a_iN) squared

Independent errors partly cancel in the sum, so the meal range is narrower than adding all item ranges. The shared term prevents the range from being made unrealistically narrow.

The expected range is the 80 percent interval:

lower = total_N minus 1.28 x sigma_N

upper = total_N plus 1.28 x sigma_N plus extension

#### One sided extensions

1. Hidden food. For an item whose hidden fraction h is more than 0.10, the upper half width is scaled by (1 + 2h), capped at 2. The lower half width is unchanged. Hidden food is far more likely to be under counted than over counted.
2. Missing food allowance. When tray coverage is below 90 percent, the upper end of meal totals is extended by (100 minus coverage) divided by 100 x 0.5 x total_N. This reflects food that may be outside the photo. At 80 percent coverage the extension is 10 percent.

Intervals that have been extended in this way are asymmetric. They are displayed in range form only (Section 20.10).

#### Stage 6. Daily totals

Meal sigmas combine across meals in a day in the same way as items in a meal: independent parts add in quadrature, and the shared term adds linearly. Daily and weekly totals carry their own range and confidence. The range shrinks in relative terms as more meals are added, but never below the shared term.

#### Stage 7. Recommendation confidence

Recommendations are decisions made on top of uncertain totals. A recommendation such as you are below your protein target depends on how likely it is that the target is truly missed. For a total with mean m and standard deviation sigma, and a target T:

P(below target) = Phi((T minus m) divided by sigma)

where Phi is the standard normal distribution function. The recommendation strength rules in Section 20.12 are driven by this probability and by OMC. If the point estimate is below the target but the range crosses it, the system does not state that the target was missed.

### 20.6 Quantity estimation confidence

#### Bands

| Band | Range | Meaning | Matching expected error |
|---|---|---|---|
| High | 85 and above | Estimate is dependable | Half width up to about 15 percent |
| Medium | 60 to 84 | Estimate is useful but approximate | About 15 to 30 percent |
| Low | 40 to 59 | Estimate is rough | About 30 to 45 percent |
| Very Low | Below 40 | Estimate cannot be relied on | Above about 45 percent |

Boundaries are inclusive at the lower bound. Scores are rounded to whole numbers before banding.

#### How quantity confidence is calculated

Quantity confidence is the lower of two values.

1. The score from the method specific formula in Section 14.2, including the reductions in Section 14.3.
2. The interval based score, which converts the item's operational relative uncertainty u_item (as a half width, in percent) into a score using straight lines between these points:

| Half width (percent) | 0 | 15 | 30 | 45 | 60 or more |
|---|---|---|---|---|---|
| Interval based score | 100 | 85 | 60 | 40 | 0 |

For example, a half width of 22.5 percent gives 85 minus (7.5 x 25 divided by 15), which is about 72.5.

Cq = min(Section 14 score, interval based score)

This links the displayed range to the displayed confidence. An item cannot be called High if its own error model says its range is wide.

#### Behaviour by band (item level)

| Band | Behaviour |
|---|---|
| High | Use the estimate. No question. Display with confidence. |
| Medium | Use the estimate. Ask for confirmation if the item contributes more than 15 percent of meal calories (Section 5.1). Otherwise proceed. |
| Low | Warn on the item and allow correction. For items under 5 percent of calories use the default portion and do not ask. For main items offer quick portion options (small, medium, large) or an edit. |
| Very Low | The quantity cannot be estimated reliably. For items under 5 percent of calories use the default portion. For other items ask for a quick portion or manual entry. If the item contributes more than 40 percent of meal calories, a new image is requested (Section 20.9). |

#### Display labels

| Band | Label shown |
|---|---|
| High | Accurate estimate |
| Medium | Approximate, tap to adjust |
| Low | Rough estimate, please check |
| Very Low | Could not be estimated reliably |

#### Food type notes

| Food | Typical band under good conditions | What moves it down |
|---|---|---|
| Rice | High | Heaping beyond rim, rice under dal, cropped compartment |
| Dal | High | Glare, mixing with rice |
| Gravy | High to Medium | Opaque gravy, deep compartment, many solids to subtract |
| Paneer count | Medium to High | Hidden cubes, overlapping pieces, crumbled paneer |
| Chicken count | Medium | Bone, pieces hidden in gravy or biryani |
| Kofta | Medium | Submerged or partly visible pieces |
| Pakora | Medium | Overlap, size variety |
| Roti count | High when the user confirms the count (Section 13) | Count defaulted because the user did not answer, which sets Cq to 55 (Low) |

### 20.7 Overall meal confidence

Overall Meal Confidence (OMC) is a single score from 0 to 100 for the whole meal. It is the value used to decide how the system behaves.

#### Components

| Component | Symbol | Definition |
|---|---|---|
| Detection Confidence | C_det | Calorie weighted mean of Cd over the items |
| Image Quality Confidence | C_img | 100 x image_validation_score (Section 4.10), so 100 when all checks Pass |
| Visibility Confidence | C_vis | 100 x Fc x (1 minus h_eff) |
| Quantity Confidence | C_qty | Calorie weighted mean of the item Cq |
| Menu Match Confidence | C_menu | Calorie weighted mean of Cm over the items |
| Nutrition Confidence | C_nut | Calorie weighted mean of Cn over the items |

Fc is the coverage factor from Section 19.3. h_eff is the calorie weighted share of the food that is not directly visible (hidden, submerged, covered or cropped within visible compartments, including food whose amount was inferred from priors), capped at 0.5. Fc covers what is cropped out of the frame, and h_eff covers what is hidden within the frame. Fc is applied here and nowhere else.

Calorie weights come from the estimated calories of each item. Items under 5 percent of meal calories count with their actual weight, so small items do not dominate.

#### Combination

The components are combined with a weighted geometric mean, so a weak component pulls the result down and cannot be fully offset by strong ones:

OMC_raw = 100 x exp( sum over components of w_k x ln(C_k divided by 100) )

Default weights:

| Component | Weight |
|---|---|
| C_qty | 0.30 |
| C_det | 0.15 |
| C_vis | 0.15 |
| C_menu | 0.15 |
| C_nut | 0.15 |
| C_img | 0.10 |

Quantity has the largest weight because quantity error passes straight into every nutrient (Section 1.2).

Weakest link rule:

OMC = min(OMC_raw, lowest component + 20)

Hard caps carried from earlier sections:

1. Tray coverage from 50 to 69 percent: OMC is at most 84 (Section 19.3). A meal that may be missing food is never fully automatic.
2. Any cap in Sections 4, 14, 16 and 17 that limits a component also limits the component's value here.

OMC is rounded to a whole number and banded as in Section 20.6: High 85 and above, Medium 60 to 84, Low 40 to 59, Very Low below 40.

#### Examples

Example 1, a well photographed tray. C_det 92, C_img 100, C_vis 95, C_qty 85, C_menu 90, C_nut 85. OMC_raw is about 90. The lowest component is 85, so the cap is 105 and does not apply. OMC is 90. High.

Example 2, chicken in biryani, tilted photo. C_det 90, C_img 100, C_vis 70, C_qty 50, C_menu 85, C_nut 80. OMC_raw is about 71.5. The lowest component is 50, so the cap is 70. OMC is 70. Medium. The chicken item itself is Low and carries its own warning.

These numbers are illustrative of the calculation. Weights and the cap offset are configuration values.

#### Item confidence

Item confidence remains Ci = min(Cd, Cm, Cq) as in Section 2.5. It is used for item level behaviour. OMC is used for meal level behaviour.

### 20.8 User interaction rules

HealthMate must stay highly automated. The limits in Section 19.5 apply: at most one prompt screen per meal, and the roti count is asked once and combined with any other prompt.

| OMC band | Range | Behaviour |
|---|---|---|
| High | 85 and above | Continue automatically. No user interruption. |
| Medium | 60 to 84 | Ask for confirmation. |
| Low | 40 to 59 | Warn the user. Allow correction. Offer a retake. |
| Very Low | Below 40 | Request a new image. |

#### High

The meal is saved and the pipeline continues. The result is shown with values, ranges and confidence. The user may edit but is never asked.

#### Medium

The confirmation screen follows Section 3.2 and shows what was detected, with the system answer preselected:

Detected:

Rice

Dal

Paneer

Please confirm.

Confirm
Change

One tap confirms. Items with confidence of 85 or above are not questioned individually.

#### Low

The result is shown with a visible caution and wide ranges:

This estimate is rough. Please check the foods and portions, or retake the photo.

Check and correct
Retake photo

1. Both options carry equal prominence. Retake is never hidden.
2. The meal is kept as provisional. It is counted in daily totals only after the user corrects or accepts it. If the user does not respond within the pending period (Section 2.7), it is counted at weight OMC divided by 100 and flagged as low confidence.
3. The warning is shown once per meal. It is not repeated after dismissal.
4. Quantity items that are Low or Very Low are listed first in the correction screen.

#### Very Low

No estimate is shown or saved. The message is:

We can't estimate this meal reliably from this photo. Please retake it.

The message gives the reasons and up to three tips (Section 3.3). Manual entry is offered after two failed attempts. After three, retake prompts stop for the meal (Section 19.7).

#### When the user is never interrupted

The conditions in Section 5.3 apply. In addition, no prompt is shown for an uncertainty that does not change the decision, for example a wide range on an item under 5 percent of calories.

### 20.9 Confidence based retake rules

A retake is forced only in the cases below. Forced means that the system does not offer to continue and does not show an estimate.

| Trigger | Exact condition | Reference |
|---|---|---|
| Multiple trays | Two or more trays, each with more than 15 percent overlap with the central frame region | Section 4.5 |
| Severe blur | Laplacian variance below 70 on the tray region, or strong single direction motion blur, or more than one third of the food area below minimum sharpness | Sections 4.2 and 4.3 |
| Less than 50 percent of the tray visible | Tray coverage below 50 percent | Section 19.3 |
| Food not visible | No food regions found, or more than 25 percent of a main item hidden by hands, cutlery or objects | Section 4.6 |
| Very poor lighting | Mean luminance below 60 or above 220, more than 12 percent clipped pixels, or glare or shadow beyond the Reject levels | Section 4.4 |
| Camera angle | Tilt above 40 degrees | Section 4.7 |
| Resolution | Shorter side below 720 px, or tray covering less than 20 percent of the image | Section 4.1 |
| Confidence below threshold, meal | OMC below 40 | Section 20.8 |
| Confidence below threshold, main item | An item that contributes more than 40 percent of meal calories has quantity confidence below 40 | Section 20.6 |
| Interval too wide | The 80 percent range for meal calories has a half width above 45 percent of the estimate | Section 20.5 |

What does not force a retake:

1. OMC from 40 to 59. The user is warned and may correct. Retake is offered.
2. Tray coverage from 50 to 89 percent. The rules in Section 19.3 apply.
3. A low band item that is not a main item.
4. Unknown, festival or outside foods. These are handled by a question or manual entry.
5. Any case where a quick confirmation resolves the problem.

Retake loop control follows Section 19.7. Two rejections lead to an offer of manual entry. Three stop retake prompts for that meal. A student is never trapped in a loop.

Every forced retake shows the reason. A reason stated in plain terms is more useful than a generic failure message.

### 20.10 Display rules

#### What is shown

For every analysed meal, HealthMate shows Estimated Calories, Estimated Protein, Estimated Carbs and Estimated Fat. Each is shown with a confidence and an expected range.

Calories

812 kcal

Confidence: 87%

Expected Range: 760 to 870 kcal

Protein

38 g

Confidence: 83%

Expected Range: 33 g to 43 g

The same format applies to Carbs and Fat. The detail view also shows the interval in the form value plus or minus half width where the interval is symmetric, for example 812 ± 55 kcal.

Note on rounding. The examples above use unrounded values to show the format. In production, calories are rounded to the nearest 5 kcal (Section 19.8), so the first example displays as 810 kcal. Grams are rounded to the nearest gram.

#### Rules

1. Never show decimals for calories or for grams of macronutrients.
2. The displayed range must contain the displayed value. Range ends are rounded outward (the lower end down, the upper end up) to the same precision as the value.
3. Asymmetric intervals (Section 20.5, one sided extensions) are shown in range form only. The plus or minus form is not used for them.
4. Confidence is shown as a whole number, with the band label from Section 20.6 available on tap.
5. Range and confidence must agree. The displayed confidence for a nutrient is the lower of its component based confidence (Section 19.8, using OMC in place of Cmeal_final) and the consistency cap

   cap = 100 minus 1.3 x (half width of the range as a percent of the value)

   For calories of 812 with a half width of 55 (6.8 percent) the cap is about 91. For protein of 38 with a half width of 5 (13 percent) the cap is about 83. A nutrient can never display a confidence above its cap.
6. Band specific display:

| OMC band | Display |
|---|---|
| High | Value, confidence and range |
| Medium | Value with the word about, confidence and range. A line says the estimate is approximate. |
| Low | Range first, value shown in a muted style, caution banner. |
| Very Low | No values. The retake message is shown. |

7. A value the user entered or corrected is labelled You entered this, and its range reflects the uncertainty of user input (Section 20.11).
8. Daily totals are shown with a range and a confidence, built from the meal values (Section 20.5). A daily total is never shown as a single exact number.

#### Fiber and micronutrients

1. Fiber is shown with a value, range and confidence when its confidence is 60 or more. Below 60, only a qualitative level is shown (Low, Moderate, Good source).
2. Micronutrients are shown as qualitative levels by default, because database and preparation uncertainty is large. A numeric value is shown only when its confidence is 60 or more, and always with a range.
3. A micronutrient or fiber value with confidence below 40 is not shown.

### 20.11 User correction learning

Every correction is a measurement of the system's error. The workflow of Section 6.2 applies, and the following is added for uncertainty.

#### Prediction

For every item and for the meal, store the point estimate, the range (lower and upper), sigma, the multipliers applied, all component confidences, OMC, the band, the display values, the model and rules versions, and the image validation and coverage results.

#### Correction

Record what the user changed: food identity, quantity, count, quick portion, manual weight, or a food added from outside the photo. A correction is not exact truth. It has its own uncertainty:

| Correction type | Relative uncertainty of the corrected value |
|---|---|
| User count of roti, paratha, kulcha, eggs | 3 percent for the count, plus the item weight variation |
| Quick portion (small, medium, large) | 20 to 25 percent |
| Manual weight entered by the user | 10 percent |
| User confirmation that the system value is right | The system's own uncertainty is kept. A confirmation does not make the value exact. |

Corrections with a large uncertainty carry less weight in calibration.

#### Storage

Store the prediction snapshot, the correction, its type and uncertainty, the timestamp, the user decision at any prompt (confirm, correct, retake, no answer), and the standardized error

z = (corrected value minus predicted value) divided by sigma

Storage follows Section 6.1 and the privacy rules of Section 6.4.

#### Future learning and calibration checks

Aggregated records are used to test whether HealthMate's uncertainty claims are true:

1. Interval coverage. The share of corrections that fall inside the displayed 80 percent range, by food, band and condition. The target is 75 to 85 percent.
2. Confidence calibration. Among estimates shown with a given confidence, the share that were not materially corrected. A displayed 85 should hold for about 85 percent of cases. The target is an expected calibration error of 5 points or less.
3. Bias. The mean signed error by food and condition. The target is within 5 percent. A larger bias is a systematic error, usually a density or piece weight problem.
4. Multiplier fit. Whether each multiplier in Section 20.4 matches the observed error when its condition applies.
5. One sided error. Whether hidden food cases show under counting as assumed, and by how much.

#### Future model improvement

1. Results that fall outside the targets generate review tasks. Changes to base errors, multipliers, densities, piece weights, weights in OMC or thresholds are applied only through the review in Section 6.2 and a documented change to this specification. They are never applied automatically.
2. Corrected images that qualify under Section 19.10 are used for retraining detection, segmentation, depth and quantity models.
3. Corrections that show a repeated confusion between menu items improve menu matching and the future menu intelligence module.
4. A student's repeated corrections for the same item and meal slot create a personal prior, which adjusts that student's defaults. This does not change global thresholds.
5. When a change is made, the same calibration checks are run again on later data. A change that makes calibration worse is rolled back.

### 20.12 Recommendation engine behaviour

Recommendations are decisions. Their strength must match the strength of the evidence.

#### Strength rules

The strength of a recommendation is the more conservative of two measures.

1. By confidence. The OMC band of the meals behind the recommendation, or the confidence of the day for daily advice.
2. By probability. For a recommendation about a target, the probability that the target is missed or exceeded (Section 20.5, Stage 7).

| Evidence | Recommendation strength |
|---|---|
| OMC High and probability of 0.90 or more (or 0.10 or less) | Strong |
| OMC Medium, or probability from 0.75 to 0.89 (or 0.11 to 0.25) | Moderate |
| OMC Low, or probability between 0.25 and 0.75 | Conservative |
| OMC Very Low | No recommendation from this meal |

#### What each strength means

| Strength | Behaviour |
|---|---|
| Strong | Direct and specific. May name amounts. Always gives more than one actionable option. |
| Moderate | Softer language, given as ranges, with more than one option. No alarming wording. |
| Conservative | Observations and gentle suggestions only. No restriction or correction advice. Explains that the meal was hard to measure. May suggest that a clearer photo would help. |

#### Examples

Strong (High confidence, clear shortfall). Today's protein is about 38 g with a range of 33 to 43 g, and the target is 60 g. The target is clearly not met.

You are likely well below your protein target today. For dinner you could add a bowl of dal, paneer, or an egg. Any one of these would close most of the gap.

Moderate (Medium confidence). A lunch of rice and chicken curry with a protein range of 28 to 42 g against a target of 35 g.

Protein looks close to your target today, and could be slightly below it. If you want to be sure, a serving of curd or dal with dinner would help.

Conservative (Low confidence, chicken inside biryani). The chicken count is a rough estimate and the meal OMC is 52.

This meal was hard to measure because the chicken is mixed into the rice, so we can't say much about your protein from it. You could add a protein food at your next meal, such as dal, curd or eggs, to be safe.

Very Low. No recommendation is made from the meal. The retake or manual entry prompt is shown.

#### Additional rules

1. No negative judgement on a partial meal. For a meal flagged as partial (coverage below 90 percent), the coach does not comment negatively on portion size or missing food groups. The missing food may be outside the photo.
2. No alarm from a range that crosses the target. The coach states that a target was exceeded or missed only when the whole range for the meal or day lies beyond it (Section 19.6).
3. No nutrient advice from a weak nutrient. A nutrient with confidence below 60 is not used for nutrient specific advice.
4. Pattern advice needs repetition. Advice about habits, such as repeated low protein, requires evidence across several meals, with total weight above a minimum (default 3 meals of Medium or better confidence).
5. Multiple options. Every recommendation gives more than one actionable option.
6. Planning weights. The Planning Engine receives OMC, the range and the partial flag for every meal. Meals enter aggregates with weight OMC divided by 100.
7. Health related caution. For clinical conditions, weight goals and eating disorders, HealthMate does not give directive advice from estimated values. Those cases are handled by the rules in the Business Rules and AI Coach documents, and this section only limits the strength further.

### 20.13 Dataset collection implications

The annotation policy of Section 19.10 is unchanged and is summarised here with the reasons that come from uncertainty modeling.

| Image type | Decision |
|---|---|
| Full tray images | Keep |
| Mostly visible tray images | Keep, with the cropped parts marked as ignore regions |
| Half tray images | Reject from training |

#### Why half tray images are rejected from training

1. The unseen half is unknowable. A model trained on it learns from labels that describe only the visible part of a meal, and it learns that a meal can look complete when it is not.
2. Labels are unreliable. Annotators cannot tell a cropped compartment from an empty one, so false negatives enter the data.
3. Confidence would be mis-trained. A model that sees many half trays labelled as complete learns to be confident on incomplete evidence. This is the opposite of what this section requires.
4. Calibration data would be distorted. The calibration checks in Section 20.11 depend on images whose true contents are known.
5. Compartment geometry and rim references, which volume and depth estimation need, are missing.
6. Production handling of partial trays is done by the coverage rules, not by training on them.

Half tray images are kept in the quarantined store for the image quality and coverage estimator models (Section 19.10).

#### Annotation fields added by this section

1. Visible mask for each food.
2. Hidden flag for each food that is partly or wholly hidden, and the annotator's estimate of the hidden fraction (none, under 25 percent, 25 to 50 percent, over 50 percent).
3. Tray coverage percentage and category.
4. Condition tags (lighting, blur, angle) for fitting the multipliers.

#### Weighed ground truth subset

The error models in this section need real measurements. HealthMate must collect a subset of trays where each component is weighed on a kitchen scale before photographing, with pieces counted. The default target is at least 300 trays covering each food type in Section 20.4, and at least 50 trays for each hard case in Section 20.3. This subset is used to set base errors, fit multipliers and check calibration. It is the only data that measures true weight, and it must be kept separate from user corrections, which are less exact.

### 20.14 Non negotiable rules

✅ HealthMate never presents exact values without uncertainty

✅ Every quantity estimate has an error range

✅ Every nutrition value is shown with a range and a confidence

✅ Confidence is displayed to users

✅ The displayed range is an 80 percent interval and is checked against corrections

✅ Range and confidence must agree

✅ Hidden food widens the range on the upper side

✅ High confidence (85 and above) is automated

✅ Medium confidence (60 to 84) asks for confirmation

✅ Low confidence (40 to 59) warns the user and requests verification, with retake offered

✅ Very Low confidence (below 40) requests a new image

✅ Multiple trays, severe blur, less than 50 percent of the tray visible, food not visible and very poor lighting always force a retake

✅ The user is not interrupted more than once per meal

✅ Overall Meal Confidence is built from detection, image quality, visibility, quantity, menu match and nutrition confidence

✅ A meal with tray coverage below 70 percent is never fully automatic

✅ User corrections are stored with their own uncertainty

✅ Uncertainty models and thresholds change only through review and a documented change to this specification

✅ Recommendations account for uncertainty

✅ A range that crosses a target never produces a strong or alarming recommendation

✅ Half tray images are rejected from detection training

✅ Weighed ground truth is collected to validate the error models

### 20.15 Configuration parameters for this section

| Parameter | Default |
|---|---|
| Quantity band boundaries | 85, 60, 40 |
| Meal band boundaries | 85, 60, 40 |
| Displayed range | 80 percent interval (1.28 sigma) |
| Interval score anchors (half width to score) | 0 to 100, 15 to 85, 30 to 60, 45 to 40, 60 to 0 |
| Relative uncertainty cap | 0.60 |
| Combined multiplier cap | 3.0 |
| Shared error term u_sys | 0.03 |
| User miscount allowance | 0.03 |
| Nutrient database uncertainty d_N | Calories 0.05, Protein 0.06, Carbs 0.05, Fat 0.12, Fiber 0.15, Micronutrients 0.25 |
| Hidden fraction upper range scaling | 1 + 2h, capped at 2 |
| Missing food allowance factor | 0.5 |
| OMC weights | Quantity 0.30, Detection 0.15, Visibility 0.15, Menu 0.15, Nutrition 0.15, Image 0.10 |
| Weakest link offset | 20 |
| h_eff cap | 0.5 |
| Display consistency cap slope | 1.3 |
| Interval half width retake limit | 45 percent of the estimate |
| Strong recommendation probability | 0.90 or 0.10 |
| Moderate recommendation probability | 0.75 or 0.25 |
| Calibration targets | Interval coverage 75 to 85 percent, ECE 5 points or less, bias within 5 percent |
| Weighed ground truth targets | 300 trays overall, 50 per hard case |

---

## Appendix A. Configuration Parameters

All of these are stored in configuration and are not hard coded.

| Parameter | Default |
|---|---|
| High confidence threshold | 85 |
| Medium confidence lower bound | 60 |
| Detection confidence weights | 0.60, 0.20, 0.10, 0.10 |
| Menu matching weights | 0.40, 0.25, 0.20, 0.15 |
| Nutrition confidence weights | 0.50, 0.30, 0.20 |
| Meal confidence mix (weighted average and minimum) | 0.7 and 0.3 |
| Main item calorie share for reject rule | 40 percent |
| Small item calorie share for no interruption | 5 percent |
| Unconfirmed meal commit period | 24 hours |
| Resolution minimum, reject | 720 px shorter side |
| Laplacian variance, reject | below 70 |
| Mean luminance, reject | below 60 or above 220 |
| Camera tilt, reject | above 40 degrees |
| Tray coverage, automatic | 90 percent and above |
| Tray coverage, warning | 70 to 89 percent |
| Tray coverage, ask to continue | 50 to 69 percent |
| Tray coverage, reject | below 50 percent |
| Coverage factor | 0.70 + 0.30 x (coverage minus 50) / 40 between 50 and 89 |
| Category B share of detection training | at most 30 percent |
| Compartment visibility, reject | two or more below 70 percent |
| Occlusion on main item, reject | above 25 percent |
| Rice shape factor | 0.75 |
| Overfill limit | 1.15 |
| Minimum users for a training label from corrections | 3 |
| Plausible meal calories | 150 to 2500 kcal |
| Maximum retake prompts per meal before manual entry | 2 |

## Appendix B. Summary of Decision Flow

1. User uploads a meal image.
2. Validate the image (Section 4). Reject means retake. Accept continues.
3. Detect foods and compute Cd.
4. Match to the menu and compute Cm.
5. Segment each food region.
6. Estimate quantity by the method in the matrix (Section 8) and compute Cq.
7. Compute item confidence Ci and meal confidence Cmeal.
8. Apply the band rules: 85 and above proceeds, 60 to 84 confirms, below 60 retakes.
9. Ask the roti count once if needed (Section 13), combined with the confirmation into one screen where possible.
10. Calculate nutrition (Section 15) and show the result with quantity confidence displayed.
11. Record any correction and feed it into the learning workflow (Section 6).
12. Pass the meal, ranges and confidence to health analysis, planning, recommendations and the AI Coach.

## Appendix C. Placeholder Values To Be Replaced From The HealthMate CSV

The following values in this document are starting defaults only. They must be replaced by data in the volume and planning CSV (food_id, density, portion_method and related fields) and must not be treated as final nutrition or physical data.

1. Cooked rice density of 0.80 g per ml, and range 0.70 to 0.90.
2. Dal density of 1.03 g per ml and gravy density of 1.00 to 1.05 g per ml.
3. Paneer cube weight of 10 to 15 g.
4. Chicken piece weight of 35 to 60 g, and chicken density of 1.05 g per ml.
5. Flatbread weights (roti 30 to 40 g, phulka 25 to 30 g, paratha 60 to 80 g, kulcha 70 to 90 g).
6. Typical piece counts per serving for hidden pieces.
7. Compartment geometry functions for each supported tray type.
