"use client";

import React, { useState, useEffect, useRef, useCallback, use } from "react";
import RegisterPage from "../page";
import ConsultantRegistrationForm from "@/components/forms/ConsultantRegistrationForm";
import { RegistrationClosedNotice } from "@/components/forms/RegistrationClosedNotice";
import { useRegistrationClosed } from "@/hooks/useRegistrationClosed";
import {
  isRegistrationClosed,
  REGISTRATION_CLOSED_MESSAGE,
} from "@/lib/registration-deadline";
import {
  Building2,
  Phone,
  Mail,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Printer,
  ExternalLink,
  RefreshCw,
  Send,
  HelpCircle,
  Copy,
  ArrowRight,
  Package,
  Truck,
  Plus,
  X,
  Users,
  Wrench,
  Globe,
  FileText,
  Trash2,
  MapPin,
  Clock,
  Save,
  Download,
} from "lucide-react";
import Link from "next/link";
import {
  generateSingleSupplierPdfHtml,
  openPdfWindow,
} from "@/lib/registry-pdf-helpers";
import { IQuestionnaireData, IFormSection, IFormQuestion } from "@/types/questionnaire";
import {
  SUPPLIER_MATERIALS,
  SRI_LANKA_PROVINCES,
  PROVINCE_DISTRICT_MAP,
  SriLankaProvince,
} from "@/lib/questionnaire-types";
import { LocationMapPicker } from "@/components/LocationMapPicker";

type Language = "en" | "si" | "ta";

