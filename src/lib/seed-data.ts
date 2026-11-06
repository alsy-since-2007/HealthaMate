import { FoodItem, MonthlyMenu, MealUploadRecord, User, DailyAnalytics, HealthInsight, RecommendationItem } from './types';

export const INITIAL_FOOD_DATABASE: FoodItem[] = [
  // --- RICE DISHES ---
  {
    id: 'food_rice_jeera',
    name: 'Jeera Rice',
    category: 'Rice',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 215,
    protein: 4.2,
    carbohydrates: 42.0,
    fat: 3.5,
    fiber: 1.8,
    sodium: 180,
    potassium: 65,
    calcium: 18,
    iron: 0.9,
    sugar: 0.2,
    description: 'Basmati rice tempered with roasted cumin seeds and aromatic whole spices.'
  },
  {
    id: 'food_rice_steamed',
    name: 'Plain Steamed Rice',
    category: 'Rice',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 195,
    protein: 3.8,
    carbohydrates: 43.5,
    fat: 0.6,
    fiber: 1.2,
    sodium: 5,
    potassium: 52,
    calcium: 14,
    iron: 0.8,
    sugar: 0.1,
    description: 'Fluffy long-grain steamed white rice, cooked to perfection.'
  },
  {
    id: 'food_rice_veg_biryani',
    name: 'Veg Dum Biryani',
    category: 'Rice',
    dietType: 'VEGETARIAN',
    servingSize: 200,
    servingUnit: 'g',
    calories: 310,
    protein: 6.8,
    carbohydrates: 48.0,
    fat: 10.5,
    fiber: 4.2,
    sodium: 420,
    potassium: 180,
    calcium: 45,
    iron: 1.8,
    sugar: 1.5,
    description: 'Layered spiced basmati rice with mixed seasonal vegetables, mint and saffron.'
  },
  {
    id: 'food_rice_lemon',
    name: 'Lemon Rice',
    category: 'Rice',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 220,
    protein: 4.5,
    carbohydrates: 39.0,
    fat: 5.2,
    fiber: 2.1,
    sodium: 260,
    potassium: 90,
    calcium: 22,
    iron: 1.1,
    sugar: 0.4,
    description: 'South Indian style rice with fresh lemon juice, curry leaves, and roasted peanuts.'
  },
  {
    id: 'food_rice_pulao',
    name: 'Veg Matar Pulao',
    category: 'Rice',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 225,
    protein: 5.1,
    carbohydrates: 41.5,
    fat: 4.2,
    fiber: 3.0,
    sodium: 210,
    potassium: 110,
    calcium: 24,
    iron: 1.3,
    sugar: 1.2,
    description: 'Aromatic basmati rice cooked with sweet green peas and mild spices.'
  },

  // --- DALS & LENTILS ---
  {
    id: 'food_dal_arhar',
    name: 'Arhar Dal (Toor Dal)',
    category: 'Dal',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 145,
    protein: 8.5,
    carbohydrates: 21.0,
    fat: 3.0,
    fiber: 5.2,
    sodium: 320,
    potassium: 290,
    calcium: 38,
    iron: 2.1,
    sugar: 0.8,
    description: 'Traditional home-style yellow pigeon pea dal with tomato, cumin, and hing tadka.'
  },
  {
    id: 'food_dal_tadka',
    name: 'Dal Tadka',
    category: 'Dal',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 165,
    protein: 8.2,
    carbohydrates: 20.5,
    fat: 5.5,
    fiber: 4.8,
    sodium: 380,
    potassium: 280,
    calcium: 40,
    iron: 2.2,
    sugar: 0.9,
    description: 'Slow-cooked yellow lentils topped with aromatic ghee, garlic, and dried red chili tadka.'
  },
  {
    id: 'food_dal_makhani',
    name: 'Dal Makhani',
    category: 'Dal',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 245,
    protein: 9.6,
    carbohydrates: 24.0,
    fat: 12.5,
    fiber: 6.5,
    sodium: 460,
    potassium: 340,
    calcium: 65,
    iron: 2.8,
    sugar: 1.8,
    description: 'Rich slow-simmered whole black urad lentils and kidney beans with butter and cream.'
  },
  {
    id: 'food_dal_sambar',
    name: 'South Indian Sambar',
    category: 'Dal',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 120,
    protein: 5.5,
    carbohydrates: 19.0,
    fat: 2.5,
    fiber: 4.6,
    sodium: 410,
    potassium: 310,
    calcium: 48,
    iron: 1.9,
    sugar: 2.0,
    description: 'Tangy tamarind and lentil stew loaded with drumsticks, pumpkin, and freshly ground sambar spices.'
  },
  {
    id: 'food_dal_moong',
    name: 'Moong Dal Fry',
    category: 'Dal',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 135,
    protein: 8.8,
    carbohydrates: 19.5,
    fat: 2.8,
    fiber: 5.0,
    sodium: 290,
    potassium: 260,
    calcium: 32,
    iron: 2.4,
    sugar: 0.7,
    description: 'Light and gut-friendly yellow moong dal with ginger, green chili, and cilantro.'
  },

  // --- PANEER SPECIALTIES ---
  {
    id: 'food_paneer_lababdar',
    name: 'Paneer Lababdar',
    category: 'Paneer',
    dietType: 'VEGETARIAN',
    servingSize: 160,
    servingUnit: 'g',
    calories: 295,
    protein: 14.5,
    carbohydrates: 12.0,
    fat: 21.0,
    fiber: 2.8,
    sodium: 480,
    potassium: 220,
    calcium: 310,
    iron: 1.4,
    sugar: 4.2,
    description: 'Soft cottage cheese cubes cooked in a luscious tomato, cashew, and grated paneer gravy.'
  },
  {
    id: 'food_paneer_amritsari',
    name: 'Paneer Amritsari',
    category: 'Paneer',
    dietType: 'VEGETARIAN',
    servingSize: 160,
    servingUnit: 'g',
    calories: 280,
    protein: 13.8,
    carbohydrates: 14.0,
    fat: 19.2,
    fiber: 3.1,
    sodium: 450,
    potassium: 210,
    calcium: 290,
    iron: 1.5,
    sugar: 3.5,
    description: 'Punjab-style paneer seasoned with carom seeds (ajwain), crushed coriander, and onion-tomato gravy.'
  },
  {
    id: 'food_kadhai_paneer',
    name: 'Kadhai Paneer',
    category: 'Paneer',
    dietType: 'VEGETARIAN',
    servingSize: 160,
    servingUnit: 'g',
    calories: 270,
    protein: 13.5,
    carbohydrates: 11.5,
    fat: 18.5,
    fiber: 3.5,
    sodium: 430,
    potassium: 240,
    calcium: 295,
    iron: 1.6,
    sugar: 3.1,
    description: 'Cottage cheese and crunchy bell peppers tossed in freshly roasted kadhai masala.'
  },
  {
    id: 'food_palak_paneer',
    name: 'Palak Paneer',
    category: 'Paneer',
    dietType: 'VEGETARIAN',
    servingSize: 160,
    servingUnit: 'g',
    calories: 240,
    protein: 14.2,
    carbohydrates: 9.0,
    fat: 16.5,
    fiber: 4.5,
    sodium: 390,
    potassium: 380,
    calcium: 340,
    iron: 3.5,
    sugar: 1.8,
    description: 'Fresh cottage cheese simmered in a nutrient-dense smooth spinach puree with garlic.'
  },

  // --- VEGETABLES / SABJIS ---
  {
    id: 'food_veg_mix',
    name: 'Mix Vegetable',
    category: 'Sabji',
    dietType: 'VEGETARIAN',
    servingSize: 140,
    servingUnit: 'g',
    calories: 140,
    protein: 3.6,
    carbohydrates: 16.5,
    fat: 6.8,
    fiber: 4.8,
    sodium: 340,
    potassium: 290,
    calcium: 52,
    iron: 1.6,
    sugar: 3.2,
    description: 'Seasonal carrots, cauliflower, green beans, and peas tossed in light Indian spices.'
  },
  {
    id: 'food_aloo_gobhi',
    name: 'Aloo Gobhi Masala',
    category: 'Sabji',
    dietType: 'VEGETARIAN',
    servingSize: 140,
    servingUnit: 'g',
    calories: 160,
    protein: 3.2,
    carbohydrates: 22.0,
    fat: 6.5,
    fiber: 4.2,
    sodium: 360,
    potassium: 320,
    calcium: 44,
    iron: 1.4,
    sugar: 2.5,
    description: 'Classic dry spiced potato and cauliflower florets with ginger and coriander.'
  },
  {
    id: 'food_bhindi_masala',
    name: 'Bhindi Masala',
    category: 'Sabji',
    dietType: 'VEGETARIAN',
    servingSize: 130,
    servingUnit: 'g',
    calories: 130,
    protein: 2.8,
    carbohydrates: 13.5,
    fat: 7.2,
    fiber: 4.5,
    sodium: 310,
    potassium: 260,
    calcium: 68,
    iron: 1.3,
    sugar: 2.1,
    description: 'Crisp ladyfingers sauteed with sliced onions, amchur (dry mango powder), and cumin.'
  },
  {
    id: 'food_chole_masala',
    name: 'Amritsari Chole',
    category: 'Sabji',
    dietType: 'VEGETARIAN',
    servingSize: 160,
    servingUnit: 'g',
    calories: 220,
    protein: 9.8,
    carbohydrates: 31.0,
    fat: 6.2,
    fiber: 7.8,
    sodium: 460,
    potassium: 360,
    calcium: 75,
    iron: 3.4,
    sugar: 2.8,
    description: 'Dark, spicy chickpea curry simmered with tea liquor, anardana, and fragrant whole garam masala.'
  },
  {
    id: 'food_rajma_masala',
    name: 'Punjabi Rajma',
    category: 'Sabji',
    dietType: 'VEGETARIAN',
    servingSize: 160,
    servingUnit: 'g',
    calories: 210,
    protein: 9.4,
    carbohydrates: 30.5,
    fat: 5.8,
    fiber: 7.2,
    sodium: 440,
    potassium: 410,
    calcium: 62,
    iron: 3.2,
    sugar: 2.4,
    description: 'Red kidney beans slow cooked in thick ginger, onion, and tomato gravy.'
  },

  // --- NON-VEG SPECIALTIES ---
  {
    id: 'food_hyderabadi_chicken',
    name: 'Hyderabadi Chicken Curry',
    category: 'Non-Veg',
    dietType: 'NON_VEGETARIAN',
    servingSize: 180,
    servingUnit: 'g',
    calories: 320,
    protein: 28.5,
    carbohydrates: 6.5,
    fat: 19.5,
    fiber: 1.8,
    sodium: 520,
    potassium: 390,
    calcium: 42,
    iron: 2.4,
    sugar: 1.5,
    description: 'Tender chicken braised in rich yogurt, fried onion paste, mint, and Deccan spices.'
  },
  {
    id: 'food_mughlai_chicken',
    name: 'Mughlai Chicken',
    category: 'Non-Veg',
    dietType: 'NON_VEGETARIAN',
    servingSize: 180,
    servingUnit: 'g',
    calories: 345,
    protein: 29.0,
    carbohydrates: 7.2,
    fat: 22.0,
    fiber: 1.5,
    sodium: 540,
    potassium: 370,
    calcium: 55,
    iron: 2.3,
    sugar: 2.2,
    description: 'Royal chicken dish simmered in an aromatic almond and poppy seed gravy with mild saffron.'
  },
  {
    id: 'food_egg_curry',
    name: 'Egg Curry (2 Eggs)',
    category: 'Non-Veg',
    dietType: 'EGGETARIAN',
    servingSize: 170,
    servingUnit: 'g',
    calories: 240,
    protein: 15.2,
    carbohydrates: 8.0,
    fat: 16.5,
    fiber: 1.9,
    sodium: 430,
    potassium: 230,
    calcium: 58,
    iron: 2.2,
    sugar: 1.8,
    description: 'Two golden fried hard-boiled eggs in onion, tomato, and cumin gravy.'
  },
  {
    id: 'food_boiled_eggs',
    name: 'Boiled Eggs (2 pieces)',
    category: 'Non-Veg',
    dietType: 'EGGETARIAN',
    servingSize: 100,
    servingUnit: 'g',
    calories: 140,
    protein: 12.6,
    carbohydrates: 0.8,
    fat: 9.8,
    fiber: 0.0,
    sodium: 140,
    potassium: 120,
    calcium: 50,
    iron: 1.8,
    sugar: 0.2,
    description: 'Farm-fresh hard boiled eggs, high biological value protein source.'
  },

  // --- BREADS / ROTI ---
  {
    id: 'food_roti_tawa',
    name: 'Tawa Roti (Phulka)',
    category: 'Bread',
    dietType: 'VEGETARIAN',
    servingSize: 40,
    servingUnit: 'piece',
    calories: 75,
    protein: 2.8,
    carbohydrates: 15.5,
    fat: 0.4,
    fiber: 2.5,
    sodium: 35,
    potassium: 68,
    calcium: 12,
    iron: 0.9,
    sugar: 0.3,
    description: 'Whole wheat flatbread puffed on direct flame with zero added fat.'
  },
  {
    id: 'food_roti_butter',
    name: 'Butter Roti',
    category: 'Bread',
    dietType: 'VEGETARIAN',
    servingSize: 45,
    servingUnit: 'piece',
    calories: 105,
    protein: 2.9,
    carbohydrates: 15.5,
    fat: 3.8,
    fiber: 2.5,
    sodium: 70,
    potassium: 70,
    calcium: 15,
    iron: 0.9,
    sugar: 0.3,
    description: 'Hot whole wheat roti brushed with fresh dairy butter.'
  },
  {
    id: 'food_aloo_paratha',
    name: 'Aloo Paratha',
    category: 'Bread',
    dietType: 'VEGETARIAN',
    servingSize: 120,
    servingUnit: 'piece',
    calories: 260,
    protein: 5.5,
    carbohydrates: 38.0,
    fat: 9.8,
    fiber: 3.8,
    sodium: 320,
    potassium: 190,
    calcium: 28,
    iron: 1.7,
    sugar: 1.0,
    description: 'Whole wheat flatbread stuffed with spiced mashed potatoes, roasted on a tawa.'
  },
  {
    id: 'food_poori',
    name: 'Poori (2 pieces)',
    category: 'Bread',
    dietType: 'VEGETARIAN',
    servingSize: 60,
    servingUnit: 'g',
    calories: 210,
    protein: 4.2,
    carbohydrates: 26.0,
    fat: 10.2,
    fiber: 2.2,
    sodium: 120,
    potassium: 85,
    calcium: 16,
    iron: 1.2,
    sugar: 0.4,
    description: 'Deep-fried puffed whole wheat bread.'
  },

  // --- BREAKFAST & SNACKS ---
  {
    id: 'food_poha',
    name: 'Indori Poha',
    category: 'Snack',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 220,
    protein: 4.8,
    carbohydrates: 39.0,
    fat: 5.2,
    fiber: 2.8,
    sodium: 290,
    potassium: 110,
    calcium: 30,
    iron: 2.8,
    sugar: 1.2,
    description: 'Flattened rice tossed with mustard seeds, turmeric, roasted peanuts, curry leaves, and lemon.'
  },
  {
    id: 'food_upma',
    name: 'Rava Vegetable Upma',
    category: 'Snack',
    dietType: 'VEGETARIAN',
    servingSize: 150,
    servingUnit: 'g',
    calories: 210,
    protein: 5.2,
    carbohydrates: 37.0,
    fat: 4.8,
    fiber: 2.4,
    sodium: 280,
    potassium: 95,
    calcium: 25,
    iron: 1.5,
    sugar: 0.9,
    description: 'Roasted semolina porridge cooked with diced vegetables and mustard tempering.'
  },
  {
    id: 'food_idli',
    name: 'Steamed Idli (3 pieces)',
    category: 'Snack',
    dietType: 'VEGETARIAN',
    servingSize: 120,
    servingUnit: 'g',
    calories: 160,
    protein: 5.4,
    carbohydrates: 32.0,
    fat: 0.8,
    fiber: 2.2,
    sodium: 190,
    potassium: 80,
    calcium: 28,
    iron: 1.2,
    sugar: 0.2,
    description: 'Fermented steamed rice and black gram cakes, naturally gut-friendly and easily digestible.'
  },
  {
    id: 'food_sprouts_salad',
    name: 'Moong Sprouts Salad',
    category: 'Salad',
    dietType: 'VEGETARIAN',
    servingSize: 120,
    servingUnit: 'g',
    calories: 110,
    protein: 7.8,
    carbohydrates: 18.0,
    fat: 0.6,
    fiber: 4.8,
    sodium: 120,
    potassium: 310,
    calcium: 45,
    iron: 2.6,
    sugar: 2.1,
    description: 'Sprouted green moong with chopped onions, tomatoes, green chilies, and chaat masala.'
  },

  // --- DAIRY & CURD ---
  {
    id: 'food_chaach',
    name: 'Jeera Chaach (Spiced Buttermilk)',
    category: 'Dairy',
    dietType: 'VEGETARIAN',
    servingSize: 200,
    servingUnit: 'ml',
    calories: 55,
    protein: 3.2,
    carbohydrates: 4.8,
    fat: 2.2,
    fiber: 0.2,
    sodium: 210,
    potassium: 180,
    calcium: 125,
    iron: 0.2,
    sugar: 4.2,
    description: 'Refreshing churned curd drink with roasted cumin, black salt, and fresh mint.'
  },
  {
    id: 'food_curd',
    name: 'Fresh Plain Curd',
    category: 'Dairy',
    dietType: 'VEGETARIAN',
    servingSize: 100,
    servingUnit: 'g',
    calories: 68,
    protein: 3.8,
    carbohydrates: 4.5,
    fat: 4.0,
    fiber: 0.0,
    sodium: 48,
    potassium: 140,
    calcium: 140,
    iron: 0.1,
    sugar: 4.2,
    description: 'Natural probiotic curd set fresh daily in the IIM Sambalpur mess.'
  },
  {
    id: 'food_boondi_raita',
    name: 'Boondi Raita',
    category: 'Dairy',
    dietType: 'VEGETARIAN',
    servingSize: 120,
    servingUnit: 'g',
    calories: 115,
    protein: 4.2,
    carbohydrates: 11.0,
    fat: 6.2,
    fiber: 0.8,
    sodium: 260,
    potassium: 160,
    calcium: 130,
    iron: 0.6,
    sugar: 3.8,
    description: 'Crispy fried gram flour droplets soaked in spiced chilled yogurt.'
  },
  {
    id: 'food_green_salad',
    name: 'Green Salad',
    category: 'Salad',
    dietType: 'VEGETARIAN',
    servingSize: 100,
    servingUnit: 'g',
    calories: 25,
    protein: 1.2,
    carbohydrates: 5.2,
    fat: 0.2,
    fiber: 2.6,
    sodium: 30,
    potassium: 190,
    calcium: 32,
    iron: 0.8,
    sugar: 2.2,
    description: 'Sliced cucumbers, carrots, tomatoes, onions, and lemon wedges.'
  },

  // --- DESSERTS ---
  {
    id: 'food_gulab_jamun',
    name: 'Gulab Jamun (1 piece)',
    category: 'Dessert',
    dietType: 'VEGETARIAN',
    servingSize: 50,
    servingUnit: 'piece',
    calories: 175,
    protein: 3.2,
    carbohydrates: 28.5,
    fat: 6.0,
    fiber: 0.4,
    sodium: 55,
    potassium: 60,
    calcium: 75,
    iron: 0.4,
    sugar: 24.0,
    description: 'Deep fried khoya dumpling soaked in rose and cardamom sugar syrup.'
  },
  {
    id: 'food_kheer',
    name: 'Rice Kheer',
    category: 'Dessert',
    dietType: 'VEGETARIAN',
    servingSize: 120,
    servingUnit: 'g',
    calories: 190,
    protein: 4.6,
    carbohydrates: 29.0,
    fat: 6.5,
    fiber: 0.5,
    sodium: 85,
    potassium: 190,
    calcium: 160,
    iron: 0.5,
    sugar: 19.5,
    description: 'Slow-simmered rice pudding cooked with full-cream milk, sugar, cardamom, and sliced almonds.'
  }
];

