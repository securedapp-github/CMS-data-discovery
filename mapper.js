/**
 * Data Discovery Mapper & Rule Engine
 */

const FALLBACK_CATALOGUE = [
  {"category":"Personal Identity","field_id":"full_name","display_name":"Full Name","sensitivity":"medium"},
  {"category":"Personal Identity","field_id":"date_of_birth","display_name":"Date of Birth","sensitivity":"high"},
  {"category":"Personal Identity","field_id":"age","display_name":"Age","sensitivity":"medium"},
  {"category":"Personal Identity","field_id":"gender","display_name":"Gender","sensitivity":"medium"},
  {"category":"Personal Identity","field_id":"marital_status","display_name":"Marital Status","sensitivity":"medium"},
  {"category":"Personal Identity","field_id":"nationality","display_name":"Nationality","sensitivity":"medium"},
  {"category":"Personal Identity","field_id":"occupation","display_name":"Occupation","sensitivity":"medium"},
  {"category":"Personal Identity","field_id":"annual_income","display_name":"Annual Income","sensitivity":"high"},
  {"category":"Personal Identity","field_id":"photo","display_name":"Photo","sensitivity":"high"},
  {"category":"Personal Identity","field_id":"signature","display_name":"Signature","sensitivity":"critical"},
  {"category":"Personal Identity","field_id":"biometric_data","display_name":"Biometric Data","sensitivity":"critical"},
  {"category":"Contact Information","field_id":"mobile_number","display_name":"Mobile Number","sensitivity":"medium"},
  {"category":"Contact Information","field_id":"email","display_name":"Email Address","sensitivity":"medium"},
  {"category":"Contact Information","field_id":"address","display_name":"Address","sensitivity":"high"},
  {"category":"Government Identifiers","field_id":"pan_number","display_name":"PAN Number","sensitivity":"critical"},
  {"category":"Government Identifiers","field_id":"aadhaar_number","display_name":"Aadhaar Number","sensitivity":"critical"},
  {"category":"Government Identifiers","field_id":"passport_number","display_name":"Passport Number","sensitivity":"critical"},
  {"category":"Government Identifiers","field_id":"driving_license_number","display_name":"Driving License Number","sensitivity":"critical"},
  {"category":"Government Identifiers","field_id":"voter_id_number","display_name":"Voter ID Number","sensitivity":"critical"},
  {"category":"Government Identifiers","field_id":"gst_number","display_name":"GST Number","sensitivity":"high"},
  {"category":"Financial Information","field_id":"bank_account_number","display_name":"Bank Account Number","sensitivity":"critical"},
  {"category":"Financial Information","field_id":"credit_score","display_name":"Credit Score","sensitivity":"critical"},
  {"category":"Financial Information","field_id":"investment_details","display_name":"Investment Details","sensitivity":"critical"},
  {"category":"Digital Identity","field_id":"ip_address","display_name":"IP Address","sensitivity":"high"},
  {"category":"Digital Identity","field_id":"device_id","display_name":"Device ID","sensitivity":"high"},
  {"category":"Digital Identity","field_id":"geo_location","display_name":"Geo Location","sensitivity":"high"},
  {"category":"Digital Identity","field_id":"browser_fingerprint","display_name":"Browser Fingerprint","sensitivity":"critical"}
];