const TRANSLATIONS = {
  en: {
    govSriLanka: "Government of Sri Lanka",
    rda: "Road Development Authority",
    formCode: "FORM 02",
    formTitle: "Materials, Labour & Equipment Supplier Registration",
    formDesc: "Official institutional questionnaire for materials, labour, and equipment suppliers under the Inclusive Connectivity and Development Project (ICDP).",
    instructions: "Please fill in all mandatory fields with verified institutional data. Once submitted, your registration reference will be immediately generated.",

    // Section 1
    sec1Title: "1. Supplier Organization & Location Details",
    sec1Desc: "All mandatory fields below are required. Each organization must register using a unique email address.",
    q1Label: "Company Name",
    q1Help: "Official registered corporate or commercial trading name.",
    q1Placeholder: "e.g. Lanka Ready-Mix & Asphalt Products (Pvt) Ltd",
    q2Label: "Organization Contact Telephone / Mobile Number",
    q2Help: "Active official contact number for institutional correspondence (e.g., +94 11 234 5678 or 077 123 4567).",
    q2Placeholder: "+94 11 234 5678 / 077 123 4567",
    q3Label: "Official Organization Email Address (Unique)",
    q3Help: "Primary verified email. Official registration confirmation and tracking reference will be dispatched to this address. Must be unique per supplier.",
    q3Placeholder: "e.g., supplier@organization.lk",
    emailUniqueNote: "Verified unique institutional email requirement enforced.",
    locationAddressLabel: "Location Address",
    locationAddressPlaceholder: "Physical address of manufacturing plant, quarry, or central distribution warehouse...",
    provinceLabel: "Province",
    provincePrompt: "— Select Province —",
    districtLabel: "District",
    districtPrompt: "— Select District —",

    // Section 3: Matters for Discussion
    sec11Title: "3. Matters for Discussion",
    sec11Question: "Do you have any specific matters, concerns or suggestions that you would like to be discussed during the Early Market Engagement Workshop? (Optional)",
    sec11Desc: "Please add each matter, concern, or suggestion separately below. Participants are encouraged to share topics relating to market conditions, technical requirements, procurement arrangements, implementation challenges, or other issues relevant to ICDP activities.",
    matterBadgePrefix: "Matter / Suggestion #",
    matterPlaceholderPrefix: "Enter specific matter, concern, or suggestion #",
    addMatterBtn: "+ Add Another Matter / Suggestion",
    addMatterHelp: "You can add multiple separate discussion matters as needed",

    // Section 2
    sec2Title: "2. Supplier Details",
    sec2Desc: "Select your supplier category and provide specific operational capacity details.",
    supplierTypeLabel: "Supplier Type",
    supplierTypeHelp: "Please select the primary supply category provided by your organization (Material, Labour, or Equipment).",
    selectSupplierTypePrompt: "-- Select Supplier Type --",
    optMaterial: "Material (Bitumen, asphalt premix, aggregate, cement, steel, etc.)",
    optLabour: "Labour (Skilled/unskilled labour force, site crews, technical personnel)",
    optEquipment: "Equipment (Heavy machinery, pavers, rollers, excavators, transport fleet)",

    // Material Details
    matCallout: "Please provide details of the materials you supply and your production/supply capacity.",
    matSelectLabel: "Please select the material(s) you supply * (Multiple selection allowed)",
    materials: {
      "Bitumen / Asphalt": "Bitumen / Asphalt",
      "Sand": "Sand",
      "Cement": "Cement",
      "Aggregates": "Aggregates",
      "Steel": "Steel",
      "Soil": "Soil",
      "Other": "Other",
    } as Record<string, string>,
    specifyOther: "Specify Other Supplied Material(s) *",
    addMoreOtherPrompt: "Add one or more material types",
    otherPlaceholderFirst: "If Other, please specify your material type...",
    otherPlaceholderNext: "Additional material #",
    addAnotherMaterial: "Add another material",
    annualCapacityTitle: "Annual Supply Capacity & Rates",
    annualCapacityHelp: "Specify annual production or supply capacity with its unit (e.g. MT per year), and enter the unit rate with its selected unit.",
    colMaterial: "Material",
    colCapacity: "Annual Capacity (Quantity & Unit)",
    colRate: "Rate & Unit",
    quantityPlaceholder: "Quantity (e.g. 50,000)",
    unitPlaceholder: "Unit (e.g. MT per year)",
    ratePlaceholder: "Rate (e.g. 4,500)",

    // Labour Details
    labourCallout: "Please provide details of the labour categories supplied by your organization and available workforce capacity.",
    labourSelectLabel: "Please select the labour category(ies) you supply * (Multiple selection allowed)",
    labourCategories: {
      "Skilled": { label: "Skilled Labour", desc: "Certified masons, carpenters, bar benders, equipment operators, electricians, welders, etc." },
      "Semi-Skilled": { label: "Semi-Skilled Labour", desc: "Trades assistants, experienced site hands, machine attendants, concrete placement crew." },
      "Unskilled": { label: "Unskilled Labour", desc: "General manual construction labour, earthwork/excavation workforce, site clearing crew." },
    } as Record<string, { label: string; desc: string }>,
    labourCapacityTitle: "Workforce Capacity & Daily Rates",
    labourCapacityHelp: "Specify available personnel count, daily wage/rate (LKR per day), and key trades provided.",
    colLabourCategory: "Labour Category",
    colAvailableWorkforce: "Available Workforce (Personnel Count)",
    colDailyRate: "Daily Rate (LKR / Day)",
    colKeyTrades: "Key Trades / Specialization",
    workforcePlaceholder: "e.g. 25 workers",
    dailyRatePlaceholder: "e.g. 4,500 / day",
    tradesPlaceholder: "e.g. Masons, Carpenters",

    // Equipment Details
    equipCallout: "Please provide details of the construction machinery and equipment supplied by your organization, including capacity and available city/location.",
    equipInventoryTitle: "Equipment / Machinery Inventory",
    equipInventoryHelp: "Specify equipment name, capacity, and available city",
    colEquipName: "Equipment Name",
    colEquipCapacity: "Capacity",
    colEquipCity: "Available City",
    equipNamePlaceholder: "e.g. Excavator, Motor Grader, Asphalt Paver",
    equipCapacityPlaceholder: "e.g. 20 Ton, 1.2 cu.m, 200 HP",
    equipCityPlaceholder: "e.g. Colombo, Kandy, Kurunegala",
    addAnotherEquip: "Add Another Equipment",

    // Bottom
    govNotice: "Official Government Filing • Democratic Socialist Republic of Sri Lanka",
    submitBtn: "Submit Supplier Registration",
    submittingBtn: "Filing Registration...",
    copyright: "© 2026 Road Development Authority (RDA). Inclusive Connectivity and Development Project (ICDP).",

    // Receipt
    receiptTitle: "Thank You for Your Submission!",
    receiptDesc: "Your official supplier registration has been successfully recorded in the Road Development Authority system.",
    receiptVerified: "VERIFIED FILING",
    receiptRefPrompt: "Keep this official reference number for all institutional correspondence.",
    receiptOrgName: "Organization Name",
    receiptSupplierType: "Supplier Type",
    receiptContactNumber: "Contact Number",
    receiptEmail: "Registered Email",
    receiptTimestamp: "Filing Timestamp",
    receiptMaterials: "Materials Supplied",
    receiptLabour: "Labour Categories Supplied",
    receiptEquip: "Equipment / Machinery Supplied",
    receiptPrintBtn: "Print Official Receipt",
    receiptSubmitAnother: "Submit Another",
  },
  si: {
    govSriLanka: "ශ්‍රී ලංකා රජය",
    rda: "මාර්ග සංවර්ධන අධිකාරිය",
    formCode: "ආකෘති පත්‍රය 02",
    formTitle: "ද්‍රව්‍ය, ශ්‍රම සහ උපකරණ සැපයුම්කරුවන් ලියාපදිංචි කිරීම",
    formDesc: "අන්තර්කරණීය සම්බන්ධතා සහ සංවර්ධන ව්‍යාපෘතිය (ICDP) යටතේ ද්‍රව්‍ය, ශ්‍රම සහ උපකරණ සැපයුම්කරුවන් ලියාපදිංචි කිරීමේ නිල ආකෘති පත්‍රය.",
    instructions: "කරුණාකර සියලුම අනිවාර්ය ක්ෂේත්‍ර නිවැරදි ආයතනික තොරතුරු සහිතව පුරවන්න. ඉදිරිපත් කළ පසු ඔබගේ නිල ලියාපදිංචි යොමු අංකය වහාම නිකුත් කෙරේ.",

    // Section 1
    sec1Title: "1. සැපයුම්කරු ආයතනික සහ ස්ථානීය තොරතුරු",
    sec1Desc: "පහත දැක්වෙන සියලුම අනිවාර්ය තොරතුරු සම්පූර්ණ කළ යුතුය. එක් එක් ආයතනය අනන්‍ය විද්‍යුත් තැපැල් ලිපිනයක් භාවිතා කළ යුතුය.",
    q1Label: "සමාගමේ නම",
    q1Help: "නිල වශයෙන් ලියාපදිංචි කළ ආයතනික හෝ වෙළඳ නාමය.",
    q1Placeholder: "උදා: ලංකා රෙඩි-මික්ස් ඇන්ඩ් ඇස්ෆෝල්ට් ප්‍රොඩක්ට්ස් (පුද්) සමාගම",
    q2Label: "ආයතනික දුරකථන / ජංගම දුරකථන අංකය",
    q2Help: "නිල ලිපිගනුදෙනු සඳහා වලංගු දුරකථන අංකය (උදා: +94 11 234 5678 හෝ 077 123 4567).",
    q2Placeholder: "+94 11 234 5678 / 077 123 4567",
    q3Label: "නිල ආයතනික විද්‍යුත් තැපැල් ලිපිනය (අනන්‍ය)",
    q3Help: "ප්‍රධාන විද්‍යුත් තැපැල් ලිපිනය. නිල ලියාපදිංචි කිරීමේ තහවුරු කිරීම සහ යොමු අංකය මෙම ලිපිනයට එවනු ලැබේ. එක් එක් සැපයුම්කරු සඳහා අනන්‍ය විය යුතුය.",
    q3Placeholder: "උදා: supplier@organization.lk",
    emailUniqueNote: "සත්‍යාපිත අනන්‍ය ආයතනික විද්‍යුත් තැපෑල අනිවාර්ය වේ.",
    locationAddressLabel: "ස්ථානයේ ලිපිනය",
    locationAddressPlaceholder: "නිෂ්පාදන බලාගාරයේ, ගල්වලේ, හෝ මධ්‍යම බෙදාහැරීමේ ගබඩාවේ භෞතික ලිපිනය...",
    provinceLabel: "පළාත",
    provincePrompt: "— පළාත තෝරන්න —",
    districtLabel: "දිස්ත්‍රික්කය",
    districtPrompt: "— දිස්ත්‍රික්කය තෝරන්න —",

    // Section 3: Matters for Discussion
    sec11Title: "3. සාකච්ඡාව සඳහා වන කරුණු",
    sec11Question: "මුල් වෙළඳපල සහභාගීත්ව වැඩමුළුවේදී සාකච්ඡා කිරීමට ඔබ කැමති කිසියම් විශේෂිත කරුණක්, ගැටලුවක් හෝ යෝජනාවක් තිබේද? (විකල්ප)",
    sec11Desc: "කරුණාකර එක් එක් කරුණ, ගැටලුව හෝ යෝජනාව පහතින් වෙන වෙනම එක් කරන්න. වෙළඳපල තත්ත්වයන්, තාක්ෂණික අවශ්‍යතා, ප්‍රසම්පාදන විධිවිධාන, ක්‍රියාත්මක කිරීමේ අභියෝග හෝ ICDP ක්‍රියාකාරකම් වලට අදාළ වෙනත් කරුණු බෙදා ගැනීමට සහභාගිවන්නන් දිරිමත් කරනු ලැබේ.",
    matterBadgePrefix: "කරුණ / යෝජනාව #",
    matterPlaceholderPrefix: "විශේෂිත කරුණ, ගැටලුව හෝ යෝජනාව ඇතුළත් කරන්න #",
    addMatterBtn: "+ තවත් කරුණක් / යෝජනාවක් එක් කරන්න",
    addMatterHelp: "අවශ්‍ය පරිදි වෙන වෙනම සාකච්ඡා කරුණු කිහිපයක් එක් කළ හැක",

    // Section 2
    sec2Title: "2. සැපයුම්කරුගේ තොරතුරු",
    sec2Desc: "ඔබගේ සැපයුම්කරු කාණ්ඩය තෝරා මෙහෙයුම් ධාරිතාව පිළිබඳ නිශ්චිත තොරතුරු සපයන්න.",
    supplierTypeLabel: "සැපයුම්කරු වර්ගය",
    supplierTypeHelp: "කරුණාකර ඔබගේ ආයතනය සපයන ප්‍රධාන සැපයුම් කාණ්ඩය තෝරන්න (ද්‍රව්‍ය, ශ්‍රමය, හෝ උපකරණ).",
    selectSupplierTypePrompt: "-- සැපයුම්කරු වර්ගය තෝරන්න --",
    optMaterial: "ද්‍රව්‍ය (බිටුමින්, ඇස්ෆෝල්ට් ප්‍රිමික්ස්, ඇග්‍රිගේට්ස්, සිමෙන්ති, වානේ, ආදිය)",
    optLabour: "ශ්‍රමය (පුහුණු/නුපුහුණු ශ්‍රම බලකාය, වැඩබිම් සේවකයින්, කාර්මික ශිල්පීන්)",
    optEquipment: "උපකරණ (බර යන්ත්‍රෝපකරණ, පේවර්, රෝලර්, එක්ස්කැවේටර්, ප්‍රවාහන රථ)",

    // Material Details
    matCallout: "ඔබ සපයන ද්‍රව්‍ය සහ ඔබගේ නිෂ්පාදන/සැපයුම් ධාරිතාව පිළිබඳ විස්තර සපයන්න.",
    matSelectLabel: "කරුණාකර ඔබ සපයන ද්‍රව්‍ය තෝරන්න * (බහුවිධ තේරීම් කළ හැක)",
    materials: {
      "Bitumen / Asphalt": "බිටුමින් / ඇස්ෆෝල්ට්",
      "Sand": "වැලි",
      "Cement": "සිමෙන්ති",
      "Aggregates": "ගල් / ඇග්‍රිගේට්ස්",
      "Steel": "වානේ / කම්බි",
      "Soil": "පස්",
      "Other": "වෙනත්",
    } as Record<string, string>,
    specifyOther: "වෙනත් සපයන ද්‍රව්‍ය සඳහන් කරන්න *",
    addMoreOtherPrompt: "ද්‍රව්‍ය වර්ග එකක් හෝ කිහිපයක් එක් කරන්න",
    otherPlaceholderFirst: "වෙනත් නම්, කරුණාකර ඔබගේ ද්‍රව්‍ය වර්ගය සඳහන් කරන්න...",
    otherPlaceholderNext: "අමතර ද්‍රව්‍යය #",
    addAnotherMaterial: "තවත් ද්‍රව්‍යයක් එක් කරන්න",
    annualCapacityTitle: "වාර්ෂික සැපයුම් ධාරිතාව සහ මිල ගණන්",
    annualCapacityHelp: "ඒකකය සමඟ වාර්ෂික නිෂ්පාදන හෝ සැපයුම් ධාරිතාව සඳහන් කරන්න (උදා: මෙ.ටොන්/වසරකට), සහ තෝරාගත් ඒකකයට අදාළ මිල සඳහන් කරන්න.",
    colMaterial: "ද්‍රව්‍යය",
    colCapacity: "වාර්ෂික ධාරිතාව (ප්‍රමාණය සහ ඒකකය)",
    colRate: "මිල සහ ඒකකය",
    quantityPlaceholder: "ප්‍රමාණය (උදා: 50,000)",
    unitPlaceholder: "ඒකකය (උදා: මෙ.ටොන්/වසරකට)",
    ratePlaceholder: "මිල (උදා: 4,500)",

    // Labour Details
    labourCallout: "ඔබගේ ආයතනය සපයන ශ්‍රම කාණ්ඩ සහ පවතින ශ්‍රම බලකා ධාරිතාව පිළිබඳ විස්තර සපයන්න.",
    labourSelectLabel: "කරුණාකර ඔබ සපයන ශ්‍රම කාණ්ඩ තෝරන්න * (බහුවිධ තේරීම් කළ හැක)",
    labourCategories: {
      "Skilled": { label: "පුහුණු ශ්‍රමය", desc: "සහතිකලත් මේසන්වරුන්, වඩු කාර්මිකයින්, බාර් බෙන්ඩර්වරුන්, යන්ත්‍ර ක්‍රියාකරුවන්, විදුලි කාර්මිකයින් ආදී." },
      "Semi-Skilled": { label: "අර්ධ පුහුණු ශ්‍රමය", desc: "වෘත්තීය සහයකයින්, පළපුරුදු වැඩබිම් සේවකයින්, යන්ත්‍ර සහයකයින්, කොන්ක්‍රීට් කණ්ඩායම්." },
      "Unskilled": { label: "නුපුහුණු ශ්‍රමය", desc: "සාමාන්‍ය ඉදිකිරීම් ශ්‍රමිකයින්, පස් කැපීමේ/හාරීමේ ශ්‍රමිකයින්, වැඩබිම් පිරිසිදු කිරීමේ සේවකයින්." },
    } as Record<string, { label: string; desc: string }>,
    labourCapacityTitle: "ශ්‍රම බලකා ධාරිතාව සහ දෛනික වැටුප්",
    labourCapacityHelp: "පවතින සේවක සංඛ්‍යාව, දෛනික වැටුප (රුපියල් වලින්), සහ සපයන ප්‍රධාන වෘත්තීන් සඳහන් කරන්න.",
    colLabourCategory: "ශ්‍රම කාණ්ඩය",
    colAvailableWorkforce: "පවතින සේවක සංඛ්‍යාව (පුද්ගල සංඛ්‍යාව)",
    colDailyRate: "දෛනික වැටුප (රු. / දිනකට)",
    colKeyTrades: "ප්‍රධාන වෘත්තීන් / විශේෂඥතා",
    workforcePlaceholder: "උදා: සේවකයින් 25",
    dailyRatePlaceholder: "උදා: 4,500 / දිනකට",
    tradesPlaceholder: "උදා: මේසන්, වඩු කාර්මික",

    // Equipment Details
    equipCallout: "ඔබගේ ආයතනය සපයන ඉදිකිරීම් යන්ත්‍රෝපකරණ සහ උපකරණ, ඒවායේ ධාරිතාව සහ පවතින නගරය පිළිබඳ විස්තර සපයන්න.",
    equipInventoryTitle: "උපකරණ / යන්ත්‍රෝපකරණ ලැයිස්තුව",
    equipInventoryHelp: "උපකරණයේ නම, ධාරිතාව සහ පවතින නගරය සඳහන් කරන්න",
    colEquipName: "උපකරණයේ නම",
    colEquipCapacity: "ධාරිතාව",
    colEquipCity: "පවතින නගරය",
    equipNamePlaceholder: "උදා: එක්ස්කැවේටර්, මෝටර් ග්‍රේඩර්, ඇස්ෆෝල්ට් පේවර්",
    equipCapacityPlaceholder: "උදා: ටොන් 20, ඝන මීටර් 1.2, අශ්වබල 200",
    equipCityPlaceholder: "උදා: කොළඹ, මහනුවර, කුරුණෑගල",
    addAnotherEquip: "වෙනත් උපකරණයක් එක් කරන්න",

    // Bottom
    govNotice: "නිල රජයේ ලේඛනගත කිරීම • ශ්‍රී ලංකා ප්‍රජාතාන්ත්‍රික සමාජවාදී ජනරජය",
    submitBtn: "සැපයුම්කරු ලියාපදිංචිය ඉදිරිපත් කරන්න",
    submittingBtn: "ලියාපදිංචි කරමින් පවතී...",
    copyright: "© 2026 මාර්ග සංවර්ධන අධිකාරිය (RDA). අන්තර්කරණීය සම්බන්ධතා සහ සංවර්ධන ව්‍යාපෘතිය (ICDP).",

    // Receipt
    receiptTitle: "ඔබගේ ලියාපදිංචිය සාර්ථකයි!",
    receiptDesc: "ඔබගේ නිල සැපයුම්කරු ලියාපදිංචිය මාර්ග සංවර්ධන අධිකාරී පද්ධතියෙහි සාර්ථකව සටහන් කර ඇත.",
    receiptVerified: "සත්‍යාපිත ලියාපදිංචිය",
    receiptRefPrompt: "සියලුම ආයතනික ලිපිගනුදෙනු සඳහා මෙම නිල යොමු අංකය සුරක්ෂිතව තබා ගන්න.",
    receiptOrgName: "ආයතනයේ නම",
    receiptSupplierType: "සැපයුම්කරු වර්ගය",
    receiptContactNumber: "දුරකථන අංකය",
    receiptEmail: "ලියාපදිංචි විද්‍යුත් තැපෑල",
    receiptTimestamp: "ලියාපදිංචි කළ වේලාව",
    receiptMaterials: "සපයන ද්‍රව්‍ය",
    receiptLabour: "සපයන ශ්‍රම කාණ්ඩ",
    receiptEquip: "සපයන උපකරණ / යන්ත්‍රෝපකරණ",
    receiptPrintBtn: "නිල රිසිට්පත මුද්‍රණය කරන්න",
    receiptSubmitAnother: "වෙනත් ලියාපදිංචියක් සිදු කරන්න",
  },
  ta: {
    govSriLanka: "இலங்கை அரசாங்கம்",
    rda: "வீதி அபிவிருத்தி அதிகாரசபை",
    formCode: "படிவம் 02",
    formTitle: "பொருட்கள், தொழிலாளர் மற்றும் உபகரண விநியோகஸ்தர் பதிவு",
    formDesc: "உள்ளடக்கிய இணைப்பு மற்றும் அபிவிருத்தி திட்டத்தின் (ICDP) கீழ் பொருட்கள், தொழிலாளர் மற்றும் உபகரண விநியோகஸ்தர்களுக்கான உத்தியோகபூர்வ பதிவு படிவம்.",
    instructions: "அனைத்து கட்டாய புலங்களையும் சரியான நிறுவன விபரங்களுடன் நிரப்பவும். சமர்ப்பித்தவுடன் உங்கள் பதிவு குறிப்பு எண் உடனடியாக வழங்கப்படும்.",

    // Section 1
    sec1Title: "1. விநியோகஸ்தர் நிறுவனம் மற்றும் அமைவிட விபரங்கள்",
    sec1Desc: "கீழே உள்ள அனைத்து கட்டாய புலங்களும் நிரப்பப்பட வேண்டும். ஒவ்வொரு நிறுவனமும் தனித்துவமான மின்னஞ்சல் முகவரியைப் பயன்படுத்த வேண்டும்.",
    q1Label: "நிறுவனத்தின் பெயர்",
    q1Help: "உத்தியோகபூர்வமாக பதிவு செய்யப்பட்ட நிறுவன அல்லது வர்த்தக பெயர்.",
    q1Placeholder: "உதா: லங்கா ரெடி-மிக்ஸ் & அஸ்பால்ட் தயாரிப்புகள் (பிரைவேட்) லிமிடெட்",
    q2Label: "நிறுவன தொடர்பு தொலைபேசி / கைபேசி எண்",
    q2Help: "உத்தியோகபூர்வ தொடர்புகளுக்கான தொலைபேசி எண் (உதா: +94 11 234 5678 அல்லது 077 123 4567).",
    q2Placeholder: "+94 11 234 5678 / 077 123 4567",
    q3Label: "உத்தியோகபூர்வ மின்னஞ்சல் முகவரி (தனித்துவமானது)",
    q3Help: "முக்கிய மின்னஞ்சல் முகவரி. உத்தியோகபூர்வ உறுதிப்படுத்தல் மற்றும் குறிப்பு எண் இந்த முகவரிக்கு அனுப்பப்படும். ஒவ்வொரு விநியோகஸ்தருக்கும் தனித்துவமாக இருக்க வேண்டும்.",
    q3Placeholder: "உதா: supplier@organization.lk",
    emailUniqueNote: "சரிபார்க்கப்பட்ட தனித்துவமான நிறுவன மின்னஞ்சல் அவசியம்.",
    locationAddressLabel: "அமைவிட முகவரி",
    locationAddressPlaceholder: "உற்பத்தி ஆலை, குவாரி அல்லது மத்திய விநியோகக் கிடங்கின் முகவரி...",
    provinceLabel: "மாகாணம்",
    provincePrompt: "— மாகாணத்தைத் தேர்ந்தெடுக்கவும் —",
    districtLabel: "மாவட்டம்",
    districtPrompt: "— மாவட்டத்தைத் தேர்ந்தெடுக்கவும் —",

    // Section 3: Matters for Discussion
    sec11Title: "3. கலந்துரையாடலுக்கான விடயங்கள்",
    sec11Question: "ஆரம்ப சந்தை ஈடுபாட்டுப் பட்டறையின் போது கலந்துரையாட விரும்பும் ஏதேனும் குறிப்பிட்ட விடயங்கள், கவலைகள் அல்லது பரிந்துரைகள் உங்களிடம் உள்ளதா? (விருப்பமானது)",
    sec11Desc: "தயவுசெய்து ஒவ்வொரு விடயம், கவலை அல்லது பரிந்துரையையும் தனித்தனியாக கீழே சேர்க்கவும். சந்தை நிலைமைகள், தொழில்நுட்ப தேவைகள், கொள்முதல் ஏற்பாடுகள், செயல்படுத்தல் சவால்கள் அல்லது ICDP நடவடிக்கைகளுக்கு தொடர்புடைய பிற விடயங்களை பகிர்ந்துகொள்ள ஊக்குவிக்கப்படுகிறீர்கள்.",
    matterBadgePrefix: "விடயம் / பரிந்துரை #",
    matterPlaceholderPrefix: "குறிப்பிட்ட விடயம், கவலை அல்லது பரிந்துரையை உள்ளிடவும் #",
    addMatterBtn: "+ மற்றொரு விடயம் / பரிந்துரையைச் சேர்க்கவும்",
    addMatterHelp: "தேவைக்கேற்ப பல தனித்தனி விவாத விடயங்களை நீங்கள் சேர்க்கலாம்",

    // Section 2
    sec2Title: "2. விநியோகஸ்தர் விபரங்கள்",
    sec2Desc: "உங்கள் விநியோகஸ்தர் வகையைத் தேர்ந்தெடுத்து விபரங்களை வழங்கவும்.",
    supplierTypeLabel: "விநியோகஸ்தர் வகை",
    supplierTypeHelp: "உங்கள் நிறுவனம் வழங்கும் முதன்மை விநியோக வகையைத் தேர்ந்தெடுக்கவும் (பொருட்கள், தொழிலாளர் அல்லது உபகரணங்கள்).",
    selectSupplierTypePrompt: "-- விநியோகஸ்தர் வகையைத் தேர்ந்தெடுக்கவும் --",
    optMaterial: "பொருட்கள் (பிற்றுமின், நிலக்கீல், மணல், சீமெந்து, எஃகு போன்றவை)",
    optLabour: "தொழிலாளர் (திறமையான/திறமையற்ற தொழிலாளர்கள், தளப் பணியாளர்கள்)",
    optEquipment: "உபகரணங்கள் (கனரக இயந்திரங்கள், பேவர்கள், ரோலர்கள், அகழ்வாராய்ச்சிகள்)",

    // Material Details
    matCallout: "நீங்கள் வழங்கும் பொருட்கள் மற்றும் உங்கள் உற்பத்தி/விநியோக திறன் பற்றிய விபரங்களை வழங்கவும்.",
    matSelectLabel: "நீங்கள் வழங்கும் பொருள்(களை) தேர்ந்தெடுக்கவும் * (ஒன்றுக்கு மேற்பட்ட தேர்வு அனுமதிக்கப்படுகிறது)",
    materials: {
      "Bitumen / Asphalt": "பிற்றுமின் / நிலக்கீல்",
      "Sand": "மணல்",
      "Cement": "சீமெந்து",
      "Aggregates": "சரளை / அக்ரிகேட்ஸ்",
      "Steel": "எஃகு (ஸ்டீல்)",
      "Soil": "மண்",
      "Other": "பிற",
    } as Record<string, string>,
    specifyOther: "பிற வழங்கப்பட்ட பொருள்(களை) குறிப்பிடவும் *",
    addMoreOtherPrompt: "ஒன்று அல்லது அதற்கு மேற்பட்ட பொருள் வகைகளைச் சேர்க்கவும்",
    otherPlaceholderFirst: "பிற என்றால், தயவுசெய்து உங்கள் பொருள் வகையைக் குறிப்பிடவும்...",
    otherPlaceholderNext: "கூடுதல் பொருள் #",
    addAnotherMaterial: "மற்றொரு பொருளைச் சேர்க்கவும்",
    annualCapacityTitle: "வருடாந்த விநியோக திறன் மற்றும் கட்டணங்கள்",
    annualCapacityHelp: "வருடாந்த உற்பத்தி அல்லது விநியோக திறனை அதன் அலகுகளுடன் குறிப்பிடவும், தேர்ந்தெடுக்கப்பட்ட அலகிற்கான கட்டணத்தை உள்ளிடவும்.",
    colMaterial: "பொருள்",
    colCapacity: "வருடாந்த திறன் (அளவு & அலகு)",
    colRate: "கட்டணம் & அலகு",
    quantityPlaceholder: "அளவு (உதா: 50,000)",
    unitPlaceholder: "அலகு (உதா: MT/வருடம்)",
    ratePlaceholder: "கட்டணம் (உதா: 4,500)",

    // Labour Details
    labourCallout: "உங்கள் நிறுவனம் வழங்கும் தொழிலாளர் பிரிவுகள் மற்றும் கிடைக்கக்கூடிய பணியாளர்களின் விபரங்களை வழங்கவும்.",
    labourSelectLabel: "நீங்கள் வழங்கும் தொழிலாளர் பிரிவை தேர்ந்தெடுக்கவும் * (ஒன்றுக்கு மேற்பட்ட தேர்வு அனுமதிக்கப்படுகிறது)",
    labourCategories: {
      "Skilled": { label: "திறமையான தொழிலாளர்", desc: "மேசன், தச்சர், பார் பெண்டர், இயந்திர ஆபரேட்டர்கள், எலக்ட்ரீஷியன்கள் போன்றவை." },
      "Semi-Skilled": { label: "அரை-திறமையான தொழிலாளர்", desc: "தொழில் உதவியாளர்கள், அனுபவமிக்க தளப் பணியாளர்கள், கான்கிரீட் குழு." },
      "Unskilled": { label: "திறமையற்ற தொழிலாளர்", desc: "பொது கட்டுமானத் தொழிலாளர்கள், மண் அகழ்வுப் பணியாளர்கள், தள துப்புரவுப் பணியாளர்கள்." },
    } as Record<string, { label: string; desc: string }>,
    labourCapacityTitle: "பணியாளர் திறன் மற்றும் தினசரி கட்டணங்கள்",
    labourCapacityHelp: "கிடைக்கக்கூடிய பணியாளர்களின் எண்ணிக்கை, தினசரி ஊதியம் மற்றும் முக்கிய தொழில்களைக் குறிப்பிடவும்.",
    colLabourCategory: "தொழிலாளர் பிரிவு",
    colAvailableWorkforce: "கிடைக்கும் பணியாளர்கள் (எண்ணிக்கை)",
    colDailyRate: "தினசரி கட்டணம் (ரூ. / நாள்)",
    colKeyTrades: "முக்கிய தொழில்கள் / நிபுணத்துவம்",
    workforcePlaceholder: "உதா: 25 தொழிலாளர்கள்",
    dailyRatePlaceholder: "உதா: 4,500 / நாள்",
    tradesPlaceholder: "உதா: மேசன், தச்சர்",

    // Equipment Details
    equipCallout: "உங்கள் நிறுவனம் வழங்கும் கட்டுமான இயந்திரங்கள் மற்றும் உபகரணங்களின் திறன் மற்றும் கிடைக்கும் நகரம் பற்றிய விபரங்களை வழங்கவும்.",
    equipInventoryTitle: "உபகரணங்கள் / இயந்திரங்களின் பட்டியல்",
    equipInventoryHelp: "உபகரணத்தின் பெயர், திறன் மற்றும் கிடைக்கும் நகரத்தைக் குறிப்பிடவும்",
    colEquipName: "உபகரணத்தின் பெயர்",
    colEquipCapacity: "திறன்",
    colEquipCity: "கிடைக்கும் நகரம்",
    equipNamePlaceholder: "உதா: அகழ்வாராய்ச்சி (Excavator), பேவர் (Paver)",
    equipCapacityPlaceholder: "உதா: 20 டன், 1.2 cu.m, 200 HP",
    equipCityPlaceholder: "உதா: கொழும்பு, கண்டி, குருநாகல்",
    addAnotherEquip: "மற்றொரு உபகரணத்தைச் சேர்க்கவும்",

    // Bottom
    govNotice: "உத்தியோகபூர்வ அரச பதிவு • இலங்கை ஜனநாயக சோசலிச குடியரசு",
    submitBtn: "விநியோகஸ்தர் பதிவை சமர்ப்பிக்கவும்",
    submittingBtn: "பதிவு செய்யப்படுகிறது...",
    copyright: "© 2026 வீதி அபிவிருத்தி அதிகாரசபை (RDA). உள்ளடக்கிய இணைப்பு மற்றும் அபிவிருத்தி திட்டம் (ICDP).",

    // Receipt
    receiptTitle: "உங்கள் சமர்ப்பிப்பிற்கு நன்றி!",
    receiptDesc: "உங்கள் உத்தியோகபூர்வ விநியோகஸ்தர் பதிவு வீதி அபிவிருத்தி அதிகாரசபை அமைப்பில் வெற்றிகரமாக பதிவு செய்யப்பட்டுள்ளது.",
    receiptVerified: "சரிபார்க்கப்பட்ட பதிவு",
    receiptRefPrompt: "அனைத்து உத்தியோகபூர்வ தொடர்புகளுக்கும் இந்த குறிப்பு எண்ணை வைத்திருக்கவும்.",
    receiptOrgName: "நிறுவனத்தின் பெயர்",
    receiptSupplierType: "விநியோகஸ்தர் வகை",
    receiptContactNumber: "தொடர்பு எண்",
    receiptEmail: "பதிவு செய்யப்பட்ட மின்னஞ்சல்",
    receiptTimestamp: "பதிவு செய்த நேரம்",
    receiptMaterials: "வழங்கப்படும் பொருட்கள்",
    receiptLabour: "வழங்கப்படும் தொழிலாளர் பிரிவுகள்",
    receiptEquip: "வழங்கப்படும் உபகரணங்கள்",
    receiptPrintBtn: "உத்தியோகபூர்வ ரசீதை அச்சிடுக",
    receiptSubmitAnother: "மற்றொரு பதிவைச் சமர்ப்பிக்கவும்",
  },
};

