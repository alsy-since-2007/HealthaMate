# HealthMate Camera and Detection Rules

Version 1.0 draft. This document defines how HealthMate guides photo capture, validates photos, detects trays and foods, handles counting and decides what to do when detection is uncertain. It contains no code or model design.

## 1. Goals

The camera flow must produce a trustworthy tray reading with as little effort as possible, and it must never leave the student stuck. When a photo cannot be used, the user hears one specific reason and one clear next step, and manual entry is always available.

## 2. Pre-capture guidance

CD-01. Before scanning, the app shows five instructions: ensure the entire tray is visible, ensure all food is visible, good lighting, one tray only, avoid blur.

CD-02. The guidance screen can be dismissed. After the user has dismissed it three times it is shown only after a failed scan or when the user opens it from help. A small hint overlay (tray outline guide) stays on the camera view regardless.

CD-03. The camera view shows a tray frame guide so the user can align the tray. The guide does not enforce rules by itself; validation happens after capture.

CD-04. Live feedback is allowed while framing, for example "Move back, tray is cut off" or "Too dark", but the authoritative checks run on the captured photo.

## 3. Photo quality validation

Validation runs on every captured photo before any detection result is shown. Checks run in this order, and the first failing check produces the message. Each message names the problem and the fix.

Q-01. Blur. If the image is too blurry to read food boundaries, show "The photo is blurry. Hold steady and try again."

Q-02. Poor lighting. If the image is too dark, too bright or has heavy glare or shadows across the food, show "The lighting is poor. Move to a brighter spot and avoid shadows."

Q-03. Partial tray. If any edge of the tray is cut off, show "Part of the tray is cut off. Please capture the entire tray."

Q-04. Hand covering food. If a hand or fingers cover food, show "A hand is covering the food. Please move your hand away."

Q-05. Spoon blocking food. If a spoon, fork or other utensil hides food, show "A spoon is blocking the food. Please move it aside."

Q-06. Bottle blocking food. If a bottle, glass or other object hides food, show "An object is blocking the food. Please move it aside."

Q-07. Food not visible. If any compartment or food item is hidden or the tray is covered, show "Some food is not visible. Please make sure all food can be seen."

Q-08. No tray found. If no tray is found at all, show "We could not find a tray. Please point the camera at your tray."

Rules for validation: thresholds are configurable and tuned using real mess photos. When a check is borderline, the system may continue but marks the result as low confidence rather than rejecting. Rejection is for clear failures. Every rejection offers Retake and Enter manually.

## 4. Tray validation

### 4.1 Single tray

CD-05. Exactly one tray must be visible. The trayed visible must be complete, flat enough to read and mostly top-down. Strong angles are flagged as low confidence or trigger a hint to hold the phone above the tray.

### 4.2 Multiple trays

CD-06. If more than one tray is visible, even partially at the edge, processing stops completely. No food detection results or nutrition values are produced. The exact message is: "Multiple trays detected. Please capture only your tray."

CD-07. The user is offered Retake. The photo is not kept and no scan is counted as logged.

CD-08. Tray detection must distinguish the user's tray from background trays. If a neighbor's tray is partly visible far in the background and clearly out of focus or outside the table, the system should still treat it as multiple trays only when it covers a configurable share of the frame. This threshold is tuned to avoid false stops. When uncertain, stop and ask.

### 4.3 No food

CD-09. An empty tray shows "The tray looks empty. Do you want to log a meal manually?" and is not logged. In the food waste flow an empty tray is a valid after photo.

## 5. Food detection

### 5.1 Detected classes

The detection model outputs generic food classes such as Rice, Dal, Paneer, Chicken, Egg, Vegetable Curry, Salad, Raita, Papad, Roti, Tea and Coffee, plus other classes used in the database. A class maps to one or more food records through menu mapping.

### 5.2 Confidence handling

CD-10. Each detection has a confidence. Items at or above the high threshold are accepted. Items between the low and high thresholds are shown as "please confirm" with the top alternatives. Items below the low threshold are discarded from the result but, if the user taps "add missing food", they can add manually.

CD-11. Overlapping detections of the same item are merged. Two detections of the same class in separate compartments are kept as separate items.

CD-12. Items with very small area are ignored as garnish unless they belong to a class where small amounts matter (for example papad or pickle) and meet a minimum size.

CD-13. If detection finds nothing, the user sees "We could not recognize any food. Please retake or enter manually."

### 5.3 Menu mapping on detection

CD-14. After detection each class is mapped to today's menu for the current meal (see Business Rules section 7). Mapping outcomes are Menu Food, Special Food, Festival Food, Outside Food or Manual Entry. The scan never fails because a detected item is not on the menu.