// Helper to find food by id
export function getFoodById(id: string): FoodItem {
  const found = INITIAL_FOOD_DATABASE.find(f => f.id === id);
  if (found) return found;
  return INITIAL_FOOD_DATABASE[0];
}

// 7-Day Recurring IIM Sambalpur Monthly Menu Schedule
export const INITIAL_MONTHLY_MENU: MonthlyMenu = {
  id: 'menu_oct_2026',
  month: 10,
  year: 2026,
  title: 'IIM Sambalpur October 2026 Recurring Mess Cycle',
  isActive: true,
  days: [
    {
      id: 'day_mon',
      dayOfWeek: 'MONDAY',
      meals: [
        {
          id: 'meal_mon_bf',
          mealType: 'BREAKFAST',
          startTime: '07:30',
          endTime: '09:30',
          items: [
            { id: 'mi_1', foodItemId: 'food_poha', foodItem: getFoodById('food_poha'), category: 'Main', isOptional: false },
            { id: 'mi_2', foodItemId: 'food_sprouts_salad', foodItem: getFoodById('food_sprouts_salad'), category: 'Salad', isOptional: false },
            { id: 'mi_3', foodItemId: 'food_boiled_eggs', foodItem: getFoodById('food_boiled_eggs'), category: 'Protein', isOptional: true },
          ]
        },
        {
          id: 'meal_mon_lunch',
          mealType: 'LUNCH',
          startTime: '12:30',
          endTime: '14:30',
          items: [
            { id: 'mi_4', foodItemId: 'food_rice_jeera', foodItem: getFoodById('food_rice_jeera'), category: 'Rice', isOptional: false },
            { id: 'mi_5', foodItemId: 'food_dal_arhar', foodItem: getFoodById('food_dal_arhar'), category: 'Dal', isOptional: false },
            { id: 'mi_6', foodItemId: 'food_veg_mix', foodItem: getFoodById('food_veg_mix'), category: 'Vegetable', isOptional: false },
            { id: 'mi_7', foodItemId: 'food_chaach', foodItem: getFoodById('food_chaach'), category: 'Curd', isOptional: false },
            { id: 'mi_8', foodItemId: 'food_green_salad', foodItem: getFoodById('food_green_salad'), category: 'Salad', isOptional: false },
            { id: 'mi_9', foodItemId: 'food_roti_tawa', foodItem: getFoodById('food_roti_tawa'), category: 'Bread', isOptional: false }
          ]
        },
        {
          id: 'meal_mon_snacks',
          mealType: 'SNACKS',
          startTime: '17:00',
          endTime: '18:15',
          items: [
            { id: 'mi_10', foodItemId: 'food_upma', foodItem: getFoodById('food_upma'), category: 'Snack', isOptional: false }
          ]
        },
        {
          id: 'meal_mon_dinner',
          mealType: 'DINNER',
          startTime: '19:30',
          endTime: '21:30',
          items: [
            { id: 'mi_11', foodItemId: 'food_rice_steamed', foodItem: getFoodById('food_rice_steamed'), category: 'Rice', isOptional: false },
            { id: 'mi_12', foodItemId: 'food_dal_tadka', foodItem: getFoodById('food_dal_tadka'), category: 'Dal', isOptional: false },
            { id: 'mi_13', foodItemId: 'food_paneer_amritsari', foodItem: getFoodById('food_paneer_amritsari'), category: 'Paneer', isOptional: false },
            { id: 'mi_14', foodItemId: 'food_roti_tawa', foodItem: getFoodById('food_roti_tawa'), category: 'Bread', isOptional: false },
            { id: 'mi_15', foodItemId: 'food_gulab_jamun', foodItem: getFoodById('food_gulab_jamun'), category: 'Dessert', isOptional: false }
          ]
        }
      ]
    },
    {
      id: 'day_tue',
      dayOfWeek: 'TUESDAY',
      meals: [
        {
          id: 'meal_tue_bf',
          mealType: 'BREAKFAST',
          startTime: '07:30',
          endTime: '09:30',
          items: [
            { id: 'mi_16', foodItemId: 'food_idli', foodItem: getFoodById('food_idli'), category: 'Main', isOptional: false },
            { id: 'mi_17', foodItemId: 'food_dal_sambar', foodItem: getFoodById('food_dal_sambar'), category: 'Accompaniment', isOptional: false }
          ]
        },
        {
          id: 'meal_tue_lunch',
          mealType: 'LUNCH',
          startTime: '12:30',
          endTime: '14:30',
          items: [
            { id: 'mi_18', foodItemId: 'food_rice_steamed', foodItem: getFoodById('food_rice_steamed'), category: 'Rice', isOptional: false },
            { id: 'mi_19', foodItemId: 'food_dal_makhani', foodItem: getFoodById('food_dal_makhani'), category: 'Dal', isOptional: false },
            { id: 'mi_20', foodItemId: 'food_bhindi_masala', foodItem: getFoodById('food_bhindi_masala'), category: 'Vegetable', isOptional: false },
            { id: 'mi_21', foodItemId: 'food_boondi_raita', foodItem: getFoodById('food_boondi_raita'), category: 'Curd', isOptional: false },
            { id: 'mi_22', foodItemId: 'food_roti_butter', foodItem: getFoodById('food_roti_butter'), category: 'Bread', isOptional: false },
            { id: 'mi_23', foodItemId: 'food_green_salad', foodItem: getFoodById('food_green_salad'), category: 'Salad', isOptional: false }
          ]
        },
        {
          id: 'meal_tue_snacks',
          mealType: 'SNACKS',
          startTime: '17:00',
          endTime: '18:15',
          items: [
            { id: 'mi_24', foodItemId: 'food_poha', foodItem: getFoodById('food_poha'), category: 'Snack', isOptional: false }
          ]
        },
        {
          id: 'meal_tue_dinner',
          mealType: 'DINNER',
          startTime: '19:30',
          endTime: '21:30',
          items: [
            { id: 'mi_25', foodItemId: 'food_rice_pulao', foodItem: getFoodById('food_rice_pulao'), category: 'Rice', isOptional: false },
            { id: 'mi_26', foodItemId: 'food_dal_moong', foodItem: getFoodById('food_dal_moong'), category: 'Dal', isOptional: false },
            { id: 'mi_27', foodItemId: 'food_paneer_lababdar', foodItem: getFoodById('food_paneer_lababdar'), category: 'Paneer', isOptional: false },
            { id: 'mi_28', foodItemId: 'food_roti_tawa', foodItem: getFoodById('food_roti_tawa'), category: 'Bread', isOptional: false }
          ]
        }
      ]
    },
    {
      id: 'day_wed',
      dayOfWeek: 'WEDNESDAY',
      meals: [
        {
          id: 'meal_wed_bf',
          mealType: 'BREAKFAST',
          startTime: '07:30',
          endTime: '09:30',
          items: [
            { id: 'mi_29', foodItemId: 'food_aloo_paratha', foodItem: getFoodById('food_aloo_paratha'), category: 'Main', isOptional: false },
            { id: 'mi_30', foodItemId: 'food_curd', foodItem: getFoodById('food_curd'), category: 'Accompaniment', isOptional: false }
          ]
        },
        {
          id: 'meal_wed_lunch',
          mealType: 'LUNCH',
          startTime: '12:30',
          endTime: '14:30',
          items: [
            { id: 'mi_31', foodItemId: 'food_rice_jeera', foodItem: getFoodById('food_rice_jeera'), category: 'Rice', isOptional: false },
            { id: 'mi_32', foodItemId: 'food_dal_tadka', foodItem: getFoodById('food_dal_tadka'), category: 'Dal', isOptional: false },
            { id: 'mi_33', foodItemId: 'food_rajma_masala', foodItem: getFoodById('food_rajma_masala'), category: 'Special', isOptional: false },
            { id: 'mi_34', foodItemId: 'food_roti_tawa', foodItem: getFoodById('food_roti_tawa'), category: 'Bread', isOptional: false },
            { id: 'mi_35', foodItemId: 'food_chaach', foodItem: getFoodById('food_chaach'), category: 'Curd', isOptional: false }
          ]
        },
        {
          id: 'meal_wed_snacks',
          mealType: 'SNACKS',
          startTime: '17:00',
          endTime: '18:15',
          items: [
            { id: 'mi_36', foodItemId: 'food_sprouts_salad', foodItem: getFoodById('food_sprouts_salad'), category: 'Snack', isOptional: false }
          ]
        },
        {
          id: 'meal_wed_dinner',
          mealType: 'DINNER',
          startTime: '19:30',
          endTime: '21:30',
          items: [
            { id: 'mi_37', foodItemId: 'food_rice_veg_biryani', foodItem: getFoodById('food_rice_veg_biryani'), category: 'Rice', isOptional: false },
            { id: 'mi_38', foodItemId: 'food_mughlai_chicken', foodItem: getFoodById('food_mughlai_chicken'), category: 'Non-Veg', isOptional: true },
            { id: 'mi_39', foodItemId: 'food_kadhai_paneer', foodItem: getFoodById('food_kadhai_paneer'), category: 'Paneer', isOptional: false },
            { id: 'mi_40', foodItemId: 'food_kheer', foodItem: getFoodById('food_kheer'), category: 'Dessert', isOptional: false }
          ]
        }
      ]
    },
    {
      id: 'day_thu',
      dayOfWeek: 'THURSDAY',
      meals: [
        {
          id: 'meal_thu_bf',
          mealType: 'BREAKFAST',
          startTime: '07:30',
          endTime: '09:30',
          items: [
            { id: 'mi_41', foodItemId: 'food_upma', foodItem: getFoodById('food_upma'), category: 'Main', isOptional: false },
            { id: 'mi_42', foodItemId: 'food_boiled_eggs', foodItem: getFoodById('food_boiled_eggs'), category: 'Protein', isOptional: true }
          ]
        },
        {
          id: 'meal_thu_lunch',
          mealType: 'LUNCH',
          startTime: '12:30',
          endTime: '14:30',
          items: [
            { id: 'mi_43', foodItemId: 'food_rice_lemon', foodItem: getFoodById('food_rice_lemon'), category: 'Rice', isOptional: false },
            { id: 'mi_44', foodItemId: 'food_dal_sambar', foodItem: getFoodById('food_dal_sambar'), category: 'Dal', isOptional: false },
            { id: 'mi_45', foodItemId: 'food_aloo_gobhi', foodItem: getFoodById('food_aloo_gobhi'), category: 'Vegetable', isOptional: false },
            { id: 'mi_46', foodItemId: 'food_curd', foodItem: getFoodById('food_curd'), category: 'Curd', isOptional: false },
            { id: 'mi_47', foodItemId: 'food_roti_tawa', foodItem: getFoodById('food_roti_tawa'), category: 'Bread', isOptional: false }
          ]
        },
        {
          id: 'meal_thu_snacks',
          mealType: 'SNACKS',
          startTime: '17:00',
          endTime: '18:15',
          items: [
            { id: 'mi_48', foodItemId: 'food_poha', foodItem: getFoodById('food_poha'), category: 'Snack', isOptional: false }
          ]
        },
        {
          id: 'meal_thu_dinner',
          mealType: 'DINNER',
          startTime: '19:30',
          endTime: '21:30',
          items: [
            { id: 'mi_49', foodItemId: 'food_rice_steamed', foodItem: getFoodById('food_rice_steamed'), category: 'Rice', isOptional: false },
            { id: 'mi_50', foodItemId: 'food_dal_arhar', foodItem: getFoodById('food_dal_arhar'), category: 'Dal', isOptional: false },
            { id: 'mi_51', foodItemId: 'food_palak_paneer', foodItem: getFoodById('food_palak_paneer'), category: 'Paneer', isOptional: false },
            { id: 'mi_52', foodItemId: 'food_roti_tawa', foodItem: getFoodById('food_roti_tawa'), category: 'Bread', isOptional: false }
          ]
        }
      ]
    },
    {
      id: 'day_fri',
      dayOfWeek: 'FRIDAY',
      meals: [
        {
          id: 'meal_fri_bf',
          mealType: 'BREAKFAST',
          startTime: '07:30',
          endTime: '09:30',
          items: [
            { id: 'mi_53', foodItemId: 'food_idli', foodItem: getFoodById('food_idli'), category: 'Main', isOptional: false },
            { id: 'mi_54', foodItemId: 'food_dal_sambar', foodItem: getFoodById('food_dal_sambar'), category: 'Accompaniment', isOptional: false }
          ]
        },
        {
          id: 'meal_fri_lunch',
          mealType: 'LUNCH',
          startTime: '12:30',
          endTime: '14:30',
          items: [
            { id: 'mi_55', foodItemId: 'food_rice_jeera', foodItem: getFoodById('food_rice_jeera'), category: 'Rice', isOptional: false },
            { id: 'mi_56', foodItemId: 'food_dal_tadka', foodItem: getFoodById('food_dal_tadka'), category: 'Dal', isOptional: false },
            { id: 'mi_57', foodItemId: 'food_veg_mix', foodItem: getFoodById('food_veg_mix'), category: 'Vegetable', isOptional: false },
            { id: 'mi_58', foodItemId: 'food_chaach', foodItem: getFoodById('food_chaach'), category: 'Curd', isOptional: false },
            { id: 'mi_59', foodItemId: 'food_roti_tawa', foodItem: getFoodById('food_roti_tawa'), category: 'Bread', isOptional: false }
          ]
        },
        {
          id: 'meal_fri_snacks',
          mealType: 'SNACKS',
          startTime: '17:00',
          endTime: '18:15',
          items: [
            { id: 'mi_60', foodItemId: 'food_upma', foodItem: getFoodById('food_upma'), category: 'Snack', isOptional: false }
          ]
        },
        {
          id: 'meal_fri_dinner',
          mealType: 'DINNER',
          startTime: '19:30',
          endTime: '21:30',
          items: [
            { id: 'mi_61', foodItemId: 'food_rice_jeera', foodItem: getFoodById('food_rice_jeera'), category: 'Rice', isOptional: false },
            { id: 'mi_62', foodItemId: 'food_hyderabadi_chicken', foodItem: getFoodById('food_hyderabadi_chicken'), category: 'Non-Veg', isOptional: true },
            { id: 'mi_63', foodItemId: 'food_paneer_lababdar', foodItem: getFoodById('food_paneer_lababdar'), category: 'Paneer', isOptional: false },
            { id: 'mi_64', foodItemId: 'food_roti_butter', foodItem: getFoodById('food_roti_butter'), category: 'Bread', isOptional: false },
            { id: 'mi_65', foodItemId: 'food_gulab_jamun', foodItem: getFoodById('food_gulab_jamun'), category: 'Dessert', isOptional: false }
          ]
        }
      ]
    },
    {
      id: 'day_sat',
      dayOfWeek: 'SATURDAY',
      meals: [
        {
          id: 'meal_sat_bf',
          mealType: 'BREAKFAST',
          startTime: '07:30',
          endTime: '09:30',
          items: [
            { id: 'mi_66', foodItemId: 'food_poha', foodItem: getFoodById('food_poha'), category: 'Main', isOptional: false },
            { id: 'mi_67', foodItemId: 'food_boiled_eggs', foodItem: getFoodById('food_boiled_eggs'), category: 'Protein', isOptional: true }
          ]
        },
        {
          id: 'meal_sat_lunch',
          mealType: 'LUNCH',
          startTime: '12:30',
          endTime: '14:30',
          items: [
            { id: 'mi_68', foodItemId: 'food_rice_steamed', foodItem: getFoodById('food_rice_steamed'), category: 'Rice', isOptional: false },
            { id: 'mi_69', foodItemId: 'food_chole_masala', foodItem: getFoodById('food_chole_masala'), category: 'Special', isOptional: false },
            { id: 'mi_70', foodItemId: 'food_poori', foodItem: getFoodById('food_poori'), category: 'Bread', isOptional: false },
            { id: 'mi_71', foodItemId: 'food_boondi_raita', foodItem: getFoodById('food_boondi_raita'), category: 'Curd', isOptional: false }
          ]
        },
        {
          id: 'meal_sat_snacks',
          mealType: 'SNACKS',
          startTime: '17:00',
          endTime: '18:15',
          items: [
            { id: 'mi_72', foodItemId: 'food_sprouts_salad', foodItem: getFoodById('food_sprouts_salad'), category: 'Snack', isOptional: false }
          ]
        },
        {
          id: 'meal_sat_dinner',
          mealType: 'DINNER',
          startTime: '19:30',
          endTime: '21:30',
          items: [
            { id: 'mi_73', foodItemId: 'food_rice_pulao', foodItem: getFoodById('food_rice_pulao'), category: 'Rice', isOptional: false },
            { id: 'mi_74', foodItemId: 'food_dal_tadka', foodItem: getFoodById('food_dal_tadka'), category: 'Dal', isOptional: false },
            { id: 'mi_75', foodItemId: 'food_egg_curry', foodItem: getFoodById('food_egg_curry'), category: 'Non-Veg', isOptional: true },
            { id: 'mi_76', foodItemId: 'food_kadhai_paneer', foodItem: getFoodById('food_kadhai_paneer'), category: 'Paneer', isOptional: false },
            { id: 'mi_77', foodItemId: 'food_roti_tawa', foodItem: getFoodById('food_roti_tawa'), category: 'Bread', isOptional: false }
          ]
        }
      ]
    },
    {
      id: 'day_sun',
      dayOfWeek: 'SUNDAY',
      meals: [
        {
          id: 'meal_sun_bf',
          mealType: 'BREAKFAST',
          startTime: '08:00',
          endTime: '10:00',
          items: [
            { id: 'mi_78', foodItemId: 'food_aloo_paratha', foodItem: getFoodById('food_aloo_paratha'), category: 'Main', isOptional: false },
            { id: 'mi_79', foodItemId: 'food_curd', foodItem: getFoodById('food_curd'), category: 'Accompaniment', isOptional: false }
          ]
        },
        {
          id: 'meal_sun_lunch',
          mealType: 'LUNCH',
          startTime: '12:30',
          endTime: '14:30',
          items: [
            { id: 'mi_80', foodItemId: 'food_rice_veg_biryani', foodItem: getFoodById('food_rice_veg_biryani'), category: 'Rice', isOptional: false },
            { id: 'mi_81', foodItemId: 'food_dal_makhani', foodItem: getFoodById('food_dal_makhani'), category: 'Dal', isOptional: false },
            { id: 'mi_82', foodItemId: 'food_paneer_lababdar', foodItem: getFoodById('food_paneer_lababdar'), category: 'Paneer', isOptional: false },
            { id: 'mi_83', foodItemId: 'food_boondi_raita', foodItem: getFoodById('food_boondi_raita'), category: 'Curd', isOptional: false },
            { id: 'mi_84', foodItemId: 'food_kheer', foodItem: getFoodById('food_kheer'), category: 'Dessert', isOptional: false }
          ]
        },
        {
          id: 'meal_sun_snacks',
          mealType: 'SNACKS',
          startTime: '17:00',
          endTime: '18:15',
          items: [
            { id: 'mi_85', foodItemId: 'food_poha', foodItem: getFoodById('food_poha'), category: 'Snack', isOptional: false }
          ]
        },
        {
          id: 'meal_sun_dinner',
          mealType: 'DINNER',
          startTime: '19:30',
          endTime: '21:30',
          items: [
            { id: 'mi_86', foodItemId: 'food_rice_steamed', foodItem: getFoodById('food_rice_steamed'), category: 'Rice', isOptional: false },
            { id: 'mi_87', foodItemId: 'food_dal_tadka', foodItem: getFoodById('food_dal_tadka'), category: 'Dal', isOptional: false },
            { id: 'mi_88', foodItemId: 'food_bhindi_masala', foodItem: getFoodById('food_bhindi_masala'), category: 'Vegetable', isOptional: false },
            { id: 'mi_89', foodItemId: 'food_roti_tawa', foodItem: getFoodById('food_roti_tawa'), category: 'Bread', isOptional: false }
          ]
        }
      ]
    }
  ]
};

