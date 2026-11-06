# HealthMate Missing Rules and Final Enhancements

Document ID: HM-SPEC-ADD
Status: Official addendum to the HealthMate specifications
Applies to: Favorite food intelligence, user autonomy, confidence display, annotation, component based food rules, mixed foods, quantity method priority, learning loops, confidence aware recommendations

---

## 0. About This Document

### 0.1 Purpose

This document is an addendum. It contains only rules that are not yet formally documented in the existing HealthMate specifications:

1. Product Requirements Document
2. Business Rules
3. AI Coach Specification
4. Planning Engine Specification
5. Future Menu Intelligence
6. Camera and Detection Rules
7. Edge Cases and Exception Handling
8. Detection Confidence and Quantity Estimation Rules

It does not rewrite or regenerate any of them. Where it needs to refer to an existing rule, it cites the document and does not copy the rule. References to Section numbers without a document name refer to HealthMate_Detection_Confidence_And_Quantity_Estimation_Rules.md, abbreviated below as the Quantity Rules.

### 0.2 Precedence

1. This document adds rules. It does not change existing rules.
2. If a rule here appears to conflict with an existing specification, the existing specification controls, and the conflict is logged as a documentation defect for the owners to resolve. Nothing in this document silently overrides another document.
3. Where this document says that a rule is safety related (Sections 2 and 12), no configuration, experiment or feature flag may weaken it.

### 0.3 Terms used

| Term | Meaning |
|---|---|
| Component | One separately estimated part of a dish, for example chicken pieces or the gravy |
| Solids | The countable pieces in a dish (paneer cubes, chicken pieces, koftas, pakoras) |
| Gravy | The liquid or semi liquid part of a dish, including curry, kadhi and malai gravy |
| Confidence bands | High 85 and above, Medium 60 to 84, Low 40 to 59, Very Low below 40 (Quantity Rules, Section 20) |
| OMC | Overall Meal Confidence (Quantity Rules, Section 20.7) |
| Hard restriction | A restriction the user declared (allergy, medical diet, dietary identity) that the system never recommends against |
| Soft suggestion | Advice based on goals and preferences that the user may freely decline |

### 0.4 Values that are defaults

Numbers in this document are starting defaults, kept in configuration. Densities, piece weights and typical piece counts are placeholders and must come from the HealthMate volume and planning CSV (food_id, density, portion_method and related columns). The CSV always wins.

---

## 1. Favorite Food Intelligence

### 1.1 Purpose

Students eat better when a plan includes foods they enjoy. A plan that ignores preference is ignored by the student. HealthMate therefore uses favorite foods as an input to planning and recommendations. Favorites make a plan more livable. They never override safety, restrictions or goals.

### 1.2 Inputs

| Input | Source | Notes |
|---|---|---|
| Favorite foods | User declared list, plus suggested favorites (1.3) | Dish level (Paneer Butter Masala), ingredient level (paneer) or category level (dosa) |
| Goals | User profile | Weight, protein, calorie or general health goals |
| Tomorrow's menu | Future Menu Intelligence | Used only if the menu is published and current |
| Current calories | Today's meal totals | With range and confidence (Quantity Rules, Section 20) |
| Current protein | Today's meal totals | With range and confidence |
| Hard restrictions | User profile | Always checked first |
| Planning events | Planning Engine | Events such as fasting day or exam day take precedence (1.8) |
| Hydration and sleep | Existing tracking | Used as context when present |

### 1.3 Declared and suggested favorites

1. Declared favorites are chosen by the user. They carry full weight.
2. Suggested favorites are foods the user logs often or never corrects away. HealthMate may propose them once ("Do you want to add dosa to your favorites?"). A suggested favorite counts only after the user accepts. Unaccepted suggestions carry no weight.
3. The user can add, remove and reorder favorites at any time. Removal is immediate and permanent unless the user adds the food again.
4. The default limit is 15 favorites. The limit is configuration.
5. A favorite that conflicts with a hard restriction is stored but never recommended, and the user is told why once.

### 1.4 Matching favorites to the menu

Matching is done at three levels, with decreasing strength:

| Level | Example | Match strength |
|---|---|---|
| Dish | Favorite Paneer Butter Masala, menu has Paneer Butter Masala | 1.0 |
| Ingredient or main component | Favorite paneer, menu has Kadai Paneer | 0.7 |
| Category | Favorite dosa, menu has Rava Dosa or Masala Dosa | 0.6 |

The match uses the menu item identity from Future Menu Intelligence. If the menu has not been published, or the item was marked uncertain, no favorite based plan is made for that item.

### 1.5 Core planning behaviour

When tomorrow's menu contains a favorite, HealthMate may use it to shape today's advice. The aim is to help the student enjoy the favorite without feeling that the day was spent on avoidance.

Rules:

1. Plan with, not against, the favorite. The advice is to enjoy it tomorrow. It is never to skip it.
2. Rebalance gently. If today's calories are running ahead of the goal, today's advice may suggest lighter choices today, so that tomorrow's favorite fits. The adjustment is bounded (1.6).
3. Shift protein forward when sensible. If tomorrow's favorite is a good protein source (paneer, chicken, dal) and today's protein shortfall is small, advice may say the target can be reached tomorrow. If today's shortfall is large, advice must not defer it (1.6).
4. Always give options. Every favorite based recommendation includes more than one actionable option.
5. Confidence decides strength. The strength of the advice follows Section 12. Low confidence days receive no calorie reduction advice at all.
6. The user keeps authority. A declined suggestion is accepted without comment (Section 2).

### 1.6 Bounds and safeguards

These bounds protect students from using favorites as a reason for harmful restriction.

| Rule | Default |
|---|---|
| Maximum calorie reduction suggested today to make room for a favorite tomorrow | 10 percent of today's calorie target, and never below the minimum calorie floor defined in the Business Rules |
| Maximum share of a protein target deferred to tomorrow | 20 percent of today's protein target |
| Deferral not allowed when | Today's protein shortfall is confidently above 30 percent of the target, or the user is flagged for low intake |
| Minimum confidence for any calorie reduction advice | Day confidence of 60 or more (Medium or better), and a probability of 0.75 or more that today is truly ahead of target (Quantity Rules, Section 20.12) |
| Skipping a meal | Never recommended |
| Compounding | A reduction suggested today is not carried over to a second day. The adjustment is not repeated for the same favorite |
| Frequency | At most one favorite based plan note per day. No repeats of the same note after it is dismissed |

Language rules:

1. The words earn, cheat, deserve, guilt, sin, reward for restraint, and punishment are not used.
2. The favorite is never described as bad. Advice talks about balance across the day and the week.
3. Calorie numbers are shown with their range, not as exact figures.

Wellbeing guard. If the user shows signals defined in the Business Rules and AI Coach Specification as signs of unhealthy restriction, favorite based calorie reduction advice is switched off for that user. Favorites are then used only to suggest enjoyable, adequate meals.

### 1.7 Ranking recommendations with favorites

When HealthMate chooses between menu items to recommend, each candidate gets a score:

score = 0.45 x goal fit + 0.30 x preference + 0.15 x timing and budget fit + 0.10 x variety

where preference comes from the match strength of Section 1.4 and a favorite boost. Two limits apply:

1. A candidate with goal fit below 0.30 is not recommended only because it is a favorite.
2. A hard restriction removes a candidate entirely, before scoring.

The weights are configuration values and are reviewed using recommendation outcomes (Section 11).

### 1.8 Interaction with planning events

Planning Engine events (for example fasting day, party day, exam day, travel day, skip breakfast, gym day, outside food) take precedence. Favorite intelligence never overrides event handling. In particular:

