// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import diagnoses from "./diagnoses.json" with { type: "json" };

// Chronic conditions with the usual long-term treatment at a commune health station.
export const CONDITIONS = [
  { ...diagnoses.bloodPressure, medication: { name: "Amlodipin", dose: "5 mg x 1 lần/ngày" }, minAge: 35 },
  { ...diagnoses.glucose, medication: { name: "Metformin", dose: "500 mg x 2 lần/ngày" }, minAge: 35 },
  { ...diagnoses.lipids, medication: { name: "Atorvastatin", dose: "20 mg x 1 lần/ngày, uống buổi tối" }, minAge: 35 },
  { ...diagnoses.wheezing, medication: { name: "Salbutamol xịt", dose: "2 nhát khi khó thở" }, minAge: 5 },
  { ...diagnoses.reflux, medication: { name: "Omeprazol", dose: "20 mg x 1 lần/ngày trước ăn sáng" }, minAge: 18 },
  { ...diagnoses.kneePain, medication: { name: "Paracetamol", dose: "500 mg khi đau, tối đa 4 lần/ngày" }, minAge: 50 },
  { ...diagnoses.breathing, medication: { name: "Tiotropium hít", dose: "1 lần/ngày" }, minAge: 50 },
];