// Initial Sample User: ALSY (IIM Sambalpur Student)
export const SEED_STUDENT_USER: User = {
  id: 'user_alsy_iimsbp',
  email: 'bsdsai25alsriy@iimsambalpur.ac.in',
  name: 'ALSY',
  role: 'STUDENT',
  createdAt: '2026-08-01T00:00:00Z',
  lastLoginAt: '2026-10-25T08:30:00Z',
  profile: {
    id: 'prof_alsy',
    userId: 'user_alsy_iimsbp',
    age: 24,
    gender: 'MALE',
    dateOfBirth: '2002-05-14',
    height: 178,
    weight: 78.5,
    activityLevel: 'MODERATELY_ACTIVE',
    waterIntakeTarget: 3000,
    sleepDuration: 7.5,
    goalType: 'MUSCLE_GAIN',
    dietPreference: 'VEGETARIAN',
    bmi: 24.8,
    bmiCategory: 'NORMAL',
    bmr: 1780,
    tdee: 2550,
    targetCalories: 2600,
    targetProtein: 120,
    targetCarbs: 310,
    targetFat: 70,
    targetFiber: 32,
    healthScore: 91,
    nutritionScore: 86,
    conditions: [],
    allergies: [],
    updatedAt: '2026-10-25T08:30:00Z'
  }
};