const LABOUR_CATEGORIES = [
  {
    id: "Skilled",
    label: "Skilled Labour",
    description: "Certified masons, carpenters, bar benders, equipment operators, electricians, welders, etc.",
  },
  {
    id: "Semi-Skilled",
    label: "Semi-Skilled Labour",
    description: "Trades assistants, experienced site hands, machine attendants, concrete placement crew.",
  },
  {
    id: "Unskilled",
    label: "Unskilled Labour",
    description: "General manual construction labour, earthwork/excavation workforce, site clearing crew.",
  },
] as const;

interface DynamicRegistrationPageProps {
  params: Promise<{ slug: string }>;
}

export default function DynamicRegistrationPage({ params }: DynamicRegistrationPageProps) {
  const resolvedParams = use(params);
  const slug = (resolvedParams.slug || "").trim().toLowerCase();

  // If the slug is 'contractor', strictly preserve and render Form 1
  if (slug === "contractor" || !slug) {
    return <RegisterPage />;
  }

  // If the slug is 'consultant', 'consultor', or 'form3', render Form 3
  if (slug === "consultant" || slug === "consultor" || slug === "form3" || slug === "form-3") {
    return <ConsultantRegistrationForm />;
  }

  return <CustomFormRegistrationPortal slug={slug} />;
}