1. On a fasting day, no calorie reduction advice is given for a favorite.
2. On a party day or outside food day, the plan note may mention the favorite but does not ask the student to make up calories.
3. On an exam day, advice favors steady energy and easy choices, and a favorite may be mentioned as something to look forward to.
4. Events not listed here follow the Planning Engine Specification.

### 1.9 Examples

Example 1. A favorite with room in the day.

User favorites: Paneer, Dosa, Chicken Curry. Tomorrow's lunch: Paneer Butter Masala. Today the student is slightly ahead on calories (High confidence), protein is on track.

Coach: Paneer butter masala is on tomorrow's menu, and you like paneer. A lighter dinner tonight would leave plenty of room for it. You could have dal with one roti, or a vegetable soup with curd. Paneer tomorrow will also give you a good protein boost.

Why this is allowed: confidence is High, the reduction is small, the favorite is matched at dish level, options are given.

Example 2. A protein shift, within limits.

Same menu. Today protein is a little under target, the shortfall is small and confident.

Coach: You are a little short on protein today, and tomorrow's paneer butter masala can cover most of it. If you want to close the gap tonight as well, a bowl of dal or a glass of milk would do it.

Example 3. A large shortfall is not deferred.

Same menu. Today protein is far below target (High confidence).

Coach: Protein is low today, so it is worth adding some before bed. A boiled egg, curd or a bowl of dal would help. Tomorrow's paneer butter masala will be a nice addition as well.

The coach does not say that paneer tomorrow will fix it.

Example 4. Dosa, calories near the ceiling.

Favorite: Dosa. Tomorrow's breakfast: Masala Dosa. Today the student is near the calorie target at dinner, Medium confidence.

Coach: Masala dosa is on tomorrow's breakfast, which is one of your favorites. For tonight, a lighter dinner of dal and vegetables could keep the day balanced. If you prefer to eat as usual, tomorrow's breakfast can still work with a smaller serving of rice at lunch.

Medium confidence, so wording is moderate and no strong reduction is asked.

Example 5. Already over target, favorite coming up.

Favorite: Chicken Curry. Tomorrow: Chicken Curry for dinner. Today the student is well over the calorie target (High confidence).

Coach: Chicken curry is on tomorrow's menu. You can still enjoy it. A good approach is to keep rice moderate and add a salad or dal alongside it. For the rest of today, nothing needs to change.

The coach does not ask the student to cut more today. A single day over target is not corrected with restriction.

Example 6. Low confidence day.

The tray photo was partial and OMC is 52.

Coach: Chicken curry is coming up tomorrow, which should be a good protein meal. Today's meal was hard to measure, so we won't suggest any changes based on it.

Low confidence leads to no calorie reduction advice.

Example 7. Favorite not on the menu.

Favorite: Paneer. This week's menu has no paneer dish.

Coach: There is no paneer dish this week. Dal and eggs are good protein options on the menu if you want something similar.

HealthMate does not invent menu items.

Example 8. Favorite conflicts with a restriction.

Favorite: Paneer. The user has declared a dairy allergy.

HealthMate does not recommend paneer. If the user asks why a favorite is never suggested, the answer is that it conflicts with the declared restriction.

### 1.10 Logging and learning

For each favorite based recommendation, record the favorite, the menu item, the strength, whether the student followed, ignored or overrode it, and the outcome in the next day's totals. These records feed Section 11. They are used to tune weights, never to push the student harder.

---

## 2. User Autonomy and Override Rules

### 2.1 Principle

HealthMate recommendations are advisory. The user has final authority over what they eat, what they log, and which advice they follow. The system's job is to inform, not to control.

There is one boundary on this principle. Autonomy is the user's right to choose and to be recorded accurately. It is not a right to have the system author a plan that is unsafe. The coach will not write a plan below the safety limits in Section 2.6, but it will always log what the student actually ate.

### 2.2 User override rules

When the coach recommends against something and the user chooses it anyway, for example:

Coach: Consider skipping the jalebi.

User: I want jalebi.

HealthMate must:

1. Accept. The decision is accepted without argument, judgement or a request for justification.
2. Log the event. Record the recommendation, the user's choice, the time, and the food.
3. Recalculate. Add the food to the meal or day, update calories and nutrients with their ranges, and recompute daily confidence.
4. Update recommendations. Rebalance the rest of the day or week in a gentle way, within the bounds in Section 1.6. A single choice does not trigger a correction on later days.
5. Respond neutrally. Example response: Got it. Enjoy it. I've added it to today, and here are two light options for dinner if you want them.

Further override rules:

| Situation | Rule |
|---|---|
| The user declines a suggestion | The suggestion is dropped. It is not repeated the same day. The same suggestion may reappear later only if circumstances change, and never more than once per week for the same food |
| The user overrides a restriction based warning | The warning is shown once, the user's choice is logged and accepted (2.5) |
| The user turns a feature off (for example favorite based notes) | The feature stays off until the user turns it on |
| The user edits a plan | The edit replaces the system plan completely |
| The user corrects a detected value | The correction replaces the system value (Quantity Rules, Section 5.4) |
| The user ignores a recommendation | No follow up. Ignoring is a valid choice |

### 2.3 Coach override rules

These rules limit what the coach may do when the user's choice differs from its advice.

The coach may:

1. Suggest alternatives and explain trade-offs in neutral terms.
2. Mention the effect of a choice on the day's totals, with ranges.
3. Remind the user once about something the user may have forgotten, for example hydration or a missed meal.
4. Show a safety notice for a declared allergy or restriction (2.5).

The coach may not:

1. Refuse to log a food.
2. Hide, delay or alter a logged food or its nutrition.
3. Repeat a declined suggestion in the same day.
4. Use shaming, guilt or fear language.
5. Escalate. Declined advice is never followed by stronger advice.
6. Withhold other features or content because the user declined advice.
7. Treat an override as an error to be corrected later. An override is a normal event.

### 2.4 Recommendation boundaries

HealthMate may recommend:

1. Foods from the available menu, portion adjustments, meal timing, pairing foods.
2. Hydration, sleep habits, light activity suggestions consistent with the Planning Engine.
3. General healthy eating guidance based on the user's goals.

HealthMate may not:

1. Diagnose, treat or claim to treat any condition.
2. Recommend medications or supplements, or suggest changing medication.
3. Recommend skipping meals, extreme restriction, or purging.
4. Give weight change targets faster than the safe limits in the Business Rules.
5. Recommend any food that conflicts with a hard restriction.
6. Present estimates as exact (Quantity Rules, Section 20).

### 2.5 Medical warning behaviour

Warnings exist to inform, not to block. Each warning has a type:

| Type | Trigger | Behaviour |
|---|---|---|
| Notice | A food relates to a declared condition (for example high sugar for a user who declared diabetes) | Neutral one line note. Shown once per food per day. Dismissible. |
| Caution | A food is likely to conflict with a declared medical diet | A short caution with an alternative. Shown once per food per day. User can proceed. |
| Safety alert | A food or ingredient matches a declared allergy | A clear alert shown before logging is finalised, with the matched ingredient. User can still log what they actually ate. |
| Wellbeing check | Patterns such as repeated very low intake, or signals of unhealthy restriction | A supportive message suggesting a conversation with a health professional or campus health service. No numeric advice. Coaching about weight loss pauses. |

Rules for all warnings:

1. A warning never blocks logging, never changes the nutrition values, and never changes the logged food.
2. A warning never contains a diagnosis, a prognosis or a treatment instruction. It may say that a professional can advise.
3. A warning is shown once per food per day. A dismissed warning is not repeated that day.
4. A warning is based only on conditions or allergies the user declared. HealthMate does not infer a medical condition from eating data and does not tell the user that it suspects one.
5. The language is calm and factual.
6. For a Safety alert, the system also records that the alert was shown, so it can be audited.
7. Clinical conditions beyond the above are handled by the Business Rules and Edge Cases documents. This section defines only how warnings behave toward the user's autonomy.