export const SEED_PRIYA_USER: User = {
  id: 'user_priya_iimsbp',
  email: 'priya.sharma@iimsambalpur.ac.in',
  name: 'Priya Sharma',
  role: 'STUDENT',
  createdAt: '2026-08-10T00:00:00Z',
  lastLoginAt: '2026-10-25T08:45:00Z',
  profile: {
    id: 'prof_priya',
    userId: 'user_priya_iimsbp',
    age: 23,
    gender: 'FEMALE',
    dateOfBirth: '2003-03-22',
    height: 162,
    weight: 67,
    activityLevel: 'LIGHTLY_ACTIVE',
    waterIntakeTarget: 2800,
    sleepDuration: 7.0,
    goalType: 'WEIGHT_LOSS',
    dietPreference: 'VEGETARIAN',
    bmi: 25.5,
    bmiCategory: 'OVERWEIGHT',
    bmr: 1380,
    tdee: 1900,
    targetCalories: 1650,
    targetProtein: 85,
    targetCarbs: 140,
    targetFat: 45,
    targetFiber: 35,
    healthScore: 81,
    nutritionScore: 86,
    conditions: [
      { id: 'c_pcos', name: 'PCOS' },
      { id: 'c_diab', name: 'Diabetes' }
    ],
    allergies: [],
    updatedAt: '2026-10-25T08:45:00Z'
  }
};