function CustomFormRegistrationPortal({ slug }: { slug: string }) {
  const [lang, setLang] = useState<Language>("en");
  const t = TRANSLATIONS[lang];
  const registrationClosed = useRegistrationClosed();
  const [isAdminUrlParam, setIsAdminUrlParam] = useState<boolean>(false);

  const [questionnaire, setQuestionnaire] = useState<IQuestionnaireData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Field values state
  const [formData, setFormData] = useState<Record<string, any>>({
    organizationName: "",
    contactNumber: "",
    email: "",
    locationAddress: "",
    latitude: "",
    longitude: "",
    province: "",
    district: "",
    mattersForDiscussionList: [""] as string[],
    supplierType: "",
    materialsSupplied: [] as string[],
    materialsOther: "",
    supplyCapacities: {} as Record<string, any>,
    labourCategories: [] as string[],
    labourDetails: {} as Record<string, any>,
    equipmentList: [{ name: "", capacity: "", availableCity: "" }],
  });
  const [supplierMaterialsOtherList, setSupplierMaterialsOtherList] = useState<string[]>([""]);

  const availableDistricts = formData.province
    ? (PROVINCE_DISTRICT_MAP as Record<string, string[]>)[formData.province] || []
    : [];

  const handleMatterChange = (index: number, value: string) => {
    setFormData((prev) => {
      const list = [...(prev.mattersForDiscussionList || [""])];
      list[index] = value;
      return { ...prev, mattersForDiscussionList: list };
    });
  };

  const handleAddMatter = () => {
    setFormData((prev) => ({
      ...prev,
      mattersForDiscussionList: [...(prev.mattersForDiscussionList || [""]), ""],
    }));
  };

  const handleRemoveMatter = (index: number) => {
    setFormData((prev) => {
      const list = (prev.mattersForDiscussionList || [""]).filter((_: any, idx: number) => idx !== index);
      return {
        ...prev,
        mattersForDiscussionList: list.length > 0 ? list : [""],
      };
    });
  };

  // Validation errors state
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [emailUniqueError, setEmailUniqueError] = useState<string | null>(null);

  // Draft Auto-Save state & refs
  const [draftToken, setDraftToken] = useState<string>("");
  const [draftRef, setDraftRef] = useState<string>("");
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [lastSavedTime, setLastSavedTime] = useState<Date | null>(null);
  const draftTokenRef = useRef<string>("");
  const draftRefRef = useRef<string>("");
  const isSavingRef = useRef<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const isRestoringRef = useRef<boolean>(false);
  const lastSavedJsonRef = useRef<string>("");
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Admin Live Edit Mode state (verified server-side via officer session)
  const [isAdminEditMode, setIsAdminEditMode] = useState<boolean>(false);
  const [isEmbedMode, setIsEmbedMode] = useState<boolean>(false);
  const [adminTargetRef, setAdminTargetRef] = useState<string>("");
  const [submissionStatus, setSubmissionStatus] = useState<string>("Draft");
  const [adminSaving, setAdminSaving] = useState<boolean>(false);
  const [adminSaveSuccess, setAdminSaveSuccess] = useState<string | null>(null);
  const [adminErrorMsg, setAdminErrorMsg] = useState<string | null>(null);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState<{
    reference: string;
    organizationName: string;
    contactNumber: string;
    email: string;
    supplierType?: string;
    materialsSupplied?: string[];
    labourCategories?: string[];
    equipmentList?: Array<{ name: string; capacity?: string; availableCity?: string }>;
    submittedAt: string;
  } | null>(null);

  const storageKey = `rda_form2_draft_${slug}`;

  // Fetch form schema & restore active draft if present
  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/public/questionnaire?slug=${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then(async (d) => {
        if (d.success && d.questionnaire) {
          setQuestionnaire(d.questionnaire);

          // Check URL token/ref or localStorage for an active unsubmitted draft or Admin Edit record
          try {
            const params = new URLSearchParams(window.location.search);
            const urlToken = (params.get("token") || params.get("ref") || params.get("reference") || "").trim();
            setIsAdminUrlParam(params.get("admin") === "true" || params.get("mode") === "admin");
            setIsEmbedMode(params.get("embed") === "true");
            const storedRaw = window.localStorage.getItem(storageKey);
            const storedParsed = storedRaw ? JSON.parse(storedRaw) : null;
            const resumeCandidate = urlToken || storedParsed?.token || "";

            if (resumeCandidate) {
              isRestoringRef.current = true;
              const draftRes = await fetch(`/api/public/draft?token=${encodeURIComponent(resumeCandidate)}`);
              const draftJson = await draftRes.json();
              const adminVerified = Boolean(draftJson?.draft?.isAdminVerified);
              if (draftRes.ok && draftJson.success && draftJson.draft && (adminVerified || draftJson.draft.status === "Draft")) {
                const dq = draftJson.draft.questionnaireData || {};
                const dsup = dq.supplierDetails || {};
                const restoredForm = {
                  organizationName: dq.organizationName || dsup.companyName || draftJson.draft.contractor?.businessName || "",
                  contactNumber: dq.contactNumber || draftJson.draft.contractor?.contactOfficer?.phone || "",
                  email: dq.email || draftJson.draft.contractor?.contactOfficer?.email || "",
                  locationAddress: dq.locationAddress || dsup.locationAddress || "",
                  latitude: dq.latitude || dsup.latitude || "",
                  longitude: dq.longitude || dsup.longitude || "",
                  province: dq.province || dsup.province || "",
                  district: dq.district || dsup.district || "",
                  mattersForDiscussionList:
                    Array.isArray(dq.mattersForDiscussionList) && dq.mattersForDiscussionList.length > 0
                      ? dq.mattersForDiscussionList
                      : [""],
                  supplierType: dq.supplierType || dsup.supplierType || "",
                  materialsSupplied: Array.isArray(dq.materialsSupplied)
                    ? dq.materialsSupplied
                    : Array.isArray(dsup.materialsSupplied)
                    ? dsup.materialsSupplied
                    : [],
                  materialsOther: dq.materialsOther || dsup.materialsOther || "",
                  supplyCapacities: dq.supplyCapacities || dsup.supplyCapacities || {},
                  labourCategories: Array.isArray(dq.labourCategories)
                    ? dq.labourCategories
                    : Array.isArray(dsup.labourCategories)
                    ? dsup.labourCategories
                    : [],
                  labourDetails: dq.labourDetails || dsup.labourDetails || {},
                  equipmentList:
                    Array.isArray(dq.equipmentList) && dq.equipmentList.length > 0
                      ? dq.equipmentList
                      : Array.isArray(dsup.equipmentList) && dsup.equipmentList.length > 0
                      ? dsup.equipmentList
                      : [{ name: "", capacity: "", availableCity: "" }],
                };
                const restoredOtherStr = restoredForm.materialsOther || "";
                const restoredOthers = restoredOtherStr
                  ? restoredOtherStr.split(",").map((s: string) => s.trim()).filter(Boolean)
                  : [""];

                lastSavedJsonRef.current = JSON.stringify({
                  formData: restoredForm,
                  supplierMaterialsOtherList: restoredOthers.length > 0 ? restoredOthers : [""],
                });
                setFormData(restoredForm);
                setSupplierMaterialsOtherList(restoredOthers.length > 0 ? restoredOthers : [""]);

                const tok = draftJson.draft.resumeToken || (adminVerified ? "" : resumeCandidate);
                const ref = draftJson.draft.submissionReference || urlToken || "";
                draftTokenRef.current = tok;
                draftRefRef.current = ref;
                setDraftToken(tok);
                setDraftRef(ref);
                setSubmissionStatus(draftJson.draft.status || "Draft");

                if (adminVerified) {
                  setIsAdminEditMode(true);
                  setAdminTargetRef(ref);
                  setAutoSaveStatus("idle");
                } else {
                  setAutoSaveStatus("saved");
                  setLastSavedTime(new Date());
                }
              } else if (storedRaw && !urlToken) {
                window.localStorage.removeItem(storageKey);
              }
            }
          } catch {
            // Ignore draft restore errors and start fresh
          } finally {
            setTimeout(() => {
              isRestoringRef.current = false;
            }, 300);
          }
        } else {
          setError(d.message || "Failed to load registration form.");
        }
      })
      .catch(() => setError("Network error loading registration form."))
      .finally(() => setLoading(false));
  }, [slug, storageKey]);

  // Handle value change
  const handleChange = (fieldId: string, value: string) => {
    setFormData((prev) => ({ ...prev, [fieldId]: value }));
    if (fieldErrors[fieldId]) {
      setFieldErrors((prev) => {
        const updated = { ...prev };
        delete updated[fieldId];
        return updated;
      });
    }
    if (fieldId === "email" && emailUniqueError) {
      setEmailUniqueError(null);
    }
  };

  // Handle materials toggle for material supplier
  const handleMaterialToggle = (mat: string) => {
    setFormData((prev) => {
      const currentList: string[] = prev.materialsSupplied || [];
      const updated = currentList.includes(mat)
        ? currentList.filter((m) => m !== mat)
        : [...currentList, mat];
      return { ...prev, materialsSupplied: updated };
    });
    if (fieldErrors.materialsSupplied) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy.materialsSupplied;
        return copy;
      });
    }
  };

  const handleAddSupplierMaterialOther = () => {
    setSupplierMaterialsOtherList((prev) => [...prev, ""]);
  };

  const handleRemoveSupplierMaterialOther = (index: number) => {
    setSupplierMaterialsOtherList((prev) => {
      const updated = prev.filter((_, idx) => idx !== index);
      const combined = updated.map((s) => s.trim()).filter(Boolean).join(", ");
      setFormData((f) => ({ ...f, materialsOther: combined }));
      return updated.length > 0 ? updated : [""];
    });
  };

  const handleUpdateSupplierMaterialOther = (index: number, val: string) => {
    setSupplierMaterialsOtherList((prev) => {
      const updated = [...prev];
      updated[index] = val;
      const combined = updated.map((s) => s.trim()).filter(Boolean).join(", ");
      setFormData((f) => ({ ...f, materialsOther: combined }));
      return updated;
    });
  };

  // Handle capacity changes
  const handleCapacityChange = (matKey: string, field: string, val: string) => {
    setFormData((prev) => {
      const caps = { ...(prev.supplyCapacities || {}) };
      caps[matKey] = {
        ...(caps[matKey] || { quantity: "", unit: "MT per year", rate: "", rateUnit: "cu.m" }),
        [field]: val,
      };
      return { ...prev, supplyCapacities: caps };
    });
  };

  // Handle labour categories toggle
  const handleLabourCategoryToggle = (catId: string) => {
    setFormData((prev) => {
      const currentList: string[] = prev.labourCategories || [];
      const updated = currentList.includes(catId)
        ? currentList.filter((c) => c !== catId)
        : [...currentList, catId];
      return { ...prev, labourCategories: updated };
    });
    if (fieldErrors.labourCategories) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy.labourCategories;
        return copy;
      });
    }
  };

  // Handle labour category details
  const handleLabourDetailChange = (catId: string, field: string, val: string) => {
    setFormData((prev) => {
      const currentDetails = { ...(prev.labourDetails || {}) };
      currentDetails[catId] = {
        ...(currentDetails[catId] || { count: "", rate: "", trades: "" }),
        [field]: val,
      };
      return { ...prev, labourDetails: currentDetails };
    });
  };

  // Handle equipment management
  const handleAddEquipment = () => {
    setFormData((prev) => ({
      ...prev,
      equipmentList: [...(prev.equipmentList || []), { name: "", capacity: "", availableCity: "" }],
    }));
  };

  const handleRemoveEquipment = (index: number) => {
    setFormData((prev) => {
      const list = [...(prev.equipmentList || [])];
      const updated = list.filter((_, idx) => idx !== index);
      return {
        ...prev,
        equipmentList: updated.length > 0 ? updated : [{ name: "", capacity: "", availableCity: "" }],
      };
    });
  };

  const handleEquipmentChange = (index: number, field: "name" | "capacity" | "availableCity", val: string) => {
    setFormData((prev) => {
      const list = [...(prev.equipmentList || [{ name: "", capacity: "", availableCity: "" }])];
      list[index] = { ...list[index], [field]: val };
      return { ...prev, equipmentList: list };
    });
    if (fieldErrors.equipmentList) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy.equipmentList;
        return copy;
      });
    }
  };

  // Build normalized questionnaire payload for Draft & Submit
  const buildSupplierPayload = useCallback(() => {
    const otherCombined = supplierMaterialsOtherList
      .map((s) => s.trim())
      .filter(Boolean)
      .join(", ");

    const cleanedEquipmentList = (formData.equipmentList || []).filter(
      (eq: any) => eq.name && eq.name.trim().length > 0
    );

    const cleanedMatters = (formData.mattersForDiscussionList || [])
      .map((m: string) => m.trim())
      .filter(Boolean);
    const combinedMatters = cleanedMatters
      .map((m: string, idx: number) => `${idx + 1}. ${m}`)
      .join("\n\n");

    const cleanEmail = (formData.email || "").trim().toLowerCase();
    const cleanOrg = (formData.organizationName || "").trim();

    return {
      businessName: cleanOrg,
      email: cleanEmail || undefined,
      province: formData.province || "Western Province",
      district: formData.district || "",
      formId: questionnaire?.code || "RDA-SUPPLIER-Q",
      formSlug: questionnaire?.slug || slug,
      contactOfficer: {
        name: cleanOrg || "Authorized Representative",
        phone: (formData.contactNumber || "").trim(),
        email: cleanEmail,
      },
      questionnaireData: {
        ...formData,
        organizationName: cleanOrg,
        contactNumber: (formData.contactNumber || "").trim(),
        email: cleanEmail,
        locationAddress: formData.locationAddress?.trim() || "",
        latitude: formData.latitude ? String(formData.latitude).trim() : "",
        longitude: formData.longitude ? String(formData.longitude).trim() : "",
        province: formData.province || "",
        district: formData.district || "",
        mattersForDiscussionList: cleanedMatters,
        mattersForDiscussion: combinedMatters,
        supplierType: (formData.supplierType || "").trim(),
        materialsSupplied: formData.materialsSupplied || [],
        materialsOther: otherCombined || formData.materialsOther || "",
        supplyCapacities: formData.supplyCapacities || {},
        labourCategories: formData.labourCategories || [],
        labourDetails: formData.labourDetails || {},
        equipmentList: cleanedEquipmentList,
        supplierDetails: {
          companyName: cleanOrg,
          locationAddress: formData.locationAddress?.trim() || "",
          latitude: formData.latitude ? String(formData.latitude).trim() : "",
          longitude: formData.longitude ? String(formData.longitude).trim() : "",
          province: formData.province || "",
          district: formData.district || "",
          materialsSupplied: formData.materialsSupplied || [],
          materialsOther: otherCombined || formData.materialsOther || "",
          supplyCapacities: formData.supplyCapacities || {},
          labourCategories: formData.labourCategories || [],
          labourDetails: formData.labourDetails || {},
          equipmentList: cleanedEquipmentList,
        },
        participantCategory: questionnaire?.category || "Supplier",
      },
      cleanedEquipmentList,
    };
  }, [formData, supplierMaterialsOtherList, questionnaire, slug]);

  // Background auto-save draft handler
  const performDraftSave = useCallback(async () => {
    if (isAdminEditMode || isSubmittingRef.current || isRestoringRef.current || submissionSuccess || isRegistrationClosed()) return;
    const cleanOrg = (formData.organizationName || "").trim();
    const cleanEmail = (formData.email || "").trim().toLowerCase();
    const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);

    if (cleanOrg.length < 2 && !hasValidEmail && !draftTokenRef.current) return;
    if (emailUniqueError) return;
    if (isSavingRef.current) return;

    isSavingRef.current = true;
    setAutoSaveStatus("saving");

    try {
      const { cleanedEquipmentList: _unused, ...draftBody } = buildSupplierPayload();
      const bodyWithToken: Record<string, unknown> = { ...draftBody };
      if (draftTokenRef.current) {
        bodyWithToken.resumeToken = draftTokenRef.current;
      }

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (draftTokenRef.current) {
        headers["X-Resume-Token"] = draftTokenRef.current;
      }

      const res = await fetch("/api/public/draft", {
        method: "POST",
        headers,
        body: JSON.stringify(bodyWithToken),
      });
      const data = await res.json();

      if (isSubmittingRef.current) return;

      if (res.ok && data.success && data.token) {
        draftTokenRef.current = data.token;
        setDraftToken(data.token);
        const assignedRef = data.submissionReference || draftRefRef.current || "";
        if (assignedRef) {
          draftRefRef.current = assignedRef;
          setDraftRef(assignedRef);
        }
        try {
          window.localStorage.setItem(
            storageKey,
            JSON.stringify({ token: data.token, reference: assignedRef })
          );
        } catch {
          // Ignore storage quota issues
        }
        lastSavedJsonRef.current = JSON.stringify({ formData, supplierMaterialsOtherList });
        setAutoSaveStatus("saved");
        setLastSavedTime(new Date());
      } else {
        setAutoSaveStatus("error");
        if (data.message && data.message.toLowerCase().includes("already been used")) {
          setEmailUniqueError(data.message);
          setFieldErrors((prev) => ({ ...prev, email: data.message }));
          draftTokenRef.current = "";
          draftRefRef.current = "";
          setDraftToken("");
          setDraftRef("");
          try {
            window.localStorage.removeItem(storageKey);
          } catch {}
        }
      }
    } catch {
      if (!isSubmittingRef.current) setAutoSaveStatus("error");
    } finally {
      isSavingRef.current = false;
    }
  }, [formData, supplierMaterialsOtherList, emailUniqueError, submissionSuccess, isAdminEditMode, buildSupplierPayload, storageKey]);

  // Debounced auto-save when user starts filling Form 2 (disabled in Admin Edit Mode)
  useEffect(() => {
    if (isAdminEditMode || loading || !questionnaire || submissionSuccess || isRestoringRef.current || isSubmittingRef.current) {
      return;
    }

    const cleanOrg = (formData.organizationName || "").trim();
    const cleanEmail = (formData.email || "").trim().toLowerCase();
    const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
    if (cleanOrg.length < 2 && !hasValidEmail && !draftTokenRef.current) return;

    const currentSnapshot = JSON.stringify({ formData, supplierMaterialsOtherList });
    if (currentSnapshot === lastSavedJsonRef.current) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    setAutoSaveStatus("saving");
    debounceTimerRef.current = setTimeout(() => {
      if (isSavingRef.current) {
        debounceTimerRef.current = setTimeout(() => {
          performDraftSave();
        }, 800);
        return;
      }
      performDraftSave();
    }, 1500);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [formData, supplierMaterialsOtherList, loading, questionnaire, submissionSuccess, isAdminEditMode, performDraftSave]);

  // Real-time unique email check on blur
  const handleEmailBlur = async () => {
    if (isAdminEditMode) return;
    const rawEmail = (formData.email || "").trim().toLowerCase();
    if (!rawEmail) return;

    // Basic format check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(rawEmail)) {
      setFieldErrors((prev) => ({ ...prev, email: "Please enter a valid email address (e.g. name@domain.com)." }));
      return;
    }

    setCheckingEmail(true);
    try {
      const tokenParam = draftTokenRef.current ? `&token=${encodeURIComponent(draftTokenRef.current)}` : "";
      const res = await fetch(`/api/public/check-email?email=${encodeURIComponent(rawEmail)}&slug=${encodeURIComponent(slug)}${tokenParam}`);
      const data = await res.json();
      if (!data.available) {
        setEmailUniqueError(data.message || "This email address has already been used for an official registration. Email must be unique.");
      } else {
        setEmailUniqueError(null);
      }
    } catch {
      // Ignore network hiccup on check
    } finally {
      setCheckingEmail(false);
    }
  };

  // Validate all fields
  const validate = (): boolean => {
    const errors: Record<string, string> = {};

    // 1. Organization Name
    const org = (formData.organizationName || "").trim();
    if (!org) {
      errors.organizationName = "Organization / Company name is required.";
    } else if (org.length < 3) {
      errors.organizationName = "Organization name must be at least 3 characters.";
    } else if (org.length > 200) {
      errors.organizationName = "Organization name cannot exceed 200 characters.";
    }

    // 2. Phone Number
    const phone = (formData.contactNumber || "").trim();
    if (!phone) {
      errors.contactNumber = "Organization contact phone number is required.";
    } else {
      const digitsOnly = phone.replace(/[^0-9]/g, "");
      if (digitsOnly.length < 9 || digitsOnly.length > 15) {
        errors.contactNumber = "Please enter a valid telephone/mobile number (9 to 15 digits).";
      }
    }

    // 3. Email
    const email = (formData.email || "").trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      errors.email = "Official organization email address is required.";
    } else if (!emailRegex.test(email)) {
      errors.email = "Please enter a valid email address.";
    } else if (emailUniqueError) {
      errors.email = emailUniqueError;
    }

    // 4. Location Address
    const locAddress = (formData.locationAddress || "").trim();
    if (!locAddress) {
      errors.locationAddress = "Physical location address is required.";
    }

    // 5. Province
    if (!formData.province || !String(formData.province).trim()) {
      errors.province = "Please select a province.";
    }

    // 6. District
    if (!formData.district || !String(formData.district).trim()) {
      errors.district = "Please select a district.";
    }

    // 7. Supplier Type
    const supType = (formData.supplierType || "").trim();
    if (!supType) {
      errors.supplierType = "Supplier type is required. Please select Material, Labour, or Equipment.";
    } else if (!["Material", "Labour", "Equipment"].includes(supType)) {
      errors.supplierType = "Please select a valid supplier type (Material, Labour, or Equipment).";
    }

    // If Material is selected, require at least one material selected
    if (supType === "Material") {
      if (!formData.materialsSupplied || formData.materialsSupplied.length === 0) {
        errors.materialsSupplied = "Please select at least one material you supply.";
      } else if (formData.materialsSupplied.includes("Other")) {
        const hasOtherValue =
          supplierMaterialsOtherList.some((s) => s.trim().length > 0) ||
          Boolean(formData.materialsOther?.trim());
        if (!hasOtherValue) {
          errors.materialsOther = "Please specify the other material(s) you supply.";
        }
      }
    }

    // If Labour is selected, require at least one labour category
    if (supType === "Labour") {
      if (!formData.labourCategories || formData.labourCategories.length === 0) {
        errors.labourCategories = "Please select at least one labour category (Skilled, Semi-Skilled, or Unskilled).";
      }
    }

    // If Equipment is selected, require at least one equipment name
    if (supType === "Equipment") {
      const hasValidEquip = (formData.equipmentList || []).some(
        (eq: any) => eq.name && eq.name.trim().length > 0
      );
      if (!hasValidEquip) {
        errors.equipmentList = "Please provide details for at least one piece of equipment (Equipment Name is required).";
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0 && !emailUniqueError;
  };

  const handleAdminSave = async () => {
    setAdminErrorMsg(null);
    setAdminSaveSuccess(null);
    if (!validate()) return;

    setAdminSaving(true);
    try {
      const { cleanedEquipmentList: _unused, ...builtPayload } = buildSupplierPayload();
      const targetRef = adminTargetRef || draftRefRef.current;
      if (!targetRef) {
        throw new Error("Missing submission reference number for admin update.");
      }

      const fullQData = {
        ...builtPayload.questionnaireData,
        supplierType: (formData.supplierType || "Material").trim(),
      };

      const res = await fetch("/api/submissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ref: targetRef,
          updates: {
            organizationName: builtPayload.businessName,
            contactNumber: fullQData.contactNumber,
            email: fullQData.email,
            provincialOffice: builtPayload.province,
            participantCategory: "Supplier",
            supplierDetails: fullQData.supplierDetails,
            mattersForDiscussion: (fullQData.mattersForDiscussionList || []).join("\n"),
            questionnaireData: fullQData,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to update supplier registration.");
      }

      setAdminSaveSuccess(
        `Changes saved to official Supplier Registry successfully! Reference: ${targetRef}.`
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      setAdminErrorMsg(err.message || "Failed to save supplier changes.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setAdminSaving(false);
    }
  };

  const handleDownloadAdminPdf = () => {
    const { cleanedEquipmentList: _unused, ...builtPayload } = buildSupplierPayload();
    const html = generateSingleSupplierPdfHtml({
      id: adminTargetRef || "supplier",
      ref: adminTargetRef || draftRefRef.current || "Supplier-Form",
      contractor: builtPayload.businessName || "Supplier",
      regNo: "N/A",
      grade: "Supplier",
      submissionType: "Annual_Capacity_Declaration",
      provincialOffice: builtPayload.province || "Western Province",
      status: submissionStatus,
      category: "Supplier",
      supplierType: formData.supplierType || "Material",
      questionnaireData: {
        ...builtPayload.questionnaireData,
        supplierType: (formData.supplierType || "Material").trim(),
      } as any,
    });
    openPdfWindow(html, `RDA_Supplier_${adminTargetRef || "Form"}`);
  };

  // Submit form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdminEditMode) {
      await handleAdminSave();
      return;
    }
    if (isRegistrationClosed()) {
      alert(REGISTRATION_CLOSED_MESSAGE);
      return;
    }
    if (!validate()) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    isSubmittingRef.current = true;
    setSubmitting(true);

    try {
      // Wait briefly if an auto-save request is currently in-flight so we receive its token
      let waitMs = 0;
      while (isSavingRef.current && waitMs < 1500) {
        await new Promise((r) => setTimeout(r, 50));
        waitMs += 50;
      }

      const { cleanedEquipmentList, ...builtPayload } = buildSupplierPayload();
      const payload: Record<string, unknown> = {
        ...builtPayload,
        questionnaireData: {
          ...builtPayload.questionnaireData,
          supplierType: (formData.supplierType || "Material").trim(),
        },
      };

      if (draftTokenRef.current) {
        payload.resumeToken = draftTokenRef.current;
      }
      if (draftRefRef.current) {
        payload.submissionReference = draftRefRef.current;
      }

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (draftTokenRef.current) {
        headers["X-Resume-Token"] = draftTokenRef.current;
      }

      const res = await fetch("/api/public/submit", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setIsRedirecting(false);
        draftTokenRef.current = "";
        draftRefRef.current = "";
        setDraftToken("");
        setDraftRef("");
        setAutoSaveStatus("idle");
        try {
          window.localStorage.removeItem(storageKey);
        } catch {}

        const refNo =
          data.submissionReference ||
          data.submission?.reference ||
          data.reference ||
          "";

        setSubmissionSuccess({
          reference: refNo,
          organizationName: formData.organizationName.trim(),
          contactNumber: formData.contactNumber.trim(),
          email: formData.email.trim().toLowerCase(),
          supplierType: (formData.supplierType || "Material").trim(),
          materialsSupplied: formData.materialsSupplied || [],
          labourCategories: formData.labourCategories || [],
          equipmentList: cleanedEquipmentList,
          submittedAt: new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        isSubmittingRef.current = false;
        const msg = data.message || "Failed to submit questionnaire.";
        if (msg.toLowerCase().includes("email")) {
          setEmailUniqueError(msg);
          setFieldErrors((prev) => ({ ...prev, email: msg }));
        } else {
          alert(`Submission Error: ${msg}`);
        }
      }
    } catch {
      isSubmittingRef.current = false;
      alert("Network error submitting questionnaire. Please check your internet connection.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <RefreshCw className="w-8 h-8 text-blue-900 animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-700">Loading Official Registration Portal...</p>
        <p className="text-xs text-slate-400 mt-1">Connecting to Government of Sri Lanka Road Development Authority</p>
      </div>
    );
  }

  if (error || !questionnaire) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl max-w-md w-full space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">Registration Form Not Found</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {error || `No published form found for address "/register/${slug}".`}
          </p>
          <div className="pt-2">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-blue-900 hover:bg-blue-800 rounded-xl shadow-sm"
            >
              <span>Go to Contractor Portal</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // SUCCESS CONFIRMATION RECEIPT VIEW
  if (submissionSuccess) {
    return (
      <div className="min-h-screen bg-slate-50 py-10 px-4 flex items-center justify-center">
        <div className="bg-white max-w-2xl w-full rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-10 space-y-6">
          {/* Header Logos & Language Switcher */}
          <div className="flex flex-col sm:flex-row items-center justify-between pb-6 border-b border-slate-100 gap-4">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/ministry-logo.png" alt="Ministry" className="h-9 w-auto object-contain" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/rda-logo.png" alt="RDA" className="h-9 w-auto object-contain" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icdp-logo.jpg" alt="ICDP" className="h-9 w-auto object-contain" />
            </div>

            {/* Language Selector */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs shadow-2xs">
              <Globe className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-1 shrink-0" />
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  lang === "en"
                    ? "bg-[#0b1f3a] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang("si")}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  lang === "si"
                    ? "bg-[#0b1f3a] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                සිංහල
              </button>
              <button
                type="button"
                onClick={() => setLang("ta")}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  lang === "ta"
                    ? "bg-[#0b1f3a] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                தமிழ்
              </button>
            </div>
          </div>

          <div className="text-center space-y-2">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto shadow-xs">
              <CheckCircle2 className="w-8 h-8 text-emerald-600" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              {t.receiptTitle}
            </h1>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {t.receiptDesc}
            </p>
          </div>

          {/* Reference Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {t.receiptVerified}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
                {t.receiptVerified}
              </span>
            </div>

            <div className="text-center py-2">
              <span className="font-mono text-xl sm:text-2xl font-black text-blue-950 tracking-wider select-all">
                {submissionSuccess.reference}
              </span>
              <p className="text-[11px] text-slate-400 mt-1">{t.receiptRefPrompt}</p>
            </div>

            <div className="pt-3 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t.receiptOrgName}</span>
                <span className="font-bold text-slate-800">{submissionSuccess.organizationName}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t.receiptSupplierType}</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-900 border border-purple-200 mt-0.5">
                  {submissionSuccess.supplierType === "Material"
                    ? t.materials[submissionSuccess.supplierType] || "Material"
                    : submissionSuccess.supplierType || "Material"}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t.receiptContactNumber}</span>
                <span className="font-bold text-slate-800">{submissionSuccess.contactNumber}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t.receiptEmail}</span>
                <span className="font-bold text-blue-900">{submissionSuccess.email}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t.receiptTimestamp}</span>
                <span className="font-bold text-slate-800">{submissionSuccess.submittedAt}</span>
              </div>
              {submissionSuccess.materialsSupplied && submissionSuccess.materialsSupplied.length > 0 && (
                <div className="sm:col-span-2 pt-2 border-t border-slate-200/80">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1.5">
                    {t.receiptMaterials}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {submissionSuccess.materialsSupplied.map((m) => (
                      <span
                        key={m}
                        className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-900 border border-blue-200"
                      >
                        {t.materials[m] || m}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {submissionSuccess.labourCategories && submissionSuccess.labourCategories.length > 0 && (
                <div className="sm:col-span-2 pt-2 border-t border-slate-200/80">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1.5">
                    {t.receiptLabour}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {submissionSuccess.labourCategories.map((c) => (
                      <span
                        key={c}
                        className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-200"
                      >
                        {t.labourCategories[c]?.label || c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {submissionSuccess.equipmentList && submissionSuccess.equipmentList.length > 0 && (
                <div className="sm:col-span-2 pt-2 border-t border-slate-200/80">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1.5">
                    {t.receiptEquip}
                  </span>
                  <div className="space-y-1.5">
                    {submissionSuccess.equipmentList.map((eq, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-[11px] p-2 bg-emerald-50/70 border border-emerald-200/80 rounded-lg"
                      >
                        <span className="font-bold text-emerald-950">{eq.name}</span>
                        <div className="flex items-center gap-2 text-slate-600">
                          {eq.capacity && (
                            <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-800">
                              {eq.capacity}
                            </span>
                          )}
                          {eq.availableCity && (
                            <span className="font-semibold text-emerald-900">
                              {eq.availableCity}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-blue-900 hover:bg-blue-800 rounded-xl shadow-xs transition-all"
            >
              <Printer className="w-4 h-4 text-white" />
              <span>{t.receiptPrintBtn}</span>
            </button>
            <Link
              href={`/register/${slug}`}
              onClick={() => {
                isSubmittingRef.current = false;
                draftTokenRef.current = "";
                draftRefRef.current = "";
                setDraftToken("");
                setDraftRef("");
                setAutoSaveStatus("idle");
                lastSavedJsonRef.current = "";
                try {
                  window.localStorage.removeItem(storageKey);
                } catch {}
                setSubmissionSuccess(null);
                setFormData({
                  organizationName: "",
                  contactNumber: "",
                  email: "",
                  locationAddress: "",
                  latitude: "",
                  longitude: "",
                  province: "",
                  district: "",
                  mattersForDiscussionList: [""],
                  supplierType: "",
                  materialsSupplied: [],
                  materialsOther: "",
                  supplyCapacities: {},
                  labourCategories: [],
                  labourDetails: {},
                  equipmentList: [{ name: "", capacity: "", availableCity: "" }],
                });
                setSupplierMaterialsOtherList([""]);
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl shadow-xs transition-all"
            >
              <span>{t.receiptSubmitAnother}</span>
            </Link>
          </div>

          <p className="text-center text-[11px] text-slate-400 pt-3 border-t border-slate-100">
            {t.copyright}
          </p>
        </div>
      </div>
    );
  }

  // DEADLINE ENFORCEMENT VIEW
  if (registrationClosed && !isAdminEditMode && !isAdminUrlParam) {
    return (
      <RegistrationClosedNotice
        formLabel={questionnaire?.title || "Form 02 — Materials, Labour & Equipment Suppliers"}
      />
    );
  }

  // ACTIVE REGISTRATION FORM VIEW
  return (
    <div className="min-h-screen bg-slate-100/80 py-8 px-4 sm:px-6 relative">
      {/* Redirecting Overlay */}
      {isRedirecting && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center text-white p-6 text-center">
          <div className="w-16 h-16 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-lg mb-4 animate-bounce">
            <CheckCircle2 className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-xl font-bold">Supplier Registration Submitted Successfully!</h2>
          <p className="text-xs text-slate-300 mt-2 flex items-center justify-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
            <span>Redirecting to Material Suppliers Directory...</span>
          </p>
        </div>
      )}

      <div className={`${isEmbedMode ? "max-w-5xl" : "max-w-3xl"} mx-auto space-y-6 ${lang === "si" ? "lang-si font-sinhala" : lang === "ta" ? "lang-ta font-tamil" : ""}`}>
        {/* Administrator Edit Mode Top Action Bar */}
        {isAdminEditMode && (
          <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-3.5 sm:p-4 rounded-2xl shadow-lg border border-blue-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-400 text-blue-950 flex items-center justify-center font-bold shrink-0 shadow-xs">
                <ShieldCheck className="w-5 h-5 text-blue-950" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-extrabold text-sm sm:text-base text-white">
                    Administrator Edit Mode
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-400 text-blue-950">
                    Form 02 &bull; Supplier
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-white/10 text-blue-200 border border-white/20">
                    Status: {submissionStatus}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-400/20 text-amber-200 border border-amber-400/30">
                    Manual Save Only
                  </span>
                </div>
                <p className="text-xs text-blue-200 truncate">
                  Editing official Supplier record: <strong className="font-mono text-white">{adminTargetRef || draftRef || "Filing"}</strong> &bull; Changes save directly to the Supplier Registry.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={handleDownloadAdminPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={handleAdminSave}
                disabled={adminSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-blue-950 font-extrabold text-xs shadow-md transition-all disabled:opacity-50 cursor-pointer"
              >
                {adminSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{adminSaving ? "Saving..." : "Save Changes"}</span>
              </button>
            </div>
          </div>
        )}

        {adminSaveSuccess && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-start gap-2.5 shadow-sm font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{adminSaveSuccess}</span>
          </div>
        )}

        {adminErrorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2.5 shadow-sm font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{adminErrorMsg}</span>
          </div>
        )}

        {/* Top Government Letterhead Bar with Language Switcher */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-2 text-left">
            {/* Logos Row */}
            <div className="flex items-center gap-3.5 sm:gap-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/ministry-logo.png" alt="Ministry of Transport" className="h-9 sm:h-11 w-auto object-contain" />
              <div className="h-8 sm:h-9 w-px bg-slate-200" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/rda-logo.png" alt="Road Development Authority" className="h-9 sm:h-11 w-auto object-contain" />
              <div className="h-8 sm:h-9 w-px bg-slate-200" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icdp-logo.jpg" alt="ICDP" className="h-9 sm:h-11 w-auto object-contain" />
            </div>

            {/* Positioned directly down under the logos */}
            <div className="pt-0.5">
              <span className={`text-[10px] font-bold text-amber-700 block ${lang === "en" ? "uppercase tracking-widest leading-tight" : "tracking-normal leading-snug"}`}>
                {t.govSriLanka}
              </span>
              <span className={`text-xs block ${lang === "en" ? "font-black text-blue-950 leading-tight" : "font-bold text-blue-950 leading-snug"}`}>
                {t.rda}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end w-full sm:w-auto">
            {/* Language Switcher Pill */}
            <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px] shadow-2xs">
              <Globe className="w-3 h-3 text-slate-500 ml-1 mr-0.5 shrink-0" />
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`px-2 py-0.5 rounded-md font-semibold text-[11px] transition-all cursor-pointer ${
                  lang === "en"
                    ? "bg-[#0b1f3a] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang("si")}
                className={`px-2 py-0.5 rounded-md font-semibold text-[11px] transition-all cursor-pointer ${
                  lang === "si"
                    ? "bg-[#0b1f3a] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                සිංහල
              </button>
              <button
                type="button"
                onClick={() => setLang("ta")}
                className={`px-2 py-0.5 rounded-md font-semibold text-[11px] transition-all cursor-pointer ${
                  lang === "ta"
                    ? "bg-[#0b1f3a] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                தமிழ்
              </button>
            </div>
          </div>
        </div>

        {/* Hero Form Header Card */}
        <div className="bg-[#0b1f3a] text-white p-5 sm:p-7 rounded-3xl shadow-xl relative overflow-hidden">
          <div className="absolute right-0 top-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[10px] text-amber-950 bg-amber-400 px-2.5 py-0.5 rounded-full shadow-2xs ${lang === "en" ? "font-mono font-black" : "font-bold tracking-normal"}`}>
                {t.formCode}
              </span>
              <span className="font-mono font-bold text-[10px] text-blue-200 bg-blue-900/60 border border-blue-700/60 px-2 py-0.5 rounded">
                {questionnaire.code}
              </span>
              <span className="text-[10px] font-bold bg-white/10 text-slate-200 px-2.5 py-0.5 rounded-full">
                {questionnaire.category || "Supplier"}
              </span>
            </div>

            <h1 className={`text-xl sm:text-2xl text-white ${lang === "en" ? "font-black tracking-tight leading-tight" : "font-bold tracking-normal leading-relaxed"}`}>
              {lang === "en" ? questionnaire.title : t.formTitle}
            </h1>

            <p className={`text-xs text-slate-300 max-w-2xl ${lang === "en" ? "leading-relaxed" : "leading-relaxed font-normal"}`}>
              {lang === "en" ? (questionnaire.description || t.formDesc) : t.formDesc}
            </p>

            <div className="pt-2 text-[11px] text-amber-300/90 leading-relaxed flex items-start gap-1.5 border-t border-white/10 mt-2">
              <HelpCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
              <span>{lang === "en" ? (questionnaire.instructions || t.instructions) : t.instructions}</span>
            </div>
          </div>
        </div>

        {/* Registration Form Card */}
        <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className={`text-sm font-bold text-slate-900 flex items-center gap-2 ${lang === "en" ? "uppercase tracking-wide font-black" : "tracking-normal"}`}>
                <Building2 className="w-4 h-4 text-blue-900" />
                <span>{t.sec1Title}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t.sec1Desc}
              </p>
            </div>
            {(autoSaveStatus === "saving" || autoSaveStatus === "saved" || draftRef) && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700 shrink-0 self-start sm:self-center">
                {autoSaveStatus === "saving" ? (
                  <>
                    <RefreshCw className="w-3 h-3 text-amber-600 animate-spin" />
                    <span className="text-amber-700">Saving draft...</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3 h-3 text-emerald-600" />
                    <span className="text-emerald-800">
                      Draft Saved{draftRef ? ` (${draftRef})` : ""}
                      {lastSavedTime ? ` • ${lastSavedTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="space-y-5 text-xs">
            {/* Question 1: Organization Name */}
            <div className="space-y-1.5">
              <label htmlFor="input-org-name" className="block font-bold text-slate-800">
                {t.q1Label} <span className="text-rose-500">*</span>
              </label>
              <p className="text-[11px] text-slate-500">
                {t.q1Help}
              </p>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  id="input-org-name"
                  type="text"
                  placeholder={t.q1Placeholder}
                  value={formData.organizationName}
                  onChange={(e) => handleChange("organizationName", e.target.value)}
                  className={`w-full pl-9 pr-3 py-2.5 bg-slate-50 border rounded-xl font-medium focus:bg-white focus:outline-hidden focus:ring-2 transition-all ${
                    fieldErrors.organizationName
                      ? "border-rose-400 focus:ring-rose-200 text-rose-950"
                      : "border-slate-300 focus:ring-blue-900/30 text-slate-900"
                  }`}
                  required
                />
              </div>
              {fieldErrors.organizationName && (
                <p className="text-xs text-rose-600 font-semibold flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.organizationName}</span>
                </p>
              )}
            </div>

            {/* Question 2: Phone Number */}
            <div className="space-y-1.5">
              <label htmlFor="input-phone" className="block font-bold text-slate-800">
                {t.q2Label} <span className="text-rose-500">*</span>
              </label>
              <p className="text-[11px] text-slate-500">
                {t.q2Help}
              </p>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  id="input-phone"
                  type="tel"
                  placeholder={t.q2Placeholder}
                  value={formData.contactNumber}
                  onChange={(e) => handleChange("contactNumber", e.target.value)}
                  className={`w-full pl-9 pr-3 py-2.5 bg-slate-50 border rounded-xl font-medium focus:bg-white focus:outline-hidden focus:ring-2 transition-all ${
                    fieldErrors.contactNumber
                      ? "border-rose-400 focus:ring-rose-200 text-rose-950"
                      : "border-slate-300 focus:ring-blue-900/30 text-slate-900"
                  }`}
                  required
                />
              </div>
              {fieldErrors.contactNumber && (
                <p className="text-xs text-rose-600 font-semibold flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.contactNumber}</span>
                </p>
              )}
            </div>

            {/* Question 3: Email Address (Unique) */}
            <div className="space-y-1.5">
              <label htmlFor="input-email" className="block font-bold text-slate-800">
                {t.q3Label} <span className="text-rose-500">*</span>
              </label>
              <p className="text-[11px] text-slate-500">
                {t.q3Help}
              </p>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  id="input-email"
                  type="email"
                  placeholder={t.q3Placeholder}
                  value={formData.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  onBlur={handleEmailBlur}
                  className={`w-full pl-9 pr-10 py-2.5 bg-slate-50 border rounded-xl font-medium focus:bg-white focus:outline-hidden focus:ring-2 transition-all ${
                    fieldErrors.email || emailUniqueError
                      ? "border-rose-400 focus:ring-rose-200 text-rose-950 bg-rose-50/30"
                      : "border-slate-300 focus:ring-blue-900/30 text-slate-900"
                  }`}
                  required
                />
                {checkingEmail && (
                  <RefreshCw className="w-4 h-4 text-blue-900 animate-spin absolute right-3 top-3 pointer-events-none" />
                )}
              </div>

              {emailUniqueError ? (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2 mt-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{emailUniqueError}</span>
                </div>
              ) : fieldErrors.email ? (
                <p className="text-xs text-rose-600 font-semibold flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.email}</span>
                </p>
              ) : (
                <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1 mt-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{t.emailUniqueNote}</span>
                </p>
              )}
            </div>

            {/* Location Address */}
            <div className="space-y-1.5">
              <label htmlFor="input-location-address" className="block font-bold text-slate-800">
                {t.locationAddressLabel} <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="input-location-address"
                rows={3}
                placeholder={t.locationAddressPlaceholder}
                value={formData.locationAddress}
                onChange={(e) => handleChange("locationAddress", e.target.value)}
                className={`w-full p-3 bg-slate-50 border rounded-xl font-medium focus:bg-white focus:outline-hidden focus:ring-2 transition-all ${
                  fieldErrors.locationAddress
                    ? "border-rose-400 focus:ring-rose-200 text-rose-950"
                    : "border-slate-300 focus:ring-blue-900/30 text-slate-900"
                }`}
                required
              />
              {fieldErrors.locationAddress && (
                <p className="text-xs text-rose-600 font-semibold flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.locationAddress}</span>
                </p>
              )}
            </div>

            {/* Map Location Picker */}
            <LocationMapPicker
              latitude={formData.latitude}
              longitude={formData.longitude}
              onChange={(lat, lng) => {
                setFormData((prev) => ({
                  ...prev,
                  latitude: lat,
                  longitude: lng,
                }));
              }}
            />

            {/* Province & District (Dependent Dropdown) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="input-province" className="block font-bold text-slate-800">
                  {t.provinceLabel} <span className="text-rose-500">*</span>
                </label>
                <select
                  id="input-province"
                  required
                  value={formData.province || ""}
                  onChange={(e) => {
                    const newProv = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      province: newProv,
                      district: "",
                    }));
                    if (fieldErrors.province) {
                      setFieldErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.province;
                        return copy;
                      });
                    }
                  }}
                  className={`w-full p-2.5 rounded-xl font-medium text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 transition-all ${
                    fieldErrors.province
                      ? "bg-rose-50/30 border-2 border-rose-400 focus:ring-rose-200"
                      : "bg-slate-50 border border-slate-300 focus:ring-blue-900/30"
                  }`}
                >
                  <option value="">{t.provincePrompt}</option>
                  {SRI_LANKA_PROVINCES.map((prov) => (
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                </select>
                {fieldErrors.province && (
                  <p className="text-xs text-rose-600 font-semibold flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{fieldErrors.province}</span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="input-district" className="block font-bold text-slate-800">
                  {t.districtLabel} <span className="text-rose-500">*</span>
                </label>
                <select
                  id="input-district"
                  required
                  disabled={!formData.province}
                  value={formData.district || ""}
                  onChange={(e) => {
                    const newDist = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      district: newDist,
                    }));
                    if (fieldErrors.district) {
                      setFieldErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.district;
                        return copy;
                      });
                    }
                  }}
                  className={`w-full p-2.5 rounded-xl font-medium text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 disabled:opacity-50 transition-all ${
                    fieldErrors.district
                      ? "bg-rose-50/30 border-2 border-rose-400 focus:ring-rose-200"
                      : "bg-slate-50 border border-slate-300 focus:ring-blue-900/30"
                  }`}
                >
                  <option value="">{t.districtPrompt}</option>
                  {availableDistricts.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
                {fieldErrors.district && (
                  <p className="text-xs text-rose-600 font-semibold flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{fieldErrors.district}</span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 2: SUPPLIER DETAILS */}
          <div className="pt-6 border-t border-slate-200 space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className={`text-sm font-bold text-slate-900 flex items-center gap-2 ${lang === "en" ? "uppercase tracking-wide font-black" : "tracking-normal"}`}>
                <Truck className="w-4 h-4 text-blue-900" />
                <span>{t.sec2Title}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t.sec2Desc}
              </p>
            </div>

            <div className="space-y-5 text-xs">
              {/* Supplier Type Selection */}
              <div className="space-y-1.5">
                <label htmlFor="input-supplier-type" className="block font-bold text-slate-800">
                  {t.supplierTypeLabel} <span className="text-rose-500">*</span>
                </label>
                <p className="text-[11px] text-slate-500">
                  {t.supplierTypeHelp}
                </p>
                <div className="relative">
                  <Package className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <select
                    id="input-supplier-type"
                    value={formData.supplierType}
                    onChange={(e) => handleChange("supplierType", e.target.value)}
                    className={`w-full pl-9 pr-8 py-2.5 bg-slate-50 border rounded-xl font-medium focus:bg-white focus:outline-hidden focus:ring-2 transition-all cursor-pointer text-slate-900 ${
                      fieldErrors.supplierType
                        ? "border-rose-400 focus:ring-rose-200 text-rose-950"
                        : "border-slate-300 focus:ring-blue-900/30"
                    }`}
                    required
                  >
                    <option value="" disabled>{t.selectSupplierTypePrompt}</option>
                    <option value="Material">{t.optMaterial}</option>
                    <option value="Labour">{t.optLabour}</option>
                    <option value="Equipment">{t.optEquipment}</option>
                  </select>
                </div>

                {fieldErrors.supplierType && (
                  <p className="text-xs text-rose-600 font-semibold flex items-center gap-1 mt-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{fieldErrors.supplierType}</span>
                  </p>
                )}
              </div>

              {/* Conditionally Show Material Details when Material is selected */}
              {formData.supplierType === "Material" && (
                <div className="space-y-4 pt-3 border-t border-slate-100 animate-fadeIn">
                  <div className="p-3.5 bg-blue-50 border border-blue-200/80 rounded-xl text-xs text-blue-950">
                    <p className="leading-relaxed">
                      {t.matCallout}
                    </p>
                  </div>

                <div className="space-y-4 text-xs">
                  {/* Material Selection Checkboxes */}
                  <div id="input-supplierDetails-materialsSupplied">
                    <label className="block font-semibold text-slate-700 mb-2">
                      {t.matSelectLabel}
                    </label>
                    <div
                      className={`grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-1.5 rounded-xl transition-all ${
                        fieldErrors.materialsSupplied ? "bg-rose-50/40 border-2 border-rose-500" : ""
                      }`}
                    >
                      {SUPPLIER_MATERIALS.map((mat) => {
                        const isChecked = (formData.materialsSupplied || []).includes(mat);
                        return (
                          <label
                            key={mat}
                            className={`flex items-center gap-2 p-2.5 border rounded-lg cursor-pointer transition-colors ${
                              isChecked
                                ? "bg-blue-50/80 border-blue-800 text-blue-950 font-semibold shadow-xs"
                                : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleMaterialToggle(mat)}
                              className="w-4 h-4 text-blue-900 rounded focus:ring-blue-800 cursor-pointer"
                            />
                            <span>{t.materials[mat] || mat}</span>
                          </label>
                        );
                      })}
                    </div>
                    {fieldErrors.materialsSupplied && (
                      <div role="alert" className="flex items-start gap-1.5 mt-2 text-xs font-semibold text-rose-600 animate-fadeIn">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-500" />
                        <span>{fieldErrors.materialsSupplied}</span>
                      </div>
                    )}

                    {/* Specify Other Supplied Material(s) */}
                    {(formData.materialsSupplied || []).includes("Other") && (
                      <div className="mt-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                            {t.specifyOther}
                          </label>
                          <span className="text-[11px] text-slate-500">
                            {t.addMoreOtherPrompt}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {supplierMaterialsOtherList.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={item}
                                onChange={(e) => {
                                  handleUpdateSupplierMaterialOther(idx, e.target.value);
                                  if (fieldErrors.materialsOther) {
                                    setFieldErrors((prev) => {
                                      const copy = { ...prev };
                                      delete copy.materialsOther;
                                      return copy;
                                    });
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleAddSupplierMaterialOther();
                                  }
                                }}
                                placeholder={
                                  idx === 0
                                    ? t.otherPlaceholderFirst
                                    : `${t.otherPlaceholderNext} ${idx + 1}`
                                }
                                className={`flex-1 p-2 bg-white rounded-lg text-slate-900 text-xs focus:outline-hidden focus:ring-2 ${
                                  fieldErrors.materialsOther && idx === 0
                                    ? "border-2 border-rose-500 focus:ring-rose-200"
                                    : "border border-slate-300 focus:ring-blue-800"
                                }`}
                              />
                              {supplierMaterialsOtherList.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSupplierMaterialOther(idx)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                                  title="Remove this material"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>

                        {fieldErrors.materialsOther && (
                          <div role="alert" className="flex items-start gap-1.5 mt-1 text-xs font-semibold text-rose-600 animate-fadeIn">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-500" />
                            <span>{fieldErrors.materialsOther}</span>
                          </div>
                        )}

                        <div>
                          <button
                            type="button"
                            onClick={handleAddSupplierMaterialOther}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 rounded-lg shadow-xs transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{t.addAnotherMaterial}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Annual Supply Capacity Per Selected Material */}
                  {(formData.materialsSupplied || []).length > 0 && (
                    <div className="space-y-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                      <div>
                        <span className="font-bold text-slate-900 uppercase text-[11px] block">
                          {t.annualCapacityTitle}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {t.annualCapacityHelp}
                        </span>
                      </div>

                      {/* Desktop Header */}
                      <div className="hidden sm:grid sm:grid-cols-12 gap-2.5 px-3 py-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <div className="sm:col-span-2">{t.colMaterial}</div>
                        <div className="sm:col-span-6">{t.colCapacity}</div>
                        <div className="sm:col-span-4">{t.colRate}</div>
                      </div>

                      <div className="space-y-2.5">
                        {(() => {
                          const capacityRows: { key: string; label: string }[] = [];
                          const mats: string[] = formData.materialsSupplied || [];
                          const otherItems = supplierMaterialsOtherList
                            .map((s) => s.trim())
                            .filter(Boolean);

                          mats.forEach((mat: string) => {
                            if (mat !== "Other") {
                              capacityRows.push({ key: mat, label: t.materials[mat] || mat });
                            } else if (otherItems.length === 0) {
                              capacityRows.push({ key: "Other", label: t.materials["Other"] || "Other" });
                            } else {
                              otherItems.forEach((item) => {
                                capacityRows.push({
                                  key: `Other (${item})`,
                                  label: `${t.materials["Other"] || "Other"} (${item})`,
                                });
                              });
                            }
                          });

                          return capacityRows.map((row) => {
                            const defaultUnit = "MT per year";
                            const cap =
                              formData.supplyCapacities?.[row.key] || {
                                quantity: "",
                                unit: defaultUnit,
                                rate: "",
                                rateUnit: "cu.m",
                              };

                            return (
                              <div
                                key={row.key}
                                className="p-3 bg-white border border-slate-200 rounded-lg space-y-2.5 sm:space-y-0 sm:grid sm:grid-cols-12 sm:gap-2.5 sm:items-center"
                              >
                                <div className="sm:col-span-2">
                                  <span className="font-semibold text-blue-950 text-xs sm:text-sm block">
                                    {row.label}
                                  </span>
                                </div>

                                {/* 1. Annual Capacity */}
                                <div className="sm:col-span-6">
                                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 sm:hidden">
                                    {t.colCapacity}
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="text"
                                      value={cap.quantity !== null && cap.quantity !== undefined ? cap.quantity : ""}
                                      onChange={(e) => handleCapacityChange(row.key, "quantity", e.target.value)}
                                      placeholder={t.quantityPlaceholder}
                                      className="w-1/2 p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-800 font-mono"
                                    />
                                    <input
                                      type="text"
                                      value={cap.unit || ""}
                                      onChange={(e) => handleCapacityChange(row.key, "unit", e.target.value)}
                                      placeholder={t.unitPlaceholder}
                                      className="w-1/2 p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-800"
                                    />
                                  </div>
                                </div>

                                {/* 2. Rate & Unit */}
                                <div className="sm:col-span-4">
                                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 sm:hidden">
                                    {t.colRate}
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <div className="flex items-center w-3/5">
                                      <span className="px-2 py-2 bg-slate-100 border border-r-0 border-slate-300 rounded-l-lg text-[10px] font-bold text-slate-600 select-none">
                                        LKR
                                      </span>
                                      <input
                                        type="text"
                                        value={cap.rate !== null && cap.rate !== undefined ? cap.rate : ""}
                                        onChange={(e) => handleCapacityChange(row.key, "rate", e.target.value)}
                                        placeholder={t.ratePlaceholder}
                                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-r-lg text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-800 font-mono"
                                      />
                                    </div>
                                    <div className="w-2/5">
                                      <select
                                        value={cap.rateUnit || "cu.m"}
                                        onChange={(e) => handleCapacityChange(row.key, "rateUnit", e.target.value)}
                                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-semibold focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-800 cursor-pointer"
                                      >
                                        <option value="cu.m">cu.m</option>
                                        <option value="cube">cube</option>
                                        <option value="MT">MT</option>
                                        <option value="Liters">Liter</option>
                                        <option value="Nos">Nos</option>
                                      </select>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Conditionally Show Labour Details when Labour is selected */}
            {formData.supplierType === "Labour" && (
              <div className="space-y-4 pt-3 border-t border-slate-100 animate-fadeIn">
                <div className="p-3.5 bg-amber-50/80 border border-amber-200/90 rounded-xl text-xs text-amber-950">
                  <p className="leading-relaxed">
                    {t.labourCallout}
                  </p>
                </div>

                <div className="space-y-4 text-xs">
                  {/* Labour Category Selection Checkboxes */}
                  <div id="input-supplierDetails-labourCategories">
                    <label className="block font-semibold text-slate-700 mb-2">
                      {t.labourSelectLabel}
                    </label>
                    <div
                      className={`grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-1.5 rounded-xl transition-all ${
                        fieldErrors.labourCategories ? "bg-rose-50/40 border-2 border-rose-500" : ""
                      }`}
                    >
                      {LABOUR_CATEGORIES.map((cat) => {
                        const isChecked = (formData.labourCategories || []).includes(cat.id);
                        const catI18n = t.labourCategories[cat.id] || { label: cat.label, desc: cat.description };
                        return (
                          <label
                            key={cat.id}
                            className={`flex flex-col gap-1 p-3 border rounded-xl cursor-pointer transition-colors ${
                              isChecked
                                ? "bg-amber-50/80 border-amber-600 text-amber-950 font-semibold shadow-xs"
                                : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleLabourCategoryToggle(cat.id)}
                                className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 cursor-pointer"
                              />
                              <span className="font-bold text-slate-900">{catI18n.label}</span>
                            </div>
                            <span className="text-[11px] text-slate-500 pl-6 leading-tight font-normal">
                              {catI18n.desc}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    {fieldErrors.labourCategories && (
                      <div role="alert" className="flex items-start gap-1.5 mt-2 text-xs font-semibold text-rose-600 animate-fadeIn">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-500" />
                        <span>{fieldErrors.labourCategories}</span>
                      </div>
                    )}
                  </div>

                  {/* Labour Capacity & Rate Details for selected categories */}
                  {(formData.labourCategories || []).length > 0 && (
                    <div className="space-y-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                      <div>
                        <span className="font-bold text-slate-900 uppercase text-[11px] block">
                          {t.labourCapacityTitle}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {t.labourCapacityHelp}
                        </span>
                      </div>

                      {/* Desktop Header */}
                      <div className="hidden sm:grid sm:grid-cols-12 gap-2.5 px-3 py-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <div className="sm:col-span-3">{t.colLabourCategory}</div>
                        <div className="sm:col-span-3">{t.colAvailableWorkforce}</div>
                        <div className="sm:col-span-3">{t.colDailyRate}</div>
                        <div className="sm:col-span-3">{t.colKeyTrades}</div>
                      </div>

                      <div className="space-y-2.5">
                        {LABOUR_CATEGORIES.filter((cat) => (formData.labourCategories || []).includes(cat.id)).map((cat) => {
                          const details = formData.labourDetails?.[cat.id] || { count: "", rate: "", trades: "" };
                          const catI18n = t.labourCategories[cat.id] || { label: cat.label, desc: cat.description };
                          return (
                            <div
                              key={cat.id}
                              className="p-3 bg-white border border-slate-200 rounded-lg space-y-2.5 sm:space-y-0 sm:grid sm:grid-cols-12 sm:gap-2.5 sm:items-center"
                            >
                              <div className="sm:col-span-3">
                                <span className="font-semibold text-amber-950 text-xs sm:text-sm block">
                                  {catI18n.label}
                                </span>
                              </div>

                              <div className="sm:col-span-3">
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 sm:hidden">
                                  {t.colAvailableWorkforce}
                                </label>
                                <input
                                  type="text"
                                  value={details.count || ""}
                                  onChange={(e) => handleLabourDetailChange(cat.id, "count", e.target.value)}
                                  placeholder={t.workforcePlaceholder}
                                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-mono"
                                />
                              </div>

                              <div className="sm:col-span-3">
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 sm:hidden">
                                  {t.colDailyRate}
                                </label>
                                <div className="flex items-center">
                                  <span className="px-2 py-2 bg-slate-100 border border-r-0 border-slate-300 rounded-l-lg text-[10px] font-bold text-slate-600 select-none">
                                    LKR
                                  </span>
                                  <input
                                    type="text"
                                    value={details.rate || ""}
                                    onChange={(e) => handleLabourDetailChange(cat.id, "rate", e.target.value)}
                                    placeholder={t.dailyRatePlaceholder}
                                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-r-lg text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-mono"
                                  />
                                </div>
                              </div>

                              <div className="sm:col-span-3">
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 sm:hidden">
                                  {t.colKeyTrades}
                                </label>
                                <input
                                  type="text"
                                  value={details.trades || ""}
                                  onChange={(e) => handleLabourDetailChange(cat.id, "trades", e.target.value)}
                                  placeholder={t.tradesPlaceholder}
                                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Conditionally Show Equipment Details when Equipment is selected */}
            {formData.supplierType === "Equipment" && (
              <div className="space-y-4 pt-3 border-t border-slate-100 animate-fadeIn">
                <div className="p-3.5 bg-emerald-50/80 border border-emerald-200/90 rounded-xl text-xs text-emerald-950">
                  <p className="leading-relaxed">
                    {t.equipCallout}
                  </p>
                </div>

                <div className="space-y-4 text-xs">
                  <div id="input-supplierDetails-equipment">
                    <div className="flex items-center justify-between mb-2">
                      <label className="block font-semibold text-slate-700">
                        {t.equipInventoryTitle} <span className="text-rose-500">*</span>
                      </label>
                      <span className="text-[11px] text-slate-500">
                        {t.equipInventoryHelp}
                      </span>
                    </div>

                    {fieldErrors.equipmentList && (
                      <div role="alert" className="flex items-start gap-1.5 mb-2.5 text-xs font-semibold text-rose-600 animate-fadeIn">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-500" />
                        <span>{fieldErrors.equipmentList}</span>
                      </div>
                    )}

                    <div className="space-y-3">
                      {(formData.equipmentList || []).map((eq: any, idx: number) => (
                        <div
                          key={idx}
                          className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-3 sm:space-y-0 sm:grid sm:grid-cols-12 sm:gap-2.5 sm:items-center shadow-2xs"
                        >
                          {/* 1. Equipment Name */}
                          <div className="sm:col-span-5 space-y-1">
                            <label className="block text-[10px] font-bold text-slate-500 uppercase">
                              {t.colEquipName} <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={eq.name || ""}
                              onChange={(e) => handleEquipmentChange(idx, "name", e.target.value)}
                              placeholder={t.equipNamePlaceholder}
                              className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600"
                            />
                          </div>

                          {/* 2. Capacity Input Area */}
                          <div className="sm:col-span-3 space-y-1">
                            <label className="block text-[10px] font-bold text-slate-500 uppercase">
                              {t.colEquipCapacity}
                            </label>
                            <input
                              type="text"
                              value={eq.capacity || ""}
                              onChange={(e) => handleEquipmentChange(idx, "capacity", e.target.value)}
                              placeholder={t.equipCapacityPlaceholder}
                              className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600 font-mono"
                            />
                          </div>

                          {/* 3. Available City Input Area */}
                          <div className="sm:col-span-3 space-y-1">
                            <label className="block text-[10px] font-bold text-slate-500 uppercase">
                              {t.colEquipCity}
                            </label>
                            <input
                              type="text"
                              value={eq.availableCity || ""}
                              onChange={(e) => handleEquipmentChange(idx, "availableCity", e.target.value)}
                              placeholder={t.equipCityPlaceholder}
                              className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600"
                            />
                          </div>

                          {/* Action (Remove) */}
                          <div className="sm:col-span-1 flex sm:justify-center items-end sm:pt-4">
                            {(formData.equipmentList || []).length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveEquipment(idx)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                                title="Remove this equipment"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleAddEquipment}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:text-emerald-700 bg-white hover:bg-emerald-50 border border-emerald-200 rounded-lg shadow-2xs transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t.addAnotherEquip}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            </div>
          </div>

          {/* SECTION 3: MATTERS FOR DISCUSSION */}
          <div className="pt-6 border-t border-slate-200 space-y-4">
            <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-900" />
              <h2 className={`text-sm font-bold text-slate-900 ${lang === "en" ? "uppercase tracking-wide font-black" : "tracking-normal"}`}>
                {t.sec11Title}
              </h2>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700">
                  {t.sec11Question}
                </label>
                <p className="text-slate-500 text-[11px] leading-relaxed mt-0.5">
                  {t.sec11Desc}
                </p>
              </div>

              <div className="space-y-3">
                {(formData.mattersForDiscussionList && formData.mattersForDiscussionList.length > 0
                  ? formData.mattersForDiscussionList
                  : [""]
                ).map((matter: string, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition-colors focus-within:bg-white focus-within:border-blue-700 focus-within:ring-2 focus-within:ring-blue-800/10 shadow-xs"
                  >
                    <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-blue-900 text-white font-bold text-xs shrink-0 shadow-xs mt-0.5">
                      #{idx + 1}
                    </div>

                    <div className="flex-1 space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 block">
                        {t.matterBadgePrefix}{idx + 1}
                      </label>
                      <textarea
                        rows={2}
                        value={matter}
                        onChange={(e) => handleMatterChange(idx, e.target.value)}
                        placeholder={`${t.matterPlaceholderPrefix}${idx + 1}...`}
                        className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs focus:outline-hidden focus:ring-1 focus:ring-blue-800 placeholder:text-slate-400"
                      />
                    </div>

                    <div className="pt-6 shrink-0">
                      {(formData.mattersForDiscussionList || [""]).length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMatter(idx)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Remove this matter"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleAddMatter}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-blue-900 hover:bg-blue-800 rounded-lg shadow-xs transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.addMatterBtn}</span>
                </button>
                <span className="text-[10px] text-slate-400 italic">
                  {t.addMatterHelp}
                </span>
              </div>
            </div>
          </div>

          {/* Submission Notice & Submit Button */}
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-900 shrink-0" />
              <span>{t.govNotice}</span>
            </div>

            <button
              type="submit"
              disabled={submitting || adminSaving || checkingEmail}
              className="inline-flex items-center justify-center gap-2 px-7 py-3 text-xs font-bold text-white bg-[#0b1f3a] hover:bg-[#132f54] rounded-xl shadow-md transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 cursor-pointer"
            >
              {submitting || adminSaving ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{isAdminEditMode ? "Saving Changes..." : t.submittingBtn}</span>
                </>
              ) : isAdminEditMode ? (
                <>
                  <Save className="w-4 h-4 text-amber-400" />
                  <span>Save Changes to Supplier Registry</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 text-amber-400" />
                  <span>{t.submitBtn}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Footer */}
        <div className="text-center text-[11px] text-slate-400 py-3">
          {t.copyright}
        </div>
      </div>
    </div>
  );
}