Example, Notice:

You've logged jalebi. It is high in sugar. Since you've told us you're managing diabetes, you might want to plan the rest of the day around it.

Example, Safety alert:

This dish may contain peanuts, which you listed as an allergy. If you ate it, we will log it. Please take care.

### 2.6 Hard restrictions, soft suggestions and safety limits

HealthMate separates three kinds of constraints. They differ in who owns them and how the system treats them.

| Kind | Owner | Examples | System behaviour | User can change |
|---|---|---|---|---|
| Safety limits | System | Minimum calorie floor, no meal skipping advice, no extreme restriction, no diagnosis | Always enforced on what the system recommends. Never overridden by user goals | No. The user can still log any food they ate |
| Hard restrictions | User declared | Allergies, medical diets, vegetarian, Jain, religious restrictions | Never recommended against. Candidates removed before scoring | Yes, by the user only |
| Soft suggestions | System and goals | Reduce calories, increase protein, limit sweets, favorite based planning, timing | Advisory. May be declined, ignored or turned off | Yes |

Examples:

1. Suggesting a lighter dinner is a soft suggestion. The user may decline.
2. Never recommending paneer to a user with a declared dairy allergy is a hard restriction.
3. Refusing to write a plan under the calorie floor is a safety limit. If a user sets a goal below it, the system explains that it cannot coach to that level, suggests a safe level or a professional, and continues to track and log normally.

---

## 3. User-Facing Confidence Display

### 3.1 Principle

HealthMate shows how sure it is. Confidence is part of the result, not a hidden score. The display must be honest, quick to read, and not overwhelming.

### 3.2 What is displayed

| Confidence | Meaning | Where shown |
|---|---|---|
| Food Detection Confidence (Cd) | How sure the system is that a food exists and its class | Detail view for each item |
| Menu Match Confidence (Cm) | How sure it is the food is the specific menu item | Detail view for each item |
| Quantity Estimation Confidence (Cq) | How sure it is of the amount | Always shown for each item as part of the item confidence, with its own line in the detail view |
| Nutrition Confidence (Cn) | How sure it is of the nutrition values for the item and for each nutrient | Beside each nutrient value |
| Overall Meal Confidence (OMC) | How reliable the whole meal result is | Top of the meal result |

The percentage next to each food on the meal card is the item confidence, which is the lowest of its detection, menu match and quantity scores. Tapping the item opens the detail view that shows the three scores separately and the reason for any low one.

Example meal result:

Overall meal confidence: 88%

Rice: 95%

Dal: 91%

Paneer: 88%

Calories: 812 kcal. Confidence: 87%. Expected range: 760 to 870 kcal.

In production, values are rounded as in Quantity Rules Section 19.8, so 812 kcal shows as 810 kcal. The example keeps the unrounded value to show the format.

### 3.3 Thresholds and labels

The bands are those of Quantity Rules Section 20.6. Labels are fixed so that the same words mean the same thing everywhere.

| Band | Range | Label | Icon shape |
|---|---|---|---|
| High | 85 and above | Accurate estimate | Filled circle with a check |
| Medium | 60 to 84 | Approximate, tap to adjust | Three quarter circle |
| Low | 40 to 59 | Rough estimate, please check | Half circle with an exclamation mark |
| Very Low | Below 40 | Could not be estimated reliably | Empty ring with a cross |
| User entered | Not applicable | You entered this | Person icon |

Boundaries are inclusive at the lower end, and scores are rounded to whole numbers before banding.

### 3.4 Color coding

| Band | Color | Use |
|---|---|---|
| High | Green | Confidence chip, small indicator next to values |
| Medium | Amber | Confidence chip, small indicator |
| Low | Orange | Chip, caution banner |
| Very Low | Red | Chip, retake message |
| User entered | Blue | Chip |
| Not analysed or unavailable | Grey | Placeholder |

Rules:

1. Color is never the only signal. Every color is paired with an icon shape and a text label (3.3), so that the display works for color blind users and in grayscale.
2. Text and indicator colors must meet at least a 4.5 to 1 contrast ratio against their background in both light and dark themes.
3. The same colors and shapes are used across the app: meal card, history, daily total, and coach messages.
4. Red is reserved for Very Low and for safety alerts. It is not used for ordinary warnings.

### 3.5 UI behaviour

1. Meal result layout. Overall meal confidence and its label at the top. Then calories, protein, carbs and fat, each with value, confidence and range. Then the item list with a confidence chip for each item. Warnings and banners (for example tray coverage) appear above the values they affect.
2. Progressive disclosure. The default view shows the overall confidence, the nutrient values with ranges, and one chip per item. Component scores, reasons and ranges for individual items appear on tap.
3. Reasons in plain words. A Low or Very Low item shows one short reason, for example Part of the rice is under the dal, or Some paneer pieces may be hidden in the gravy.
4. Edit access. Any item can be tapped to edit. Editing changes its chip to You entered this and updates totals and ranges immediately.
5. Quantity confidence is always shown (Quantity Rules, Section 18). It is never hidden for High items.
6. No raw model scores. The user never sees raw detector outputs.
7. Stable display. Values do not flicker. The result is shown once complete. If a correction changes the result, the update is animated minimally and the old value is not kept on screen.
8. Range display follows Quantity Rules Section 20.10. Asymmetric ranges are shown in range form. A displayed range always contains the displayed value.
9. Confidence and range must agree. A wide range is never shown with a high confidence (Quantity Rules, Section 20.10).
10. History and daily view. Past meals carry a small confidence indicator. Daily totals show a range and a daily confidence built from the meals.
11. Very Low. No values are shown. The retake message and tips are shown (Quantity Rules, Section 3.3).
12. Accessibility. Each chip has a screen reader text, for example Rice, estimated 95 percent confidence, accurate estimate. Text sizes follow system settings.
13. Language. Labels are translated with the same fixed meaning in every language the product supports.

### 3.6 Display recommendations

1. Prefer labels over numbers when space is tight. Show the number on tap.
2. Never use words such as exact, precise or guaranteed.
3. Use about for Medium values and show the range first for Low values.
4. Do not show confidence for items under 5 percent of calories on the main card. They appear in the detail view.
5. When the user has corrected a value, show You entered this and do not show a percentage.
6. Explain once. The first time a student sees confidence, a short explanation card says what it means and how to adjust a value. It is not repeated.

---

## 4. Annotation Guidelines

### 4.1 Purpose and audience

This is the official specification for dataset contributors who annotate HealthMate tray images. Consistent annotation is what makes the detection, segmentation, depth and quantity models reliable. These rules extend Quantity Rules Sections 19.10 and 20.13 and the Camera and Detection Rules. The master list of detection classes is in the Camera and Detection Rules. The detector identifies generic classes only (for example rice, dal, gravy, paneer, chicken, kofta, pakora, egg, roti, paratha, kulcha), not exact dishes. Exact dishes come from menu matching and are not labelled by annotators except in the dish attribute described below.

### 4.2 Before annotating an image

1. Check the tray category. Annotate only Category A (entire tray visible, coverage 90 to 100 percent) and Category B (mostly visible, 70 to 89 percent). Category C (below 70 percent) and Category D (unusable) are not annotated for detection training and are routed to the quarantine store (Quantity Rules, Section 19.10).
2. Check that there is exactly one tray. Images with several trays are Category D.
3. Check image quality. Severe blur, very poor lighting or an image where food is not visible is Category D.
4. Record the tray coverage percentage and category.