export const SEED_RAHUL_USER: User = {
  id: 'user_rahul_iimsbp',
  email: 'rahul.verma@iimsambalpur.ac.in',
  name: 'Rahul Verma',
  role: 'STUDENT',
  createdAt: '2026-07-20T00:00:00Z',
  lastLoginAt: '2026-10-25T07:50:00Z',
  profile: {
    id: 'prof_rahul',
    userId: 'user_rahul_iimsbp',
    age: 25,
    gender: 'MALE',
    dateOfBirth: '2001-11-09',
    height: 175,
    weight: 72,
    activityLevel: 'MODERATELY_ACTIVE',
    waterIntakeTarget: 3200,
    sleepDuration: 7.0,
    goalType: 'MAINTENANCE',
    dietPreference: 'VEGETARIAN',
    bmi: 23.5,
    bmiCategory: 'NORMAL',
    bmr: 1690,
    tdee: 2380,
    targetCalories: 2400,
    targetProtein: 105,
    targetCarbs: 280,
    targetFat: 65,
    targetFiber: 30,
    healthScore: 85,
    nutritionScore: 82,
    conditions: [
      { id: 'c_hyp', name: 'Hypertension' }
    ],
    allergies: [],
    updatedAt: '2026-10-25T07:50:00Z'
  }
};