CD-15. If the class matches several menu items, visual cues are used if confident (color, texture, ingredients visible); otherwise the user is asked once to choose.

CD-16. If a class has no menu match but a close database match exists (for example Fried Rice not on the menu), it is logged as Special Food with the database record. If no record exists, the class average is used at low confidence and the user is asked to confirm the name.

CD-17. Detection and mapping results are always shown on a confirmation screen before logging. The user can correct, add or remove items. Every correction is stored as feedback for model improvement when the user has consented.

## 6. Roti and count-based foods

CD-18. Roti, phulka, chapati, paratha, aloo paratha, kulcha and butter kulcha are count-based. Their quantity is never estimated visually in V1, because stacked or overlapping pieces make counting unreliable.

CD-19. When any count-based food is detected, the app asks once, for that food type: "We detected Roti. How many rotis are present?" with options 1, 2, 3, 4, 5+. Choosing 5+ opens a number entry.

CD-20. Never ask separately for each piece. One answer defines the count for that type. If several count-based types are detected (for example roti and paratha), show one screen with one question per type.

CD-21. If the user dismisses the question, the system uses the user's recent typical count for that type, or 2 if there is no history, marks it low confidence and shows it on the confirmation screen.

CD-22. If detection sees a visible count that disagrees strongly with the answer (for example the user says 1 but the image clearly shows a large stack), the system may show a single "Is this correct?" prompt. It must not ask more than once.

CD-23. Weight per piece comes from the food's default portion weight. Nutrition equals count times per-piece nutrition.

## 7. Quantity estimation by phase

Phase 1: use compartment-based and size-based heuristics with typical bowl or plate portions and the food's log unit (bowl, piece, slice, cup, spoon, plate). Present results in natural units with half-unit steps.

Phase 2: use segmentation to measure the visible area of each food and compare it with calibration for known trays.

Phase 3: use depth estimation and volume estimation, converting volume to weight with the food's density, then to nutrition. The default portion weight acts as a sanity check, and large disagreements lower confidence.

Count-based foods always remain count-based. At every phase, estimates outside a plausible range trigger a single confirmation.

## 8. Segmentation, depth and volume (future)

Segmentation: required to isolate each food region and handle mixed items on a tray. Depth: requires a depth cue from the device or a model-based estimate and must be calibrated for known tray geometry. Volume: derived from segmented area and depth; it must report uncertainty. These capabilities are phased in only after accuracy targets are met on real mess data. Until then, detection works without them.

## 9. Fallback behavior

F-01. Poor photo: reject with a specific reason, allow retake or manual entry.

F-02. Low detection confidence: ask the user to confirm or choose from alternatives, once per item.

F-03. Unknown food: fall back to Special Food, Festival Food, Outside Food or Manual Entry.

F-04. Menu missing: use class averages, mark low confidence, let the user log.

F-05. Model or network failure: save the photo locally if the user permits, show "We couldn't process this right now. You can enter your meal manually or try again", and queue the scan to process later. The user is never blocked.

F-06. Repeated failures (three in a row): suggest manual entry and show a short tip, without blaming the user.

## 10. Food waste photo pairing

CD-24. The before photo and after photo each go through quality validation and the single tray rule. The after photo is matched with the before photo by user, time (within 90 minutes) and tray appearance. If the match is uncertain, the user is asked "Is this the same meal?".

CD-25. For the after photo, a partly eaten tray is valid. Remaining food is estimated per item as a share of the before quantity. Empty tray means fully consumed. Count-based foods ask the remaining count once.

## 11. Privacy rules for photos

CD-26. Photos are used only for processing and, with consent, for model improvement. By default, photos are deleted after processing, except a before photo pending its after photo.

CD-27. Faces and background people should not be stored. If a face is detected, it is blurred or the photo is discarded after processing.

CD-28. Photos are transmitted securely and are never shared with the mess or other users.

## 12. Accessibility and usability

Messages are short and use plain language. The retake button is always prominent. Voice prompts or screen reader labels are available. The camera works in common mess lighting conditions, and the app suggests the flashlight when it is dark.

## 13. Metrics

Track: scan success rate, rejection rate by reason, multi-tray stops and false stops, per-class detection accuracy, menu mapping accuracy, correction rate per item, roti count correction rate, fallback usage rate, and time to confirm. Reviews of false multi-tray stops and false rejections are done regularly to tune thresholds.

## 14. Acceptance criteria

A blurry photo returns the blur message and does not produce nutrition. A photo with two trays returns exactly the multi-tray message and produces no results. A photo with a hand over food returns the hand message. Roti detected leads to exactly one count question with options 1, 2, 3, 4, 5+. Paratha and roti together lead to one screen with two questions. A detected food missing from the menu is logged under a fallback mode and never errors. An empty detection result offers retake or manual entry.
