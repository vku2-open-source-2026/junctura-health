// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import {
  buildAllergyIntolerance, buildCondition, buildEncounter, buildMedicationRequest,
  buildOrganization, buildPatient, buildServiceRequest,
} from "../contracts/fhir/index.mjs";
import { stableUuid } from "../demo/seed-plan.mjs";
import directory from "../pack/units.json" with { type: "json" };

const HL7 = "http://terminology.hl7.org/CodeSystem/";
const CLINIC = "tram-y-te-y";
const HOSPITAL_A = "benh-vien-a";
const HOSPITAL_B = "benh-vien-b";
const reference = (type, id) => ({ reference: `${type}/${id}` });
const organization = id => reference("Organization", id);
const coded = (system, code, text) => ({
  coding: [{ system, code }], text,
});

function patientResources(patient) {
  const { patientId, patientName, sex, birthYear, ward, allergies: [allergy] } = patient;
  return [
    buildPatient({
      id: patientId, name: [{ text: patientName }], gender: sex,
      birthDate: String(birthYear), address: [{ text: ward }],
    }),
    buildAllergyIntolerance({
      id: `allergy-${patientId}`, patient: reference("Patient", patientId),
      code: { text: allergy.substance },
      clinicalStatus: coded(HL7 + "allergyintolerance-clinical", "active", "Đang theo dõi"),
      reaction: [{ manifestation: [{ text: allergy.reaction }], severity: allergy.severity }],
    }),
  ];
}

function encounter(id, subject, provider, start, end, transferred = false) {
  return buildEncounter({
    id, subject, status: "finished", period: { start, ...(end ? { end } : {}) },
    class: { system: HL7 + "v3-ActCode", code: provider === CLINIC ? "AMB" : "IMP" },
    serviceProvider: organization(provider),
    ...(transferred ? { hospitalization: {
      dischargeDisposition: coded(HL7 + "discharge-disposition", "other-hcf", "Chuyển viện"),
    } } : {}),
  }, "transfer-summary");
}

function referral({ id, subject, from, to, reasonCode, priority = "routine", basedOn }) {
  return buildServiceRequest({
    id, subject, intent: "order", status: "active", priority,
    requester: organization(from), performer: [organization(to)], reasonCode,
    ...(basedOn ? { basedOn: [reference("ServiceRequest", basedOn)] } : {}),
  }, "transfer-summary");
}

export function generateFhir(seed, [an, binh], anReferral, anPrescription) {
  const anSubject = reference("Patient", an.patientId);
  const binhSubject = reference("Patient", binh.patientId);
  const binhReferralId = "CT-BINH-CHUYEN-TUYEN";
  const anVisit = an.encounters.at(-1);
  const binhVisit = binh.encounters.at(-1);
  const [earlierBinhVisit] = binh.encounters;
  const conditionStatus = coded(HL7 + "condition-clinical", "active", "Đang diễn tiến");
  return {
    "organizations.json": [CLINIC, HOSPITAL_A, HOSPITAL_B].map(id => buildOrganization({
      id, name: directory.units.find(unit => unit.id === id).name,
      type: [{ coding: [{ system: HL7 + "organization-type", code: "prov" }] }],
    })),
    "an.json": [
      ...patientResources(an),
      encounter(`encounter-${an.patientId}`, anSubject, CLINIC, anVisit.date),
      buildCondition({
        id: `condition-${an.patientId}`, subject: anSubject,
        code: { text: anVisit.diagnosis.name }, clinicalStatus: conditionStatus,
      }),
      referral({
        id: anReferral.referralId, subject: anSubject, from: CLINIC, to: HOSPITAL_A,
        priority: anReferral.urgency, reasonCode: [{ text: anReferral.reason }],
      }),
      buildMedicationRequest({
        // This draft demonstrates the allergy alert with Amoxicillin.
        id: "DT-AMOXICILLIN-AN", subject: anSubject, status: "draft", intent: "order",
        medicationCodeableConcept: { text: "Amoxicillin" }, requester: organization(HOSPITAL_A),
        dispenseRequest: { validityPeriod: { start: anPrescription.issuedAt, end: anPrescription.expiresAt } },
      }),
    ],
    "binh.json": [
      ...patientResources(binh),
      encounter(stableUuid(seed, "clinic", binh.patientId), binhSubject, CLINIC, binhVisit.date),
      encounter(`encounter-${binh.patientId}`, binhSubject, HOSPITAL_A, binhVisit.date, binhVisit.date, true),
      encounter(stableUuid(seed, HOSPITAL_B, binh.patientId), binhSubject, HOSPITAL_B, binhVisit.date),
      buildCondition({
        id: `condition-${binh.patientId}`, subject: binhSubject,
        code: { text: binhVisit.diagnosis.name }, clinicalStatus: conditionStatus,
      }),
      buildCondition({
        id: stableUuid(seed, "condition", binh.patientId, "earlier-visit"), subject: binhSubject,
        code: { text: earlierBinhVisit.diagnosis.name },
      }),
      referral({
        id: binhReferralId, subject: binhSubject, from: CLINIC, to: HOSPITAL_A,
        reasonCode: [{ text: binhVisit.diagnosis.name }],
      }),
      referral({
        id: "CT-BINH-CHUYEN-VIEN", subject: binhSubject, from: HOSPITAL_A, to: HOSPITAL_B,
        basedOn: binhReferralId, reasonCode: [{ text: "qua-tai" }],
      }),
      buildMedicationRequest({
        id: stableUuid(seed, "prescription", binh.patientId), subject: binhSubject, status: "active", intent: "order",
        medicationCodeableConcept: { text: "Salbutamol dạng hít" }, requester: organization(HOSPITAL_B),
      }),
    ],
  };
}
