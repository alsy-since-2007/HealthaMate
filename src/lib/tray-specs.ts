// Standard IIM Sambalpur 5-Compartment Tray Calibration Specs
export const TRAY_SPECIFICATIONS = {
  model: 'IIM_SAMBALPUR_STANDARD_5_SLOT',
  material: 'Food-Grade Stainless Steel 304',
  dimensionsCm: {
    length: 35.0,
    width: 26.0,
    depth: 3.2
  },
  compartments: [
    { id: 'comp_large_rice', label: 'Primary Carbohydrate Slot (Rice/Biryani)', areaCm2: 240, maxDepthMm: 30, densityGperCm3: 0.85 },
    { id: 'comp_top_dal', label: 'Top Left Circular Katori (Dal/Sambar)', areaCm2: 85, maxDepthMm: 28, densityGperCm3: 1.02 },
    { id: 'comp_top_sabji', label: 'Top Center Katori (Paneer/Vegetable)', areaCm2: 95, maxDepthMm: 28, densityGperCm3: 0.95 },
    { id: 'comp_top_curd', label: 'Top Right Katori (Curd/Dessert/Salad)', areaCm2: 80, maxDepthMm: 26, densityGperCm3: 1.05 },
    { id: 'comp_side_bread', label: 'Side Rectangular Slot (Roti/Phulka)', areaCm2: 150, maxDepthMm: 20, densityGperCm3: 0.45 }
  ]
};