### 4.3 What is annotated

| Item | Annotation type |
|---|---|
| Tray outline | Polygon |
| Compartments | One polygon per compartment, with an identifier |
| Volume foods (rice, dal, gravy) | Instance segmentation polygon of the visible food |
| Counted foods (paneer, chicken, kofta, pakora, egg) | One bounding box and one mask per piece, plus the region of gravy |
| Flatbreads (roti, paratha, kulcha) | One box around the visible stack or each separate item (4.6) |
| Cutlery, hands, napkins | Not annotated as food. Annotated as occluders where they cover food |

### 4.4 Bounding box rules

1. Boxes are tight around the visible extent of the food, with no more than 2 pixels of margin at the working resolution.
2. A box includes the entire visible part of the item and excludes the tray rim, compartment walls and cutlery.
3. One box per piece for counted foods. Touching pieces get separate boxes. A box is never drawn around a cluster of pieces unless the pieces cannot be separated by eye. In that case, draw one box, mark it as cluster, and enter the estimated visible count.
4. One region per volume food. Rice, dal and gravy are annotated as polygons, not only as boxes, because their area drives volume.
5. A box that touches the image edge is marked truncated.
6. Do not annotate a piece that is less than 25 percent visible unless its class is clearly identifiable. If it is annotated, mark it low visibility.
7. Class is the generic class of what the item is, not what the dish is called. A paneer cube in paneer butter masala is paneer. The gravy around it is gravy.
8. Box quality target: agreement of at least 0.85 intersection over union with the reviewer for volume foods, and 0.80 for small pieces.

### 4.5 Food separation rules

The core rule: annotate each component separately.

1. Solids and their sauce are separate. Chicken pieces are chicken. The curry around them is gravy. Paneer cubes are paneer. The sauce is gravy. Pakora pieces are pakora. The liquid kadhi is gravy. Koftas are kofta. The malai sauce is gravy.
2. A visible pixel belongs to exactly one item. Pieces sit on top of the gravy, so the gravy polygon is drawn around the pieces and excludes the pixels they occupy. The volume of the pieces and of the gravy under them is calculated by the system (Quantity Rules, Section 10.3), not by the annotator.
3. Separate compartments are separate. Rice in one compartment and dal in another are never joined, even if they touch at the wall.
4. Adjacent foods in the same compartment are separate along the visible boundary. Draw the boundary where the colors and textures change.
5. Do not combine different classes in one polygon. A mixed zone is marked with an attribute (Section 9), not by creating a new class.
6. Subtypes are recorded as attributes, for example the dish attribute (paneer butter masala, kadai paneer) and the roti subtype (roti, phulka). They do not change the class.

### 4.6 Flatbreads

1. A single separate flatbread is annotated with one box.
2. A stack or overlapping set is annotated with one box around the visible stack, marked stack, and the annotator enters the visible count estimate if it can be seen. This estimate is used only for evaluation. The system's count comes from the user (Quantity Rules, Section 13).
3. A folded paratha is annotated as one item.

### 4.7 Mixed foods

Mixed food annotation is defined in Section 9. In summary, each component is annotated separately, the blended area is flagged with the mixed zone attribute, and a mix ratio bucket is recorded.

### 4.8 Overlapping foods

1. Layering. The item on top owns the overlapping pixels. The item underneath is annotated only where it is visible.
2. Record the occluder. The item underneath gets the attribute occluded by, with the class of the item on top.
3. Record the hidden fraction as a bucket: none, under 25 percent, 25 to 50 percent, over 50 percent. This is the annotator's visual estimate, not a measurement.
4. Do not draw the hidden part. Annotators never guess the shape of food they cannot see. Hidden amount is estimated by the system.
5. Items hidden in a food (paneer under gravy, chicken under rice) are not drawn. The annotator sets the hidden fraction on the container item and adds a note on the likely presence of hidden pieces if the menu indicates it.

### 4.9 Partial visibility

1. Annotate only what is visible. Never extend a polygon past the edge of the image or under an object.
2. Frame cropping. An item cut off by the image edge is marked truncated, with the visible fraction as a bucket (over 75 percent, 50 to 75, under 50).
3. Object occlusion. An item partly covered by a hand, spoon or napkin is marked occluded, with the covering object.
4. Glare. Annotate the outline of the food through glare. If the outline cannot be seen, mark the area as uncertain.
5. Items less than 25 percent visible follow the rule in 4.4 item 6.

### 4.10 Tray visibility

1. Annotate the tray outline using the fitted full outline. If part of the tray is out of the frame, draw the visible outline and mark the rest as outside frame.
2. Annotate every visible compartment. Mark each compartment's visible fraction as a bucket (over 90 percent, 70 to 90, under 70).
3. Coverage percentage is computed from these labels using the formula in Quantity Rules Section 19.2, and is checked by the reviewer.
4. The category (A, B, C or D) follows the coverage percentage and the image checks. Category B images carry ignore regions for the cropped parts, so that the model is not trained that cropped compartments are empty.

### 4.11 Uncertain cases

1. When unsure of the class, mark the item uncertain and add a short note. Do not guess.
2. When unsure whether something is food, do not annotate it, and flag the image for review.
3. Foods that are not in the class list are annotated as other food with a free text subtype, and the image is flagged so that the class list can be extended.
4. Outside foods (not from the mess tray) are annotated with the outside food attribute (Quantity Rules, Section 16.8).

### 4.12 Examples

| Situation | Correct annotation |
|---|---|
| Paneer butter masala in one compartment, six cubes visible, two cubes partly under the gravy | Six paneer boxes with masks. Two more paneer boxes marked partially submerged. One gravy polygon around the cubes, excluding their pixels. Hidden fraction bucket for the dish, under 25 percent |
| Chicken curry, four pieces visible, one piece mostly under the curry | Four chicken boxes. One chicken box for the visible part of the fifth piece, marked low visibility. One gravy polygon excluding the pieces |
| Rice and dal in separate compartments, a little dal spilled onto the rice | Rice polygon, dal polygon, spill region marked mixed zone on the rice boundary |
| Dal poured over rice | Dal polygon for the visible dal. Rice polygon for the visible rice. Rice marked occluded by dal with a hidden fraction bucket. Boundary pixels marked mixed zone |
| Kadhi with pakora | Pakora box and mask for each visible piece. One gravy polygon for the kadhi surface around them |
| Malai kofta | One kofta box and mask per visible kofta. One gravy polygon for the malai sauce |
| Three rotis in a stack | One box around the stack, marked stack, visible count estimate 3 if visible |
| Left compartment cut off by the image edge | Visible food annotated, truncated marked, cropped region marked as ignore region, image is Category B |
| Two trays in the image | Category D. Not annotated |
| Half the tray visible | Category C. Not annotated for detection training |

### 4.13 Quality control