export const SEED_ADMIN_USER: User = {
  id: 'user_admin_iimsbp',
  email: 'messadmin@iimsambalpur.ac.in',
  name: 'Mess Administrator',
  role: 'ADMIN',
  createdAt: '2026-01-15T00:00:00Z',
  lastLoginAt: '2026-10-25T07:15:00Z'
};

// Sample Past Meals for ALSY
export const SEED_MEAL_UPLOADS: MealUploadRecord[] = [
  {
    id: 'meal_log_001',
    userId: 'user_alsy_iimsbp',
    mealType: 'BREAKFAST',
    createdAt: '2026-10-25T08:15:00Z',
    imageUrl: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=600&auto=format&fit=crop&q=80',
    totalCalories: 330,
    totalProtein: 12.6,
    totalCarbs: 57.0,
    totalFat: 5.8,
    totalFiber: 7.6,
    aiConfidence: 0.94,
    trayType: 'IIM_SAMBALPUR_STANDARD_5_SLOT',
    foods: [
      {
        foodItemId: 'food_poha',
        foodName: 'Indori Poha',
        genericClass: 'Snack/Flattened Rice',
        servingWeight: 150,
        calories: 220,
        protein: 4.8,
        carbs: 39.0,
        fat: 5.2,
        fiber: 2.8
      },
      {
        foodItemId: 'food_sprouts_salad',
        foodName: 'Moong Sprouts Salad',
        genericClass: 'Salad/Sprouts',
        servingWeight: 120,
        calories: 110,
        protein: 7.8,
        carbs: 18.0,
        fat: 0.6,
        fiber: 4.8
      }
    ]
  },
  {
    id: 'meal_log_002',
    userId: 'user_alsy_iimsbp',
    mealType: 'LUNCH',
    createdAt: '2026-10-25T13:10:00Z',
    imageUrl: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=600&auto=format&fit=crop&q=80',
    totalCalories: 745,
    totalProtein: 27.5,
    totalCarbs: 115.0,
    totalFat: 18.5,
    totalFiber: 18.3,
    aiConfidence: 0.96,
    trayType: 'IIM_SAMBALPUR_STANDARD_5_SLOT',
    foods: [
      {
        foodItemId: 'food_rice_jeera',
        foodName: 'Jeera Rice',
        genericClass: 'Rice',
        servingWeight: 180,
        calories: 258,
        protein: 5.0,
        carbs: 50.4,
        fat: 4.2,
        fiber: 2.2
      },
      {
        foodItemId: 'food_dal_arhar',
        foodName: 'Arhar Dal',
        genericClass: 'Dal',
        servingWeight: 160,
        calories: 155,
        protein: 9.1,
        carbs: 22.4,
        fat: 3.2,
        fiber: 5.5
      },
      {
        foodItemId: 'food_veg_mix',
        foodName: 'Mix Vegetable',
        genericClass: 'Sabji',
        servingWeight: 130,
        calories: 130,
        protein: 3.3,
        carbs: 15.3,
        fat: 6.3,
        fiber: 4.5
      },
      {
        foodItemId: 'food_roti_tawa',
        foodName: 'Tawa Roti (2x)',
        genericClass: 'Bread',
        servingWeight: 80,
        calories: 150,
        protein: 5.6,
        carbs: 31.0,
        fat: 0.8,
        fiber: 5.0
      },
      {
        foodItemId: 'food_chaach',
        foodName: 'Jeera Chaach',
        genericClass: 'Dairy',
        servingWeight: 185,
        calories: 52,
        protein: 3.0,
        carbs: 4.5,
        fat: 2.1,
        fiber: 0.2
      }
    ]
  }
];

