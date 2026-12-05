// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import diagnoses from "./diagnoses.json" with { type: "json" };

// Reasons a commune station refers a patient to hospital.
export const REFERRALS = [
  { reason: "Đau ngực tái diễn, cần đánh giá tim mạch chuyên sâu", diagnosis: diagnoses.chestPain, treatment: "Nitroglycerin ngậm dưới lưỡi 0,5 mg; theo dõi huyết áp 30 phút", urgency: "urgent" },
  { reason: "Đường huyết không kiểm soát dù đã điều trị", diagnosis: diagnoses.uncontrolledGlucose, treatment: "Tư vấn chế độ ăn; tăng liều Metformin", urgency: "routine" },
  { reason: "Khó thở tăng dần, SpO2 92%", diagnosis: diagnoses.worseningBreathing, treatment: "Khí dung Salbutamol 5 mg; thở oxy 2 lít/phút", urgency: "emergency" },
  { reason: "Đau khớp gối kéo dài, cần đánh giá phẫu thuật", diagnosis: diagnoses.persistentKneePain, treatment: "Paracetamol; hướng dẫn tập vận động", urgency: "routine" },
];