1. Every image is annotated by one contributor and reviewed by a second. A sample of at least 10 percent is annotated by two contributors independently.
2. Agreement targets: class agreement of at least 0.90 (Cohen's kappa), intersection over union of at least 0.85 for volume foods, count agreement within one piece in at least 90 percent of tray images.
3. Disagreements go to a senior reviewer. The decision is recorded and added to the guideline examples.
4. Contributors pass a training test before annotating real data and are re-tested when this guideline changes.
5. This guideline has a version. Every image stores the guideline version used.
6. Images with faces or personal information are removed or cropped before annotation (Quantity Rules, Section 6.4).

---

## 5. Chicken and Gravy Rules

### 5.1 Classification

| Visible thing | Class | Reason |
|---|---|---|
| Chicken pieces | Chicken | Countable solids. Quantity comes from count and piece weight |
| Chicken gravy | Gravy | A liquid medium. Quantity comes from volume |

Chicken curry is therefore never estimated as one block. It is two components with two methods and two nutrition rows (or one dish row in whole mode, see 5.5).

### 5.2 Quantity estimation strategy

Chicken pieces:

1. Count visible pieces with instance segmentation (Quantity Rules, Section 12). A piece more than 50 percent hidden counts as 0.5.
2. Add estimated hidden pieces (5.3).
3. Assign each piece a size class (small, medium, large) from its footprint relative to the compartment scale.
4. Weight of pieces as served = total count x average piece weight for the size class, from the CSV.
5. Edible weight = weight as served x edible fraction. Bone in dishes must have an edible fraction in the CSV. If the nutrition row is defined on bone in weight, the edible fraction is not applied. The row definition decides. Mixing the two is not allowed.

Chicken gravy:

1. Estimate the total liquid in the compartment from the liquid level and compartment geometry (Quantity Rules, Section 10).
2. Subtract the volume of the pieces that sit in the liquid. Volume of a piece = piece weight divided by chicken density (CSV, placeholder 1.05 g per ml). The pieces' submerged share defaults to 0.5 unless a depth cue shows otherwise (Section 10.3).
3. The remainder is the gravy volume. Convert it to weight with the gravy density from the CSV.

### 5.3 Hidden pieces

The same rule is used for chicken, paneer, kofta and pakora, and is defined here once.

N_total = N_visible + N_hidden

N_hidden = lambda x max(0, N_expected minus N_visible)

N_expected = N_standard x (V_dish divided by V_standard)

where N_standard and V_standard are the typical piece count and dish volume for a standard serving of this menu item at this mess (from the CSV), and V_dish is the estimated total volume of this serving. Scaling by volume means a small scoop is not assumed to hold a full serving of pieces.

lambda depends on how much the gravy hides:

| Gravy | lambda |
|---|---|
| Clear or thin, pieces mostly visible | 0.2 |
| Translucent or medium depth | 0.4 |
| Opaque or deep | 0.7 |

Rules:

1. If N_visible is at least N_expected, no hidden pieces are added.
2. The hidden count is shown to the user only as part of the total, with its uncertainty included in the range (the hidden fraction extension in Quantity Rules, Section 20.5).
3. Hidden pieces are never added when the compartment is clearly under filled or when the dish is known to have few pieces.
4. If N_hidden is more than 30 percent of N_total, the item is flagged hidden pieces and a confirmation may be requested (Quantity Rules, Section 16.2).

### 5.4 Volume estimation strategy

1. The chicken region is measured by count, not by area and depth. Its volume is computed from weight and density only for subtraction from the gravy.
2. The gravy region is measured as a volume (Quantity Rules, Section 10). Glare caps its Cq at 70.
3. The compartment geometry function is used so that sloped walls are handled correctly.
4. Gravy volume can never be negative. If the subtraction gives a very small or negative value, the system treats the gravy as present but unmeasured, sets its Cq to Low, and flags the item.

### 5.5 Nutritional strategy

1. Components are calculated separately in split mode. Chicken nutrition uses the chicken row on edible weight. Gravy nutrition uses the gravy row for this dish on gravy weight.
2. Row definitions prevent double counting. The chicken row represents the cooked pieces as served, including the sauce that clings to them, and excludes free gravy. The gravy row represents the free gravy, excluding the pieces.
3. Whole mode. If the CSV defines nutrition only for the whole dish per 100 g, the dish weight (pieces plus gravy) is used with the dish row, and the split is used only for quantity estimation and the display. Never apply both modes to the same dish.
4. The CSV must say for each dish whether it is in split mode or whole mode. If the schema does not have a field for this, one must be added.
5. Fat has higher uncertainty (Quantity Rules, Section 20.5). Visible oil separation raises the fat estimate and lowers its confidence (Section 10.5).
6. Dish totals are the sum of the components, with ranges combined as in Quantity Rules Section 20.5.

### 5.6 Confidence

| Component | Method | Typical band |
|---|---|---|
| Chicken | Count based formula (Quantity Rules, Section 14.2), Cq capped at 85 when bone in | Medium |
| Gravy | Volume formula, minus solids | Medium to High |

The dish item confidence is the lower of its two components.

---

## 6. Paneer and Gravy Rules

### 6.1 Classification

| Visible thing | Class |
|---|---|
| Paneer cubes | Paneer |
| Paneer gravy (butter masala, kadai, shahi, palak and similar sauces) | Gravy |

### 6.2 Quantity estimation

Visible cubes:

1. Detect each visible cube with instance segmentation. Separate touching cubes using shape and edge cues.
2. A partly visible cube counts as the visible fraction if the rest is clearly hidden, and as 1 if its full outline can be inferred.
3. Cross check the count against visible paneer area divided by the typical cube footprint. If the two differ by more than 30 percent, lower Cq (Quantity Rules, Section 11.3).

Estimated hidden cubes:

1. Use the hidden piece rule in Section 5.3, with the paneer values from the CSV (placeholder typical cube 10 to 15 g).
2. Thick, opaque gravies (butter masala, shahi) use lambda of 0.7. Thinner gravies use lower values.
3. Paneer is soft and may crumble in thick gravy. If no whole cube is visible, treat the dish as a single dish item with the dish row, using area, depth and volume of the whole dish, with Cq capped at 65 (Quantity Rules, Section 16.3).
4. Crumbled paneer (bhurji) is measured as a mound by area, depth and volume. Cq is capped at 80 (Quantity Rules, Section 11.7).

Paneer weight:

W_paneer = N_total x average cube weight (size class, mess specific, from the CSV)

### 6.3 Gravy volume

Estimated as in Section 5.2, using paneer density from the CSV (placeholder 1.05 g per ml) for the volume of the cubes, with the submerged share of 0.5 unless a depth cue shows otherwise.

### 6.4 Nutrition estimation

1. Split mode. Paneer nutrition uses the paneer row (cooked pieces as served, excluding free gravy). Gravy nutrition uses the gravy row for the dish. Sum the two.
2. Whole mode. Use the dish row on total dish weight (paneer plus gravy).
3. The choice follows the CSV flag (Section 5.5). Never apply both.
4. Cream and butter based gravies are high in fat. The fat range is wider (d_N for fat, Quantity Rules Section 20.5) and the display follows the usual confidence cap.
5. Dish totals are the sum of the components, with the ranges combined.

### 6.5 Confidence and error

The baseline error for paneer is 10 to 25 percent (Quantity Rules, Section 20.4). Hidden cubes and cube size spread are the main drivers. Hidden pieces in an opaque gravy apply the hidden multiplier of 1.4, and the upper side of the range is widened.

---

## 7. Kadhi Pakora Rules

### 7.1 Classification

| Visible thing | Class |
|---|---|
| Pakora pieces | Pakora |
| Liquid kadhi | Gravy |

### 7.2 Quantity estimation

Pakora pieces:

1. Count visible pieces. Pakoras in kadhi are soft, swollen and often overlap, so counting uses the visible bumps and the cross check by area.
2. Hidden pieces. Pakoras are usually partly or fully submerged. Use the hidden piece rule of Section 5.3 with a default lambda of 0.7 for opaque kadhi.
3. Weight of a pakora in kadhi is different from a dry fried pakora because it absorbs liquid. The CSV must carry a separate piece weight for soaked pakora. Placeholder: dry fried pakora 15 to 25 g, soaked pakora 20 to 35 g.
4. W_pakora = N_total x average soaked piece weight.

Kadhi:

1. Measure the liquid level and compute the total liquid volume from the compartment geometry.
2. Subtract the volume of the pakoras (weight divided by pakora density, from the CSV), using the submerged share. In kadhi the default submerged share is 0.8.
3. Kadhi density is close to that of water, with a higher value for thick kadhi (CSV, placeholder 1.03 g per ml).

### 7.3 Nutrition calculation

1. Split mode. The pakora row represents soaked pakoras as served, which includes absorbed kadhi. The kadhi row represents free kadhi only. Sum the two.
2. Whole mode. If the CSV has a single kadhi pakora dish row, use it on the total dish weight.
3. Avoid double counting. If the pakora row is taken from fried dry pakora nutrition (not soaked), it must not be combined with a full kadhi row on top of the same absorbed liquid. The CSV owner must define the soaked row. If it does not exist, whole mode is used.
4. Fat is high and variable because of frying oil and tadka. Its range is wider and its confidence capped accordingly.

### 7.4 Possible error factors

| Factor | Effect | Handling |
|---|---|---|
| Submerged pakoras | Under count | Hidden piece rule, upper side of the range widened |
| Overlap | Count error | Count by area cross check |
| Soaking | Piece weight uncertainty | Separate soaked weight in the CSV |
| Kadhi thickness | Density and level error | Density from the menu item, glare cap |
| Floating tadka and oil | Fat error | Wider fat range |
| Pale kadhi on pale rice or plate | Poor segmentation | Fallback in the Quantity Rules, Section 17.2 |
| Pakora size spread | Weight error | Size classes |

Baseline error for pakora is 15 to 25 percent. In kadhi the hidden multiplier of 1.4 applies, and the submerged case can raise the combined error close to the cap, so Cq is usually Medium or Low.

---

## 8. Malai Kofta Rules

### 8.1 Classification

| Visible thing | Class |
|---|---|
| Kofta pieces | Kofta |
| Malai gravy | Gravy |

### 8.2 Kofta count

1. Count visible koftas. They are round and fairly regular, which makes counting reliable when they are visible.
2. A partly visible kofta counts as its visible fraction, or 1 if the outline can be inferred. Koftas partly outside the frame follow the tray coverage rules (Quantity Rules, Section 19).
3. Hidden koftas. Use the hidden piece rule of Section 5.3. Malai gravy is thick and pale, so lambda is 0.4 to 0.7 depending on depth.
4. Weight of koftas = count x average kofta weight from the CSV (placeholder: 35 to 50 g fried, 50 to 70 g when soaked). A separate soaked value is required when the dish is soaked in gravy.
5. Cross check with volume. The total visible volume of koftas from their footprint should agree with the count based weight. A disagreement above 30 percent lowers Cq.
6. Baseline error is 15 to 30 percent (Quantity Rules, Section 20.4).

### 8.3 Gravy volume

1. Measure the total liquid in the compartment.
2. Subtract the volume of the koftas, using the submerged share of 0.5 by default.
3. Malai gravy is rich (cream, cashew). Its density is a little higher than water (CSV, placeholder 1.02 to 1.06 g per ml).
4. Glare on the sauce lowers depth reliability and caps Cq of the gravy at 70.

### 8.4 Nutrition estimation logic

1. Split mode. The kofta row represents fried koftas as served, including absorbed sauce. The gravy row represents the free malai gravy. The sum of the two is the dish.
2. Whole mode. Use the dish row on total dish weight where the CSV defines it that way.
3. Koftas may be stuffed (paneer, dry fruits, khoya). The kofta row must be defined for the menu item. A generic vegetable kofta row is a fallback and lowers nutrition confidence.
4. The fat and calories of malai gravy are high and vary by recipe. Fat has a wide range and the display consistency cap applies (Quantity Rules, Section 20.10).
5. Dish totals are the sum of the components, with ranges combined.

### 8.5 Confidence

| Component | Typical band |
|---|---|
| Kofta | Medium |
| Gravy | Medium to High |

The dish item confidence is the lower of the two.

---

## 9. Mixed Food Rules

### 9.1 Principles

1. Annotate each component separately. A mixed food is not a new class.
2. Mark blended areas with the mixed zone attribute and a mix ratio bucket (mostly first component, balanced, mostly second component).
3. Volume is estimated once for the region and then split by the component ratio, when components cannot be measured separately.
4. Confidence is reduced for every component that is mixed or covered. The rules of Quantity Rules Section 16.1 and the multipliers of Section 20.4 apply. The cap values below are given for each combination.
5. Biryani, pulao, khichdi and similar one pot dishes are not mixed foods in this section. They are dish items with their own CSV rows and are annotated as rice type dishes with a subtype. Visible chicken or paneer pieces in them are annotated as separate pieces, and hidden pieces are estimated by the rule in Section 5.3 (Quantity Rules, Section 20.3).

### 9.2 Rules by combination

| Combination | Annotated separately | Volume estimation | Confidence adjustment |
|---|---|---|---|
| Rice + Dal | Rice (visible), dal (visible), mixed zone at the boundary. Rice occluded by dal where covered | If dal covers less than 30 percent of the rice surface, estimate the rice mound by area, depth and volume and the dal as a liquid layer. If covered more, estimate the total region volume, apply the blended density, and split by the rice to dal ratio from the CSV, adjusted by the visible coverage | Rice multiplier 1.5 (rice under dal). Cq capped at 75 for each part. Capped at 70 if the boundary is blurred. h_eff includes half the mixed zone share |
| Rice + Rajma | Rice (visible), rajma curry as dal class with the rajma subtype, mixed zone where beans lie on rice | Rajma curry is measured as a liquid with solids, using a higher density from the CSV (beans). Rice under the curry is estimated as above | Rice multiplier 1.5. Rajma Cq capped at 75. Beans are not counted |
| Rice + Chicken Gravy | Rice, chicken pieces (each), gravy. Rice marked gravy covered where stained | Chicken by count (Section 5). Gravy by volume minus pieces. Rice by area, depth, volume for the visible mound. Gravy absorbed in rice is counted within the gravy, not the rice | Rice multiplier 1.4. Chicken hidden multiplier applies if pieces are in the rice. Rice and gravy Cq capped at 75 |
| Rice + Paneer Gravy | Rice, paneer cubes (each), gravy. Mixed zone at the contact | Paneer by count (Section 6). Gravy by volume minus cubes. Rice as for Rice + Chicken Gravy | Rice multiplier 1.4. Hidden cubes by the rule in Section 5.3. Rice and gravy Cq capped at 75 |
| Rice + Kadhi | Rice, kadhi as gravy class, pakora pieces if present, mixed zone where kadhi soaks the rice | Kadhi pooled on the surface by liquid volume. Kadhi absorbed into the rice is not separated and is included in the rice as served weight. Pakora by Section 7 | Kadhi is pale like rice, so segmentation is weaker. Rice cap 70 in contact areas. Multiplier 1.4 |

### 9.3 Dealing with unclear boundaries

1. Where the boundary cannot be seen, assign the pixels to the nearest component along the compartment geometry and mark them mixed zone.
2. If the mixed zone is more than 50 percent of a main item, the system requests a confirmation (Quantity Rules, Section 16.1).
3. If the ratio cannot be estimated, use the CSV default ratio and cap Cq at 70.
4. If the mixed region cannot be separated at all, treat the region as one dish item using the dish row if one exists. Otherwise ask for a quick portion.

### 9.4 Visibility

The mixed zone share is counted in the hidden share used for the Visibility component of Overall Meal Confidence (Quantity Rules, Section 20.7). Half of the mixed zone share is counted as hidden.

### 9.5 Annotation

Annotators follow the combination rules above and the attributes in Section 4: separate components, mixed zone, mix ratio bucket and occluded by.

---

## 10. Quantity Estimation Priority Matrix

### 10.1 Master matrix

This matrix extends the matrix in Quantity Rules Section 8 with detection method, confidence method and ordered fallbacks. It adds the dishes introduced in this document. The primary method may not be changed without a documented change.

| Food type | Detection method | Primary quantity method | Fallback 1 | Last resort | Confidence method | Baseline error |
|---|---|---|---|---|---|---|
| Rice | Generic class, instance segmentation | Volume: area, depth, density | Compartment fill estimate with default depth | Quick portion | Volume formula | 10 to 15 percent |
| Dal | Generic class, instance segmentation | Volume: area, depth, density | Compartment fill estimate | Quick portion | Volume formula | 8 to 12 percent |
| Gravy | Generic class, instance segmentation | Volume, minus volume of solids | Compartment fill estimate | Quick portion | Volume formula | 10 to 20 percent |
| Rajma curry | Dal class with subtype | Volume with bean density | Compartment fill estimate | Quick portion | Volume formula | 10 to 15 percent |
| Kadhi | Gravy class | Volume, minus pakora volume | Compartment fill estimate | Quick portion | Volume formula | 10 to 20 percent |
| Paneer | Generic class, per piece detection | Count + Volume | Count from visible area | Ask for count | Count formula | 10 to 25 percent |
| Chicken | Generic class, per piece detection | Count + Volume | Count from visible area | Ask for count | Count formula, Cq capped at 85 when bone in | 15 to 30 percent |
| Kofta | Generic class, per piece detection | Count + Volume | Count from visible area | Ask for count | Count formula | 15 to 30 percent |
| Pakora | Generic class, per piece detection | Count + Volume | Count from visible area | Ask for count | Count formula | 15 to 25 percent |
| Egg | Generic class, per piece detection | Count | Count from visible area | Ask for count | Count formula, Cq 95 when fully visible | 3 to 6 percent |
| Roti | Generic class, stack region | User Count | Remembered default for the meal slot, flagged | Single isolated item counts as one if confirmed visible | User supplied (Cq 90) | 5 percent |
| Paratha | Generic class, stack region | User Count | Remembered default, flagged | As above | User supplied | 8 to 12 percent |
| Kulcha | Generic class, stack region | User Count | Remembered default, flagged | As above | User supplied | 8 to 12 percent |
| Biryani, pulao, one pot dishes | Rice type dish with subtype | Dish level volume with the dish density | Compartment fill estimate | Quick portion | Volume formula, hidden multiplier for pieces | 15 to 30 percent |

Baseline errors for roti, paratha and kulcha are as in Quantity Rules Section 20.4, where the paratha and kulcha values are marked for calibration.

### 10.2 How the matrix is used

Explanation of the columns:

1. Detection method. All foods are found by the detector as generic classes with a mask. Counted foods are detected per piece. Flatbreads are detected as a region, because individual items in a stack cannot be separated.
2. Primary method. The quantity method used when conditions are good. It was chosen because it matches how the food physically behaves. Continuous foods (rice, dal, gravy) have no countable units, so they are measured by volume. Discrete pieces (paneer, chicken, kofta, pakora, egg) are counted, because counting pieces and multiplying by a typical piece weight is more accurate than inferring weight from a mixed region. Stacked flatbreads cannot be counted from a photo, so the count comes from the user.
3. Fallbacks. Used in the order listed when the primary method fails or its confidence falls to Very Low. A fallback is always flagged, lowers Cq (Quantity Rules, Section 17), and widens the range.
4. Confidence method. The formula family from Quantity Rules Section 14.2, combined with the interval based mapping from Section 20.6 so that Cq is the lower of the two.
5. Baseline error. The starting uncertainty. It is multiplied by the condition multipliers of Quantity Rules Section 20.4.

### 10.3 Priority rules

1. The primary method is always tried first.
2. A fallback is used only when the primary method is unavailable or its confidence is Very Low (below 40).
3. A last resort asks the user. It is used for a main item only when no fallback reaches Low (40) or better. For items under 5 percent of calories, the default portion is used with no question.
4. Mixed dishes are split into components first, and each component follows its own row.
5. A solid in gravy is always two items: the solids (count) and the gravy (volume).
6. The user is never asked to count something the system can count reliably, and never asked more than once per meal (Quantity Rules, Section 19.5).
7. No method is allowed to produce a quantity without a confidence and a range.

---

## 11. User Correction Learning Loop

### 11.1 Relationship to existing rules

The core workflow (capture, validate, classify, aggregate, review, apply, verify) is defined in Quantity Rules Sections 6, 19.9 and 20.11. This section adds the points not yet covered: how corrections feed the recommendation engine and Future Menu Intelligence, and how the component rules of Sections 5 to 9 are checked.

### 11.2 The loop

Detected Food

↓

User Correction

↓

Stored Feedback

↓

Future Model Improvement

↓

Future Recommendation Improvement

↓

Future Menu Intelligence Improvement

### 11.3 Detected food and user correction

For each item, store what was detected (class, dish, quantity, range, confidence components) and what the user changed (food, count, quantity, added or removed item). Corrections carry their own uncertainty (Quantity Rules, Section 20.11). A confirmation without change is also stored as a positive signal.

Correction types added by this document:

| Type | Meaning |
|---|---|
| Component swap | Gravy labelled as dal, or dal as gravy |
| Hidden count correction | The user says there were more or fewer pieces than estimated |
| Mixed zone correction | The user changes the split between rice and its topping |
| Dish row mode correction | The user reports that totals look double counted or missing |
| Favorite correction | The user adds or removes a favorite after a recommendation |
| Recommendation response | The user follows, ignores or overrides a recommendation (Section 2) |

### 11.4 Stored feedback

Stored with each record: timestamp, prediction snapshot, correction, confidence components and OMC, tray coverage, image checks, model and rules versions, the dish and its nutrition mode (split or whole), and the user's decision at any prompt. Storage, retention and privacy follow Quantity Rules Sections 6.1 and 6.4.

### 11.5 Future model improvement

1. Corrected images that qualify under Quantity Rules Section 19.10 retrain detection, segmentation, depth and quantity models.
2. Repeated component swaps or hidden count errors for a dish create a review task and may change the dish's lambda, piece weight, density or nutrition mode in the CSV.
3. Calibration checks (interval coverage, confidence calibration, bias) are run for each component rule in Sections 5 to 9. Results outside targets generate review tasks. No change is applied automatically.

### 11.6 Future recommendation improvement

1. Corrected meals are weighted more than uncorrected medium confidence meals in planning.
2. Recommendation responses are used to learn which kinds of advice a student follows. This tunes tone, timing and the weights in Section 1.7. It does not increase pressure on the student.
3. An override teaches that the student wants that food. It is never recorded as a failure.
4. Repeated corrections of the same item by one student create a personal quantity prior, which changes that student's defaults.

### 11.7 Future Menu Intelligence improvement

1. Repeated corrections from one menu item to another indicate that the two look too similar. They are flagged for the menu owner.
2. Corrections of Outside Food, Special Food or Festival Food indicate missing menu entries and are reported to the menu data owner.
3. Corrections that cluster around a menu version change indicate that the published menu and the served menu differ. The menu owner is alerted.
4. Piece counts, piece weights and hidden ratios per mess are updated from corrections that pass review, through the CSV.
5. Favorites and their match results are used to improve forecasts of which menu items matter to students, within privacy rules.

### 11.8 Safeguards

1. Corrections never change models, thresholds or the CSV directly. They pass review (Quantity Rules, Section 6.2).
2. A single user's correction affects only that user's personalisation unless it is confirmed by enough distinct users or a trusted reviewer.
3. A change that worsens calibration is rolled back.

---

## 12. Confidence-Aware Recommendations

### 12.1 Relationship to existing rules

The strength rules and the probability thresholds are defined in Quantity Rules Section 20.12. This section applies them to planning, favorites and tomorrow's menu, and adds sizing limits.

### 12.2 Behaviour by confidence

| Confidence (OMC or day) | Recommendation style | Planning adjustments | Favorite based notes |
|---|---|---|---|
| High (85 and above) | Strong. Direct and specific. May name amounts and give clear next steps | Up to the bounds in Section 1.6 | Allowed, with planning adjustments |
| Medium (60 to 84) | Moderate. Softer wording, ranges, options | Up to half of the High limit (5 percent of the calorie target) | Allowed, wording is moderate |
| Low (40 to 59) | Conservative. Observations and gentle ideas only | None. No calorie reduction and no deferral of protein | Only positive information, such as a favorite being on tomorrow's menu |
| Very Low (below 40) | None. No recommendation from this meal | None | None |

The strength of any recommendation is the more conservative of the confidence band and the probability rule in Quantity Rules Section 20.12.

### 12.3 Examples

High confidence, strong recommendation.

Protein is low today (about 38 g of a 60 g target, High confidence).

Coach: You are likely below your protein target today. Add a bowl of dal, a boiled egg, or a glass of milk before the day ends. Any one of these helps.

Medium confidence, moderate recommendation.

Protein range for today is 28 to 42 g, and the target is 35 g.

Coach: Protein looks about right today, and may be slightly under. If you want to be sure, curd or dal with dinner would help.

Low confidence, conservative recommendation.

The tray was only partly visible, OMC is 52.

Coach: Today's meal was hard to measure, so we can't say much about it. Tomorrow has chicken curry on the menu, a good protein option. If you can, take a full tray photo at dinner so we can give better advice.

Very Low confidence, no recommendation.

The photo was too blurry (OMC below 40).

HealthMate: We can't estimate this meal reliably. Please retake the photo, or enter the meal manually. No advice is given from this meal.

A favorite with different confidence levels.

Tomorrow: Paneer Butter Masala. The student likes paneer.

1. High confidence, slightly ahead on calories: Paneer butter masala tomorrow is a great fit. A lighter dinner tonight, such as dal with a roti or a soup with curd, leaves plenty of room for it.
2. Medium confidence, close to the target: Paneer butter masala is on tomorrow's menu. Tonight you could keep dinner simple if you like. No change is needed if you feel fine.
3. Low confidence: Paneer butter masala is on tomorrow's menu, which is one of your favorites. We don't have a clear reading of today, so we won't suggest changes.
4. Very Low: No favorite based note.

Hidden pieces. Chicken in biryani, OMC 70, chicken item Low.

Coach: This meal is a rough estimate because the chicken is mixed into the rice. If you want a better reading, tell us about how many pieces you had.

### 12.4 Additional rules

1. Every recommendation gives more than one actionable option.
2. A nutrient with confidence below 60 is not used for nutrient specific advice.
3. A range that crosses the target never produces a strong or alarming recommendation.
4. Pattern advice requires at least three meals of Medium or better confidence.
5. No negative comment on a partial meal (tray coverage below 90 percent).
6. Confidence is never used to withhold access to a feature. It only changes how strongly the system speaks.
7. A user override (Section 2) changes the plan but does not change how confident the system is in its estimates.

---

## 13. Final Non-Negotiable Rules

✅ User always has final authority

✅ Recommendations are advisory only

✅ The system never writes a plan below its safety limits, and still logs everything the user ate

✅ Hard restrictions are never recommended against

✅ A declined suggestion is not repeated the same day

✅ The coach never refuses to log, shames, or escalates

✅ Warnings are informational, shown once, and never block logging

✅ Favorite foods affect planning

✅ Favorites never override restrictions, safety limits, planning events or goals

✅ Favorite based calorie reduction is small, bounded, never compounded, and switched off for low confidence days and for users showing signs of unhealthy restriction

✅ No guilt language in any recommendation

✅ Chicken and gravy are annotated separately

✅ Paneer and gravy are annotated separately

✅ Kadhi and Pakora are annotated separately

✅ Malai Kofta and gravy are annotated separately

✅ Solids and gravy are always two items, never one block

✅ A pixel belongs to one item only

✅ Annotators never draw food they cannot see

✅ Category C and D images are not annotated for detection training

✅ Mixed foods are handled separately, component by component, with reduced confidence

✅ Nutrition is calculated in split mode or whole mode for a dish, never both

✅ Hidden pieces are estimated by the shared rule, and widen the upper side of the range

✅ Quantity estimations always have confidence values

✅ Confidence and range are always displayed, and color is never the only indicator

✅ A wide range is never shown with a high confidence

✅ Roti, paratha and kulcha counts come from the user and are asked once

✅ User corrections are stored

✅ Corrections change models and rules only through review

✅ Confidence influences recommendations

✅ Low confidence means conservative recommendations, and Very Low means none

✅ Every recommendation gives more than one actionable option

---

## Appendix A. Defaults and Placeholders

| Item | Default |
|---|---|
| Favorites limit | 15 |
| Maximum calorie reduction for a favorite | 10 percent of the day's target, never below the calorie floor |
| Maximum protein deferral | 20 percent of the target |
| Protein deferral blocked above | 30 percent confident shortfall |
| Minimum confidence for calorie advice | 60 and probability of 0.75 |
| Favorite notes per day | 1 |
| Match strength | Dish 1.0, ingredient 0.7, category 0.6 |
| Recommendation score weights | 0.45, 0.30, 0.15, 0.10 |
| Medium confidence planning limit | 5 percent of the calorie target |
| Hidden piece lambda | 0.2, 0.4, 0.7 by gravy opacity |
| Default submerged share | 0.5 (0.8 for kadhi) |
| Hidden pieces flag for confirmation | More than 30 percent of the total |
| Annotation agreement targets | Kappa 0.90, IoU 0.85 for volume foods and 0.80 for small pieces |
| Annotation second review sample | 10 percent |

## Appendix B. Placeholder Values To Be Replaced From The HealthMate CSV

1. Chicken piece weight, edible fraction and density.
2. Paneer cube weight and density.
3. Soaked and dry pakora weights.
4. Fried and soaked kofta weights.
5. Standard piece counts and standard serving volumes per menu item and per mess.
6. Gravy, kadhi, malai gravy and rajma curry densities.
7. Rice to dal and similar default mix ratios.
8. Nutrition mode (split or whole) for each dish, and the rows for soaked pakora and soaked kofta.

## Appendix C. Where Each Section Connects To Existing Documents

| Section | Existing specification it extends |
|---|---|
| 1 Favorite Food Intelligence | Planning Engine, Future Menu Intelligence, AI Coach, Business Rules |
| 2 User Autonomy | AI Coach, Business Rules, Edge Cases |
| 3 Confidence Display | Quantity Rules Sections 19.8, 20.6, 20.10 |
| 4 Annotation Guidelines | Camera and Detection Rules, Quantity Rules Sections 19.10, 20.13 |
| 5 to 8 Component rules | Quantity Rules Sections 8, 10, 11, 12, 16, 20.4 |
| 9 Mixed Foods | Quantity Rules Section 16.1, Section 20.4 |
| 10 Priority Matrix | Quantity Rules Section 8 |
| 11 Learning Loop | Quantity Rules Sections 6, 19.9, 20.11, Future Menu Intelligence |
| 12 Confidence Aware Recommendations | Quantity Rules Section 20.12, AI Coach, Planning Engine |