// Mapping rules associating catalog field IDs with regex patterns for column name matching
const RULES = [
  { id: "email", pattern: /email/i, confidence: 99, reasoning: "Exact or direct semantic email field match" },
  { id: "date_of_birth", pattern: /(dob|birth|date_of_birth|birth_date)/i, confidence: 95, reasoning: "Date of Birth matching pattern" },
  { id: "age", pattern: /^age$/i, confidence: 99, reasoning: "Exact match for age attribute" },
  { id: "gender", pattern: /(gender|sex)/i, confidence: 95, reasoning: "Gender classification match" },
  { id: "marital_status", pattern: /(marital|marriage|spouse)/i, confidence: 95, reasoning: "Marital status indicator" },
  { id: "nationality", pattern: /(nationality|citizen|country_of_origin)/i, confidence: 90, reasoning: "Nationality identifier" },
  { id: "occupation", pattern: /(occupation|job|profession|role_name)/i, confidence: 85, reasoning: "Occupation identifier" },
  { id: "annual_income", pattern: /(income|salary|revenue|earning)/i, confidence: 90, reasoning: "Financial income indicator" },
  { id: "photo", pattern: /(photo|selfie|avatar|image|picture|frontimage|backimage)/i, confidence: 92, reasoning: "Identity photograph reference" },
  { id: "signature", pattern: /(signature|sign_img)/i, confidence: 95, reasoning: "Physical signature representation" },
  { id: "biometric_data", pattern: /(biometric|fingerprint|faceid|iris|voiceprint)/i, confidence: 99, reasoning: "Biometric identity data indicator" },
  { id: "mobile_number", pattern: /(phone|mobile|tel|phone_number|cell)/i, confidence: 92, reasoning: "Contact phone number match" },
  { id: "address", pattern: /(address|addr|street|city|state|zip|postal|country)/i, confidence: 90, reasoning: "Physical address attribute match" },
  { id: "pan_number", pattern: /(pan|pan_no|pan_num|pan_number)/i, confidence: 99, reasoning: "PAN card number pattern" },
  { id: "aadhaar_number", pattern: /(aadhaar|aadhar|uidai)/i, confidence: 99, reasoning: "Aadhaar national identifier match" },
  { id: "passport_number", pattern: /(passport)/i, confidence: 99, reasoning: "Passport identity match" },
  { id: "driving_license_number", pattern: /(driving|license|license_no|license_num|dl_)/i, confidence: 95, reasoning: "Driving license number match" },
  { id: "voter_id_number", pattern: /(voter|voterid)/i, confidence: 95, reasoning: "Voter card identifier match" },
  { id: "gst_number", pattern: /(gst|gstin)/i, confidence: 95, reasoning: "GST enterprise identifier" },
  { id: "bank_account_number", pattern: /(bank|account|acc_num|acc_no|iban|swift)/i, confidence: 92, reasoning: "Financial account details" },
  { id: "credit_score", pattern: /(credit_score|cibil|creditScore)/i, confidence: 99, reasoning: "Credit scoring index" },
  { id: "investment_details", pattern: /(investment|portfolio|shares|stock)/i, confidence: 90, reasoning: "Investment asset portfolio details" },
  { id: "ip_address", pattern: /(ip_address|ipaddress|ip_addr|client_ip)/i, confidence: 95, reasoning: "Network identity IP address" },
  { id: "device_id", pattern: /(device_id|deviceid|mac_address|imei|uuid)/i, confidence: 95, reasoning: "Hardware device fingerprint" },
  { id: "geo_location", pattern: /(location|geo|latitude|longitude|lat_lng|gps)/i, confidence: 92, reasoning: "Physical geolocation coordinate" },
  { id: "browser_fingerprint", pattern: /(fingerprint|browser_fingerprint|user_agent|agent_hash)/i, confidence: 95, reasoning: "Digital browser fingerprint metadata" },
  // Catch-all mapping for user full name (must run after occupational/role checks to avoid conflict)
  { id: "full_name", pattern: /(fullname|full_name|name|first_name|last_name|fname|lname|cust_name|user_name)/i, confidence: 92, reasoning: "Subject personal identity name" }
];

function mapColumns(columns, catalogueData) {
  const catalogue = Array.isArray(catalogueData) && catalogueData.length > 0 ? catalogueData : FALLBACK_CATALOGUE;
  
  return columns.map(col => {
    // 1. Analyze column against rule patterns
    let matchedRule = null;
    for (const rule of RULES) {
      if (rule.pattern.test(col.column)) {
        matchedRule = rule;
        break;
      }
    }
    
    // 2. Fetch corresponding details from catalogue
    if (matchedRule) {
      const catalogueItem = catalogue.find(item => item.field_id === matchedRule.id);
      if (catalogueItem) {
        return {
          table: col.table,
          column: col.column,
          datatype: col.datatype,
          suggested_field_id: catalogueItem.field_id,
          display_name: catalogueItem.display_name,
          category: catalogueItem.category,
          sensitivity: catalogueItem.sensitivity,
          confidence: matchedRule.confidence,
          reasoning: matchedRule.reasoning,
          status: "pending"
        };
      }
    }
    
    // 3. Fallback for unclassified columns
    return {
      table: col.table,
      column: col.column,
      datatype: col.datatype,
      suggested_field_id: "unknown",
      display_name: "Unclassified Field",
      category: "System Metadata",
      sensitivity: "low",
      confidence: 0,
      reasoning: "No compliance PII identifiers matched",
      status: "ignored"
    };
  });
}

module.exports = { mapColumns, FALLBACK_CATALOGUE };
