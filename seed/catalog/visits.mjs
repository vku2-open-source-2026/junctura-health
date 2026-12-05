// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import diagnoses from "./diagnoses.json" with { type: "json" };

export const VISITS = [
  { reason: "Sốt, ho, đau họng", diagnosis: diagnoses.coldSymptoms },
  { reason: "Đi ngoài phân lỏng nhiều lần", diagnosis: diagnoses.diarrhea },
  { reason: "Đau thượng vị sau ăn", diagnosis: diagnoses.stomachPain },
  { reason: "Đau thắt lưng khi mang vác", diagnosis: diagnoses.backPain },
  { reason: "Đau đầu, chóng mặt", diagnosis: diagnoses.headache },
  { reason: "Tái khám định kỳ", diagnosis: null },
];
