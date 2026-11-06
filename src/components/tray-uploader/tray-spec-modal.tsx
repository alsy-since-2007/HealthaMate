'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Layers, X, Cpu, ShieldCheck, Box, Sliders } from 'lucide-react';
import { TRAY_SPECIFICATIONS } from '@/lib/tray-specs';

interface TraySpecModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TraySpecModal({ isOpen, onClose }: TraySpecModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-[#0b1015] border border-white/10 rounded-3xl max-w-2xl w-full p-6 text-white shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Standard Tray Specs & AI Calibration</h3>
              <p className="text-xs text-gray-400 font-mono">
                {TRAY_SPECIFICATIONS.model} &bull; {TRAY_SPECIFICATIONS.material}
              </p>
            </div>
          </div>

          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Blueprint Overview */}
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-emerald-400 font-bold">Tray Outer Dimensions</span>
            <span className="text-white">
              {TRAY_SPECIFICATIONS.dimensionsCm.length}cm &times; {TRAY_SPECIFICATIONS.dimensionsCm.width}cm &times; {TRAY_SPECIFICATIONS.dimensionsCm.depth}cm
            </span>
          </div>

          <p className="text-xs text-gray-300 leading-relaxed">
            IIM Sambalpur dining halls utilize standardized 5-compartment stainless steel trays. This standard geometry provides fixed reference boundaries, enabling the AI to calculate food surface area ($A$) and depth ($d$) to accurately estimate volume ($V = A \times d$) and weight ($W = V \times \rho$).
          </p>
        </div>

        {/* 5 Compartments Calibration Data */}
        <div className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 block">
            Compartment Area & Depth Calibration
          </span>

          <div className="space-y-2">
            {TRAY_SPECIFICATIONS.compartments.map((comp) => (
              <div
                key={comp.id}
                className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between text-xs font-mono"
              >
                <div>
                  <span className="font-bold text-white block">{comp.label}</span>
                  <span className="text-[11px] text-gray-400">
                    Max Depth: {comp.maxDepthMm}mm &bull; Bulk Density: {comp.densityGperCm3} g/cm&sup3;
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-bold">
                  {comp.areaCm2} cm&sup2;
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Future AI Pipeline Diagram */}
        <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-500/20 space-y-2 text-xs">
          <span className="font-bold text-emerald-300 flex items-center gap-1.5">
            <Cpu className="w-4 h-4 text-emerald-400" />
            Future AI Pipeline Architecture
          </span>
          <div className="text-[11px] text-gray-300 font-mono leading-relaxed space-y-1">
            <div>1. Image Upload &rarr; 2. YOLO Food Detection &rarr; 3. Depth Anything V2</div>
            <div>4. Compartment Area Masking &rarr; 5. Volumetric Integration &rarr; 6. Weight Estimation</div>
            <div>7. Menu-Based Food Resolution &rarr; 8. Nutrition Target Evaluation</div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
          >
            Close Blueprint
          </button>
        </div>
      </motion.div>
    </div>
  );
}