// Seed Analytics for ALSY (Past 7 days)
export const SEED_WEEKLY_ANALYTICS: DailyAnalytics[] = [
  {
    date: 'Mon, Oct 19',
    calories: 2180,
    targetCalories: 2280,
    protein: 138,
    targetProtein: 148,
    carbs: 250,
    targetCarbs: 265,
    fat: 60,
    targetFat: 63,
    fiber: 30,
    targetFiber: 32,
    waterIntakeMl: 3100,
    targetWaterMl: 3200,
    nutritionScore: 86
  },
  {
    date: 'Tue, Oct 20',
    calories: 2320,
    targetCalories: 2280,
    protein: 145,
    targetProtein: 148,
    carbs: 270,
    targetCarbs: 265,
    fat: 65,
    targetFat: 63,
    fiber: 33,
    targetFiber: 32,
    waterIntakeMl: 3400,
    targetWaterMl: 3200,
    nutritionScore: 88
  },
  {
    date: 'Wed, Oct 21',
    calories: 2450,
    targetCalories: 2280,
    protein: 125,
    targetProtein: 148,
    carbs: 295,
    targetCarbs: 265,
    fat: 74,
    targetFat: 63,
    fiber: 26,
    targetFiber: 32,
    waterIntakeMl: 2800,
    targetWaterMl: 3200,
    nutritionScore: 78
  },
  {
    date: 'Thu, Oct 22',
    calories: 2210,
    targetCalories: 2280,
    protein: 142,
    targetProtein: 148,
    carbs: 255,
    targetCarbs: 265,
    fat: 61,
    targetFat: 63,
    fiber: 31,
    targetFiber: 32,
    waterIntakeMl: 3200,
    targetWaterMl: 3200,
    nutritionScore: 87
  },
  {
    date: 'Fri, Oct 23',
    calories: 2650,
    targetCalories: 2280,
    protein: 152,
    targetProtein: 148,
    carbs: 310,
    targetCarbs: 265,
    fat: 78,
    targetFat: 63,
    fiber: 29,
    targetFiber: 32,
    waterIntakeMl: 3000,
    targetWaterMl: 3200,
    nutritionScore: 74
  },
  {
    date: 'Sat, Oct 24',
    calories: 2190,
    targetCalories: 2280,
    protein: 146,
    targetProtein: 148,
    carbs: 248,
    targetCarbs: 265,
    fat: 62,
    targetFat: 63,
    fiber: 34,
    targetFiber: 32,
    waterIntakeMl: 3300,
    targetWaterMl: 3200,
    nutritionScore: 89
  },
  {
    date: 'Today, Oct 25',
    calories: 1075, // after Breakfast + Lunch
    targetCalories: 2280,
    protein: 40.1,
    targetProtein: 148,
    carbs: 172.0,
    targetCarbs: 265,
    fat: 24.3,
    targetFat: 63,
    fiber: 25.9,
    targetFiber: 32,
    waterIntakeMl: 2250,
    targetWaterMl: 3200,
    nutritionScore: 84
  }
];

export const SEED_INSIGHTS: HealthInsight[] = [
  {
    id: 'ins_1',
    metric: 'PROTEIN',
    trend: 'UP',
    percentageChange: 18,
    title: 'Protein Consistency Up 18%',
    description: 'Your average daily protein intake reached 114g this week, driven by consistent servings of Dal Tadka and Paneer dishes.',
    impact: 'POSITIVE'
  },
  {
    id: 'ins_2',
    metric: 'FIBER',
    trend: 'DOWN',
    percentageChange: -12,
    title: 'Fiber Under-Target for 3 Days',
    description: 'Daily fiber averaged 28.5g against your 32g target. Adding raw green salad and sprouts at dinner will close the gap.',
    impact: 'ATTENTION'
  },
  {
    id: 'ins_3',
    metric: 'SCORE',
    trend: 'UP',
    percentageChange: 8,
    title: 'Nutrition Score Jumped to 86',
    description: 'Macro balance stability in your IIM Sambalpur mess meal selections pushed your Nutrition Score from 78 to 86.',
    impact: 'POSITIVE'
  },
  {
    id: 'ins_4',
    metric: 'CALORIES',
    trend: 'STABLE',
    percentageChange: 2,
    title: 'Calorie Adherence on Target',
    description: 'You are within ±5% of your 2,600 kcal muscle gain target across 5 of the last 7 days.',
    impact: 'POSITIVE'
  }
];

export const SEED_RECOMMENDATIONS: RecommendationItem[] = [
  {
    id: 'rec_1',
    category: 'PROTEIN_DEFICIT',
    title: "46g Protein Deficit: Tomorrow's Paneer & Eggs Strategy",
    message: "You have consumed 74g of your 120g target (deficit: 46g). Tomorrow's dinner features Paneer Lababdar and lunch features Dal Makhani. Add +1 extra serving of Paneer and take 2 boiled eggs to hit your muscle gain target.",
    priority: 'HIGH',
    createdAt: '2026-10-25T13:30:00Z',
    actionText: 'View Tomorrow Menu'
  },
  {
    id: 'rec_2',
    category: 'CALORIE_ALERT',
    title: 'Calorie Budget: 750 kcal Remaining',
    message: "1,850 of 2,600 kcal logged today. You have ample room for tonight's complete dinner thali with 3 Rotis, Dal Tadka, and mixed seasonal sabji.",
    priority: 'NORMAL',
    createdAt: '2026-10-25T13:30:00Z',
    actionText: 'Track Intake'
  },
  {
    id: 'rec_3',
    category: 'HYDRATION',
    title: 'Hydration Pace: 700 ml to 3.0L Target',
    message: 'You have logged 2,300 ml out of your 3,000 ml target. Drink two glasses of water before 9:30 PM to maintain recovery pace.',
    priority: 'NORMAL',
    createdAt: '2026-10-25T15:00:00Z',
    actionText: '+250ml Water'
  }
];

export interface PersonaData {
  user: User;
  todayConsumed: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    hydrationMl: number;
  };
  recommendations: RecommendationItem[];
  insights: HealthInsight[];
}

export const PERSONA_DATA_MAP: Record<'alsy' | 'priya' | 'rahul' | 'admin', PersonaData> = {
  alsy: {
    user: SEED_STUDENT_USER,
    todayConsumed: {
      calories: 1850,
      protein: 74,
      carbs: 232,
      fat: 58,
      fiber: 24,
      hydrationMl: 2300
    },
    recommendations: SEED_RECOMMENDATIONS,
    insights: SEED_INSIGHTS
  },
  priya: {
    user: SEED_PRIYA_USER,
    todayConsumed: {
      calories: 1420,
      protein: 70,
      carbs: 135,
      fat: 40,
      fiber: 26,
      hydrationMl: 2200
    },
    recommendations: [
      {
        id: 'rec_priya_1',
        category: 'MEDICAL_CAUTION',
        title: "PCOS & Diabetes Alert: Skip Tonight's Gulab Jamun",
        message: "Tonight's mess sweet is Gulab Jamun (high glycemic index). To prevent glucose spikes and manage PCOS hormonal markers, avoid the dessert and choose unsweetened curd or cucumber-tomato salad.",
        priority: 'HIGH',
        createdAt: '2026-10-25T13:30:00Z',
        actionText: 'Low-GI Alternatives'
      },
      {
        id: 'rec_priya_2',
        category: 'CALORIE_ALERT',
        title: 'Calorie Budget: 230 kcal Remaining',
        message: '1,420 of 1,650 kcal consumed today. Stick to 1 Multigrain Roti with steamed Lauki Sabji and a bowl of yellow Moong Dal to stay in your fat-loss deficit.',
        priority: 'HIGH',
        createdAt: '2026-10-25T13:30:00Z',
        actionText: 'View Dinner Plan'
      },
      {
        id: 'rec_priya_3',
        category: 'MENU_TIP',
        title: 'High-Fiber Blood Sugar Buffer',
        message: 'Add 1 cup of raw cabbage and sprouted moong before your main course to reduce postprandial glucose surges by up to 28%.',
        priority: 'NORMAL',
        createdAt: '2026-10-25T15:00:00Z',
        actionText: 'View Fiber Options'
      }
    ],
    insights: [
      {
        id: 'ins_p1',
        metric: 'SCORE',
        trend: 'UP',
        percentageChange: 11,
        title: 'Glycemic Stability Up 11%',
        description: 'Consistent selection of multigrain breads and lentils kept blood sugar volatility down throughout the week.',
        impact: 'POSITIVE'
      },
      {
        id: 'ins_p2',
        metric: 'FIBER',
        trend: 'DOWN',
        percentageChange: -8,
        title: 'Fiber Under Target by 9g',
        description: 'Current fiber intake at 26g vs 35g recommended for PCOS insulin sensitivity. Prioritize raw mess salads.',
        impact: 'ATTENTION'
      }
    ]
  },
  rahul: {
    user: SEED_RAHUL_USER,
    todayConsumed: {
      calories: 2100,
      protein: 98,
      carbs: 260,
      fat: 58,
      fiber: 28,
      hydrationMl: 2600
    },
    recommendations: [
      {
        id: 'rec_rahul_1',
        category: 'MEDICAL_CAUTION',
        title: 'Hypertension Sodium Alert: Avoid Papad & Pickle',
        message: 'Your sodium intake today has reached 1,850 mg out of the 2,000 mg hypertensive ceiling. Completely avoid salted papad, chips, and mango pickle (achaar) at dinner.',
        priority: 'HIGH',
        createdAt: '2026-10-25T13:30:00Z',
        actionText: 'Low-Sodium Filter'
      },
      {
        id: 'rec_rahul_2',
        category: 'MENU_TIP',
        title: 'Potassium Support: Opt for Fresh Curd & Dal',
        message: 'Choose steamed Arhar Dal and plain fresh curd tonight. Natural potassium helps counterbalance sodium and stabilize blood pressure.',
        priority: 'NORMAL',
        createdAt: '2026-10-25T13:30:00Z',
        actionText: 'View Menu'
      },
      {
        id: 'rec_rahul_3',
        category: 'HYDRATION',
        title: 'Hydration: 600 ml to 3.2L Target',
        message: 'Adequate hydration supports renal sodium excretion and helps keep resting arterial pressure within optimal boundaries.',
        priority: 'NORMAL',
        createdAt: '2026-10-25T15:00:00Z',
        actionText: '+250ml Water'
      }
    ],
    insights: [
      {
        id: 'ins_r1',
        metric: 'CALORIES',
        trend: 'STABLE',
        percentageChange: 1,
        title: 'Maintenance Variance ±2%',
        description: 'Your caloric intake has remained centered at 2,390 kcal over the last 14 days, maintaining target body weight.',
        impact: 'POSITIVE'
      },
      {
        id: 'ins_r2',
        metric: 'SCORE',
        trend: 'UP',
        percentageChange: 6,
        title: 'Sodium Controlled 6/7 Days',
        description: 'Sodium intake was successfully held below the 2,000 mg hypertensive ceiling on 6 days this week.',
        impact: 'POSITIVE'
      }
    ]
  },
  admin: {
    user: SEED_ADMIN_USER,
    todayConsumed: {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      hydrationMl: 0
    },
    recommendations: [
      {
        id: 'rec_adm_1',
        category: 'MENU_TIP',
        title: 'Campus Food Wastage Down 14%',
        message: 'Volumetric portion prediction on rice and dal reduced daily kitchen prep wastage from 64kg to 55kg this week.',
        priority: 'NORMAL',
        createdAt: '2026-10-25T10:00:00Z',
        actionText: 'View Kitchen Stats'
      },
      {
        id: 'rec_adm_2',
        category: 'MEDICAL_CAUTION',
        title: 'Allergen Compliance Check: Gluten Free Stations',
        message: 'Ensure dedicated gluten-free serving spoons for Dal Tadka and Rice during dinner rush for Celiac students.',
        priority: 'HIGH',
        createdAt: '2026-10-25T12:00:00Z',
        actionText: 'Audit Stations'
      }
    ],
    insights: [
      {
        id: 'ins_adm_1',
        metric: 'SCORE',
        trend: 'UP',
        percentageChange: 12,
        title: 'Cohort Nutrition Index: 82.4',
        description: 'Average MBA cohort nutrient density reached 82.4/100, up from 73.6 prior to HealthMate tray intelligence rollout.',
        impact: 'POSITIVE'
      }
    ]
  }
};
